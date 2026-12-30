// Content (Unit 20): notes, recordings and class notes of a batch and
// subject. Reads and writes go through database functions that check who
// may post or read (context/specs/20-content.md). Every error leaves this
// file as an AppError.
import { toAppError, toChangeError } from '@/lib/errors';
import type { FileMimeType } from '@/lib/files';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

/** An edit or delete of an item the person had open (isChange): a missing
 *  or refused row says it may have been deleted (lib/errors.ts). */
function failChange(error: unknown, isChange: unknown = true): never {
  throw isChange ? toChangeError(error) : toAppError(error);
}

/**
 * SQL null for an argument without a default. The generated types mark
 * every argument as a string, but these functions take null ("new" or
 * "none"); leaving the argument out would not find the function.
 */
const SQL_NULL = null as unknown as string;

export type ContentKind = 'note' | 'recording' | 'class_note';

/** A batch and subject the caller sees content for. */
export interface ContentSubject {
  branchId: string;
  batchId: string;
  batchName: string;
  subjectId: string;
  subjectName: string;
  notes: number;
  recordings: number;
  classNotes: number;
  assignments: number;
  lastPostedAt: string | null;
  canPost: boolean;
  /** Another batch's notes and recordings, read through the shared library. */
  library?: boolean;
}

export interface ContentItem {
  kind: ContentKind;
  id: string;
  /** Notes and recordings; class notes have none. */
  title: string | null;
  /** A note's description or a class note's text. */
  body: string | null;
  youtubeId: string | null;
  fileId: string | null;
  fileName: string | null;
  fileMime: FileMimeType | null;
  fileSize: number | null;
  lectureId: string | null;
  lectureStartsAt: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  canEdit: boolean;
}

/** Student: their batch's subjects. Teacher: their assignments. Admin: the branch's batches in the year. */
export async function listContentSubjects(
  branchId?: string | null,
  yearId?: string | null,
): Promise<ContentSubject[]> {
  const { data, error } = await supabase.rpc('content_subjects', {
    p_branch: branchId ?? undefined,
    p_year: yearId ?? undefined,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    branchId: row.branch_id,
    batchId: row.batch_id,
    batchName: row.batch_name,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    notes: row.notes,
    recordings: row.recordings,
    classNotes: row.class_notes,
    assignments: row.assignments,
    lastPostedAt: row.last_posted_at,
    canPost: row.can_post,
  }));
}

/**
 * Teacher: the other batches of their branches (current year) whose notes
 * and recordings the centre lets them read, when its library policy is
 * "all". Empty for everyone else.
 */
export async function listLibrarySubjects(): Promise<ContentSubject[]> {
  const { data, error } = await supabase.rpc('library_subjects');
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    branchId: row.branch_id,
    batchId: row.batch_id,
    batchName: row.batch_name,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    notes: row.notes,
    recordings: row.recordings,
    classNotes: 0,
    assignments: 0,
    lastPostedAt: row.last_posted_at,
    canPost: false,
    library: true,
  }));
}

/** Everything posted for a batch and subject, newest first. */
export async function listContent(batchId: string, subjectId: string): Promise<ContentItem[]> {
  const { data, error } = await supabase.rpc('content_list', {
    p_batch: batchId,
    p_subject: subjectId,
  });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    kind: row.kind as ContentKind,
    id: row.id,
    title: row.title,
    body: row.body,
    youtubeId: row.youtube_id,
    fileId: row.file_id,
    fileName: row.file_name,
    fileMime: row.file_mime as FileMimeType | null,
    fileSize: row.file_size,
    lectureId: row.lecture_id,
    lectureStartsAt: row.lecture_starts_at,
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    canEdit: row.can_edit,
  }));
}

export interface NoteInput {
  /** Null adds a note. */
  id: string | null;
  batchId: string;
  subjectId: string;
  title: string;
  description: string;
  fileId: string;
}

export async function saveNote(input: NoteInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_note', {
    p_id: input.id ?? SQL_NULL,
    p_batch: input.batchId,
    p_subject: input.subjectId,
    p_title: input.title,
    p_description: input.description,
    p_file: input.fileId,
  });
  if (error) failChange(error, input.id);
  return data;
}

export interface RecordingInput {
  id: string | null;
  batchId: string;
  subjectId: string;
  lectureId: string | null;
  title: string;
  /** A YouTube link or video id. */
  link: string;
}

export async function saveRecording(input: RecordingInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_recording', {
    p_id: input.id ?? SQL_NULL,
    p_batch: input.batchId,
    p_subject: input.subjectId,
    p_lecture: input.lectureId ?? SQL_NULL,
    p_title: input.title,
    p_link: input.link,
  });
  if (error) failChange(error, input.id);
  return data;
}

export interface ClassNoteInput {
  lectureId: string;
  body: string;
  fileId: string | null;
}

/** Adds the lecture's class note or changes it. */
export async function saveClassNote(input: ClassNoteInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_class_note', {
    p_lecture: input.lectureId,
    p_body: input.body,
    p_file: input.fileId ?? SQL_NULL,
  });
  if (error) fail(error);
  return data;
}

export interface LectureClassNote {
  /** The lecture's branch (uploads go there). */
  branchId: string;
  note: { id: string; body: string | null; fileId: string | null } | null;
}

/** A lecture's live class note (null when there is none) and its branch. */
export async function getClassNote(lectureId: string): Promise<LectureClassNote> {
  const { data, error } = await supabase
    .from('lectures')
    .select('branch_id, class_notes(id, body, file_id)')
    .eq('id', lectureId)
    .single();
  if (error) fail(error);
  // Deleted class notes are hidden by the select policy; one is live.
  const note = data.class_notes[0];
  return {
    branchId: data.branch_id,
    note: note ? { id: note.id, body: note.body, fileId: note.file_id } : null,
  };
}

export async function deleteContent(kind: ContentKind, id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_content', { p_kind: kind, p_id: id });
  if (error) failChange(error);
}
