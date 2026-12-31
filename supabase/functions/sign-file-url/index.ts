// sign-file-url (Unit 09): short-lived links to the private R2 bucket.
//   upload:  begin_upload() as the caller checks permission, type, size
//            and the hourly limit and makes a pending row; the answer is a
//            PUT link whose signature covers the Content-Type.
//   confirm: checks the object in R2 (exists, at most 10 MB, declared
//            type, first bytes match that type), then finish_upload() with
//            the service role marks the row ready. A bad object is deleted
//            with its row.
//   view:    the caller must be able to read the row (files_select); the
//            answer is a 2-minute GET link, as a download when asked
//            (short, because a link cannot be revoked once a file is
//            deleted).
import { clientsFor } from '../_shared/clients.ts';
import {
  attachmentHeader,
  LINK_SECONDS,
  signFileInput,
  SNIFF_BYTES,
  startsLike,
  uploadMatches,
  VIEW_LINK_SECONDS,
} from '../_shared/files.ts';
import { FunctionError, fromDbError, handle, json, readJson } from '../_shared/http.ts';
import { bucketFromEnv, storageFailed } from '../_shared/r2.ts';
import { secret } from '../_shared/env.ts';

interface FileRow {
  id: string;
  object_key: string;
  mime_type: string;
  original_name: string;
  size_bytes: number;
  status: 'pending' | 'ready';
  created_by: string;
}

Deno.serve(
  handle(async (req) => {
    const parsed = signFileInput.safeParse(await readJson(req));
    if (!parsed.success) throw new FunctionError('validation');
    const input = parsed.data;
    const { asCaller, admin, callerId } = await clientsFor(req);
    const bucket = bucketFromEnv(secret);

    if (input.action === 'upload') {
      const begun = await asCaller.rpc('begin_upload', {
        p_area: input.area,
        p_branch: input.branch_id ?? null,
        p_mime: input.mime_type,
        p_size: input.size,
        p_name: input.name,
      });
      if (begun.error) throw new FunctionError(fromDbError(begun.error));
      const row = (begun.data as { id: string; object_key: string }[])[0];
      if (!row) throw new FunctionError('unknown');
      // Security audit M2: with R2_UPLOAD_NO_OVERWRITE=on, the link only
      // creates the object, so it cannot be used again to swap a checked
      // upload. Turn it on only after the bucket's CORS allows the
      // If-None-Match header (web uploads send it).
      const noOverwrite = secret('R2_UPLOAD_NO_OVERWRITE') === 'on';
      const url = await bucket.sign('PUT', row.object_key, LINK_SECONDS, {
        headers: noOverwrite
          ? { 'content-type': input.mime_type, 'if-none-match': '*' }
          : { 'content-type': input.mime_type },
      });
      return json({
        file_id: row.id,
        url,
        headers: noOverwrite
          ? { 'Content-Type': input.mime_type, 'If-None-Match': '*' }
          : { 'Content-Type': input.mime_type },
        expires_in: LINK_SECONDS,
      });
    }

    // Read as the caller: what they cannot see does not exist for them.
    const found = await asCaller
      .from('files')
      .select('id, object_key, mime_type, original_name, size_bytes, status, created_by')
      .eq('id', input.file_id)
      .maybeSingle<FileRow>();
    if (found.error) throw new FunctionError(fromDbError(found.error));
    const file = found.data;
    if (!file) throw new FunctionError('not_found');

    if (input.action === 'confirm') {
      if (file.status === 'ready') return json({ file_id: file.id, size: file.size_bytes });
      if (file.created_by !== callerId) throw new FunctionError('not_found');
      let head: Response;
      try {
        head = await fetch(await bucket.sign('HEAD', file.object_key, 60), { method: 'HEAD' });
      } catch (error) {
        throw await storageFailed('HEAD', null, error);
      }
      if (head.status === 404) throw new FunctionError('validation');
      if (!head.ok) throw await storageFailed('HEAD', head);
      const size = Number(head.headers.get('content-length') ?? '0');
      let matches = uploadMatches(file.mime_type, { size, type: head.headers.get('content-type') });
      if (matches) {
        // The first bytes must look like the declared type too.
        let start: Response;
        try {
          start = await fetch(await bucket.sign('GET', file.object_key, 60), {
            headers: { Range: `bytes=0-${SNIFF_BYTES - 1}` },
          });
        } catch (error) {
          throw await storageFailed('GET', null, error);
        }
        // R2 failing to answer is not a bad file: keep the upload, say so.
        if (!start.ok) throw await storageFailed('GET', start);
        matches = startsLike(file.mime_type, new Uint8Array(await start.arrayBuffer()));
      }
      if (!matches) {
        await fetch(await bucket.sign('DELETE', file.object_key, 60), { method: 'DELETE' });
        await admin.from('files').delete().eq('id', file.id);
        throw new FunctionError('validation');
      }
      const finished = await admin.rpc('finish_upload', {
        p_file: file.id,
        p_user: callerId,
        p_size: size,
      });
      if (finished.error) throw new FunctionError(fromDbError(finished.error));
      return json({ file_id: file.id, size });
    }

    if (file.status !== 'ready') throw new FunctionError('not_found');
    const url = await bucket.sign('GET', file.object_key, VIEW_LINK_SECONDS, {
      query: input.download
        ? { 'response-content-disposition': attachmentHeader(file.original_name) }
        : undefined,
    });
    return json({
      url,
      mime_type: file.mime_type,
      name: file.original_name,
      size: file.size_bytes,
      expires_in: VIEW_LINK_SECONDS,
    });
  }),
);
