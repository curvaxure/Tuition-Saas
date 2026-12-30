// Signed links for the private R2 bucket (S3 API, AWS Signature V4 in the
// query string). Uses only Web Crypto, so it runs in Deno and in Jest
// (src/services/__tests__/fileFunctions.test.ts checks it against the
// AWS documentation example). The keys come from Edge Function secrets.
import { type EnvGetter, trimmedGetter } from './env.ts';
import { FunctionError } from './http.ts';

const encoder = new TextEncoder();

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(text: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(text)));
}

async function hmac(
  key: ArrayBuffer | Uint8Array<ArrayBuffer>,
  text: string,
): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(text));
}

/** RFC 3986 encoding, as Signature V4 requires. */
export function uriEncode(text: string): string {
  return encodeURIComponent(text).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export interface SignInput {
  method: 'GET' | 'PUT' | 'HEAD' | 'DELETE';
  /** For example https://<account>.r2.cloudflarestorage.com */
  endpoint: string;
  /** Bucket and key, unencoded: "bucket/branch/logo/id.png". */
  path: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresIn: number;
  now: Date;
  /** Headers the request must send exactly (lower-case names). */
  headers?: Record<string, string>;
  /** Extra query parameters, such as response-content-disposition. */
  query?: Record<string, string>;
}

/** A presigned URL (UNSIGNED-PAYLOAD). */
export async function presignUrl(input: SignInput): Promise<string> {
  const url = new URL(input.endpoint);
  const amzDate = input.now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const day = amzDate.slice(0, 8);
  const scope = `${day}/${input.region}/s3/aws4_request`;

  const headers: Record<string, string> = { host: url.host, ...input.headers };
  const headerNames = Object.keys(headers)
    .map((name) => name.toLowerCase())
    .sort();
  const signedHeaders = headerNames.join(';');
  const lowerHeaders = Object.fromEntries(
    Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value.trim()]),
  );

  const params: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${input.accessKeyId}/${scope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(input.expiresIn),
    'X-Amz-SignedHeaders': signedHeaders,
    ...input.query,
  };
  const query = Object.keys(params)
    .sort()
    .map((key) => `${uriEncode(key)}=${uriEncode(params[key])}`)
    .join('&');

  const path = '/' + input.path.split('/').map(uriEncode).join('/');
  const canonical = [
    input.method,
    path,
    query,
    headerNames.map((name) => `${name}:${lowerHeaders[name]}\n`).join(''),
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const toSign = ['AWS4-HMAC-SHA256', amzDate, scope, await sha256Hex(canonical)].join('\n');
  let key: ArrayBuffer = await hmac(encoder.encode(`AWS4${input.secretAccessKey}`), day);
  for (const part of [input.region, 's3', 'aws4_request']) key = await hmac(key, part);
  const signature = hex(await hmac(key, toSign));

  return `${url.origin}${path}?${query}&X-Amz-Signature=${signature}`;
}

export interface Bucket {
  sign(
    method: SignInput['method'],
    key: string,
    expiresIn: number,
    extra?: Pick<SignInput, 'headers' | 'query'>,
  ): Promise<string>;
}

/** The client's bucket, from the R2_* secrets. */
export function bucketFromEnv(rawGet: EnvGetter): Bucket {
  const get = trimmedGetter(rawGet);
  const need = (name: string) => {
    const value = get(name);
    if (!value) throw new Error(`${name} is not set`);
    return value;
  };
  const account = need('R2_ACCOUNT_ID');
  const bucket = need('R2_BUCKET');
  const accessKeyId = need('R2_ACCESS_KEY_ID');
  const secretAccessKey = need('R2_SECRET_ACCESS_KEY');
  return {
    sign: (method, key, expiresIn, extra) =>
      presignUrl({
        method,
        endpoint: `https://${account}.r2.cloudflarestorage.com`,
        path: `${bucket}/${key}`,
        region: 'auto',
        accessKeyId,
        secretAccessKey,
        expiresIn,
        now: new Date(),
        ...extra,
      }),
  };
}

/** R2's error code from its XML answer (e.g. InvalidArgument), never the message. */
export function r2ErrorCode(body: string): string {
  return /<Code>([A-Za-z0-9_.-]{1,64})<\/Code>/.exec(body)?.[1] ?? '';
}

/**
 * Logs a failed R2 call (operation, status and R2's error code; never the
 * key, link or secret) and returns the storage_failed error to throw.
 */
export async function storageFailed(
  operation: SignInput['method'],
  response: Response | null,
  cause?: unknown,
): Promise<FunctionError> {
  if (response) {
    const body = await response.text().catch(() => '');
    const code = r2ErrorCode(body);
    console.error(`R2 ${operation} failed: ${response.status}${code ? ` ${code}` : ''}`);
  } else {
    // A fetch error can quote the signed link (it holds the access key id).
    const reason = String(cause)
      .replace(/https?:\/\/\S+/g, '<link>')
      .slice(0, 200);
    console.error(`R2 ${operation} unreachable: ${reason}`);
  }
  return new FunctionError('storage_failed');
}

/** PUTs bytes to the bucket; throws storage_failed when R2 refuses or can't be reached. */
export async function putObject(
  bucket: Bucket,
  key: string,
  mime: string,
  body: BodyInit,
): Promise<void> {
  const url = await bucket.sign('PUT', key, 60, { headers: { 'content-type': mime } });
  let response: Response;
  try {
    response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': mime }, body });
  } catch (error) {
    throw await storageFailed('PUT', null, error);
  }
  if (!response.ok) throw await storageFailed('PUT', response);
}
