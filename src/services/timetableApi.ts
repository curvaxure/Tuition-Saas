// Timetable (Units 13-14): teacher assignments, weekly lectures, single
// lectures, clashes and reading the timetable. Every Supabase error
// leaves this file as an AppError. Writes to lectures go through
// database functions that check the Academics switch and clashes.
import { istDate } from '@/lib/dates';
import { AppError, toAppError, toChangeError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

/** An edit or delete of an item the person had open (isChange): a missing
 *  or refused row says it may have been deleted (lib/errors.ts). */
function failChange(error: unknown, isChange: unknown = true): never {
  throw isChange ? toChangeError(error) : toAppError(error);
}

// ---------------------------------------------------------------------
// Teacher assignments
// ---------------------------------------------------------------------

export interface Assignment {
  id: string;
  teacherId: string;
  batchId: string;
  subjectId: string;
  startsOn: string;
  /** Null: until the end of the academic year. */
  endsOn: string | null;
}

export async function listAssignments(batchId: string): Promise<Assignment[]> {
  const { data, error } = await supabase
    .from('teacher_assignments')
    .select('id, teacher_id, batch_id, subject_id, starts_on, ends_on')
    .eq('batch_id', batchId)
    .order('starts_on');
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    teacherId: row.teacher_id,
    batchId: row.batch_id,
    subjectId: row.subject_id,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
  }));
}

export interface AssignmentInput {
  teacherId: string;
  batchId: string;
  subjectId: string;
  startsOn: string;
  endsOn: string | null;
}

/** Adds an assignment (no id) or changes its dates. */
export async function saveAssignment(id: string | null, input: AssignmentInput): Promise<void> {
  if (id) {
    const { error, count } = await supabase
      .from('teacher_assignments')
      .update({ starts_on: input.startsOn, ends_on: input.endsOn }, { count: 'exact' })
      .eq('id', id);
    if (error) failChange(error);
    if (count === 0) throw new AppError('gone');
    return;
  }
  const row = {
    teacher_id: input.teacherId,
    batch_id: input.batchId,
    subject_id: input.subjectId,
    starts_on: input.startsOn,
    ends_on: input.endsOn,
  };
  // branch_id and academic_year_id are copied from the batch by a trigger;
  // the app may not send them (column grants), though the types list them.
  const { error } = await supabase
    .from('teacher_assignments')
    .insert(row as typeof row & { branch_id: string; academic_year_id: string });
  if (error) fail(error);
}

/**
 * A delete that matches no row (missing, or out of the caller's reach)
 * still answers 204, so the count says whether it happened; nothing
 * deleted means someone else removed it first ("gone").
 */
export async function removeAssignment(id: string): Promise<void> {
  const { error, count } = await supabase
    .from('teacher_assignments')
    .delete({ count: 'exact' })
    .eq('id', id);
  if (error) failChange(error);
  if (count === 0) throw new AppError('gone');
}

// ---------------------------------------------------------------------
// Reading the timetable
// ---------------------------------------------------------------------

export type LectureStatus = 'scheduled' | 'cancelled';

export interface Lecture {
  id: string;
  seriesId: string | null;
  batchId: string;
  batchName: string;
  subjectId: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  roomId: string | null;
  roomName: string | null;
  startsAt: string;
  endsAt: string;
  meetLink: string | null;
  status: LectureStatus;
  cancelReason: string | null;
  isCustom: boolean;
  onHoliday: boolean;
  holidayReason: string | null;
}

export interface TimetableFilter {
  batchId?: string;
  teacherId?: string;
  roomId?: string;
}

/** Lectures from `from` to `to` (IST dates, at most 62 days) the caller may see. */
export async function listLectures(
  from: string,
  to: string,
  filter: TimetableFilter = {},
): Promise<Lecture[]> {
  const { data, error } = await supabase.rpc('timetable', {
    p_from: from,
    p_to: to,
    p_batch: filter.batchId,
    p_teacher: filter.teacherId,
    p_room: filter.roomId,
  });
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    seriesId: row.series_id,
    batchId: row.batch_id,
    batchName: row.batch_name,
    subjectId: row.subject_id,
    subjectName: row.subject_name,
    teacherId: row.teacher_id,
    teacherName: row.teacher_name,
    roomId: row.room_id,
    roomName: row.room_name,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    meetLink: row.meet_link,
    status: row.status as LectureStatus,
    cancelReason: row.cancel_reason,
    isCustom: row.is_custom,
    onHoliday: row.on_holiday,
    holidayReason: row.holiday_reason,
  }));
}

/** One lecture the caller may see, with names (read through timetable()). */
export async function getLecture(id: string): Promise<Lecture> {
  const { data, error } = await supabase.from('lectures').select('starts_at').eq('id', id).single();
  if (error) fail(error);
  const day = istDate(data.starts_at);
  const found = (await listLectures(day, day)).find((lecture) => lecture.id === id);
  if (!found) throw new AppError('not_found');
  return found;
}

// ---------------------------------------------------------------------
// Weekly lectures and single lectures (Academics switch)
// ---------------------------------------------------------------------

export interface Series {
  id: string;
  batchId: string;
  subjectId: string;
  teacherId: string;
  roomId: string | null;
  /** 1 = Monday ... 7 = Sunday. */
  weekday: number;
  /** "09:00" */
  startsAt: string;
  endsAt: string;
  meetLink: string | null;
  startsOn: string;
  endsOn: string;
}

export async function getSeries(id: string): Promise<Series> {
  const { data, error } = await supabase
    .from('lecture_series')
    .select(
      'id, batch_id, subject_id, teacher_id, room_id, weekday, starts_at, ends_at, meet_link, starts_on, ends_on',
    )
    .eq('id', id)
    .single();
  if (error) fail(error);
  return {
    id: data.id,
    batchId: data.batch_id,
    subjectId: data.subject_id,
    teacherId: data.teacher_id,
    roomId: data.room_id,
    weekday: data.weekday,
    startsAt: data.starts_at.slice(0, 5),
    endsAt: data.ends_at.slice(0, 5),
    meetLink: data.meet_link,
    startsOn: data.starts_on,
    endsOn: data.ends_on,
  };
}

export interface SeriesInput {
  batchId: string;
  subjectId: string;
  teacherId: string;
  roomId: string | null;
  weekday: number;
  startsAt: string;
  endsAt: string;
  meetLink: string | null;
  startsOn: string;
  /** Null: to the end of the academic year. */
  endsOn: string | null;
}

export type ClashKind = 'room' | 'teacher' | 'batch';

export interface Clash {
  kind: ClashKind;
  /** Null when the caller may not see the other lecture. */
  lectureId: string | null;
  startsAt: string;
  endsAt: string;
  /** Null when the clash is in a branch the caller cannot see. */
  batchName: string | null;
  subjectName: string | null;
}

function toClashes(
  rows: {
    kind: string;
    lecture_id: string;
    starts_at: string;
    ends_at: string;
    batch_name: string | null;
    subject_name: string | null;
  }[],
): Clash[] {
  return rows
    .map((row) => ({
      kind: row.kind as ClashKind,
      lectureId: row.lecture_id,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      batchName: row.batch_name,
      subjectName: row.subject_name,
    }))
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

/** Clashes saving this weekly lecture would cause (empty: none). */
export async function seriesClashes(id: string | null, input: SeriesInput): Promise<Clash[]> {
  const { data, error } = await supabase.rpc('series_clashes', {
    p_id: id as string,
    p_batch: input.batchId,
    p_teacher: input.teacherId,
    p_room: input.roomId as string,
    p_weekday: input.weekday,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
    p_starts_on: input.startsOn,
    p_ends_on: input.endsOn as string,
  });
  if (error) fail(error);
  return toClashes(data);
}

export async function saveSeries(id: string | null, input: SeriesInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_series', {
    p_id: id as string,
    p_batch: input.batchId,
    p_subject: input.subjectId,
    p_teacher: input.teacherId,
    p_room: input.roomId as string,
    p_weekday: input.weekday,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
    p_meet_link: input.meetLink as string,
    p_starts_on: input.startsOn,
    p_ends_on: input.endsOn as string,
  });
  if (error) failChange(error, id);
  return data;
}

/** Stops a weekly lecture after `lastDay` (null: from now on). */
export async function endSeries(id: string, lastDay: string | null): Promise<void> {
  const { error } = await supabase.rpc('end_series', {
    p_id: id,
    p_last_day: lastDay as string,
  });
  if (error) failChange(error);
}

export interface LectureInput {
  batchId: string;
  subjectId: string;
  teacherId: string;
  roomId: string | null;
  /** ISO timestamps. */
  startsAt: string;
  endsAt: string;
  meetLink: string | null;
}

/** Clashes for one lecture (empty: none). `ignoreLecture` is the lecture being changed. */
export async function lectureClashes(
  input: LectureInput,
  ignoreLecture: string | null,
): Promise<Clash[]> {
  const { data, error } = await supabase.rpc('lecture_clashes', {
    p_batch: input.batchId,
    p_teacher: input.teacherId,
    p_room: input.roomId as string,
    p_ranges: [`[${input.startsAt},${input.endsAt})`],
    p_ignore_lecture: ignoreLecture as string,
  });
  if (error) fail(error);
  return toClashes(data);
}

/** Adds a one-off lecture (no id) or changes one lecture. */
export async function saveLecture(id: string | null, input: LectureInput): Promise<string> {
  const { data, error } = await supabase.rpc('save_lecture', {
    p_id: id as string,
    p_batch: input.batchId,
    p_subject: input.subjectId,
    p_teacher: input.teacherId,
    p_room: input.roomId as string,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
    p_meet_link: input.meetLink as string,
  });
  if (error) failChange(error, id);
  return data;
}

// ---------------------------------------------------------------------
// Lecture changes (Unit 15)
// ---------------------------------------------------------------------

/** Cancels a lecture that has not started; the reason is shown to students. */
export async function cancelLecture(id: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_lecture', { p_id: id, p_reason: reason });
  if (error) fail(error);
}

/** Puts a cancelled lecture back, if its time and room are still free. */
export async function restoreLecture(id: string): Promise<void> {
  const { error } = await supabase.rpc('restore_lecture', { p_id: id });
  if (error) fail(error);
}

export interface MoveInput {
  startsAt: string;
  endsAt: string;
  roomId: string | null;
  reason: string;
}

/** Moves one lecture to another time and/or room (null: online). */
export async function rescheduleLecture(id: string, input: MoveInput): Promise<void> {
  const { error } = await supabase.rpc('reschedule_lecture', {
    p_id: id,
    p_starts_at: input.startsAt,
    p_ends_at: input.endsAt,
    p_room: input.roomId as string,
    p_reason: input.reason,
  });
  if (error) fail(error);
}

/** The branch of a batch the user can see (rooms for moving a lecture). */
export async function branchOfBatch(batchId: string): Promise<string> {
  const { data, error } = await supabase
    .from('batches')
    .select('branch_id')
    .eq('id', batchId)
    .single();
  if (error) fail(error);
  return data.branch_id;
}
