// Attendance (Unit 16): one mark per student per lecture. The whole
// sheet is saved through save_attendance(), which checks who may mark
// and when (from the lecture's start until 48 hours after it for the
// teacher). Every Supabase error leaves this file as an AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'on_leave';
/** What a sheet can mark; 'on_leave' comes only from an approved leave (Unit 17). */
export type MarkStatus = 'present' | 'absent' | 'late';

export interface SheetRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  /** Null until the sheet is saved ('on_leave' before saving when on leave). */
  status: AttendanceStatus | null;
  /** Approved leave on the lecture's day: locked on the sheet. */
  onLeave: boolean;
}

/** The students on a lecture's sheet, by name, with their marks. */
export async function getSheet(lectureId: string): Promise<SheetRow[]> {
  const { data, error } = await supabase.rpc('attendance_sheet', { p_lecture: lectureId });
  if (error) fail(error);
  return data.map((row) => ({
    studentId: row.student_id,
    fullName: row.full_name,
    admissionNo: row.admission_no,
    status: row.status as AttendanceStatus | null,
    onLeave: row.on_leave,
  }));
}

export interface SheetInput {
  lectureId: string;
  absent: string[];
  late: string[];
}

/** Saves the whole sheet (everyone not absent or late is present). Safe to repeat. */
export async function saveSheet(input: SheetInput): Promise<number> {
  const { data, error } = await supabase.rpc('save_attendance', {
    p_lecture: input.lectureId,
    p_absent: input.absent,
    p_late: input.late,
  });
  if (error) fail(error);
  return data;
}

export interface BoardRow {
  lectureId: string;
  batchId: string;
  batchName: string;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  roomName: string | null;
  startsAt: string;
  endsAt: string;
  status: 'scheduled' | 'cancelled';
  onHoliday: boolean;
  students: number;
  marked: boolean;
  present: number;
  late: number;
  absent: number;
  /** Students on the sheet with approved leave that day. */
  onLeave: number;
}

export interface BoardFilter {
  branchId?: string;
  teacherId?: string;
}

/** One day's lectures (IST date) with attendance counts. */
export async function getBoard(day: string, filter: BoardFilter): Promise<BoardRow[]> {
  const { data, error } = await supabase.rpc('attendance_board', {
    p_day: day,
    p_branch: filter.branchId,
    p_teacher: filter.teacherId,
  });
  if (error) fail(error);
  return data.map((row) => ({
    lectureId: row.lecture_id,
    batchId: row.batch_id,
    batchName: row.batch_name,
    subjectName: row.subject_name,
    teacherId: row.teacher_id,
    teacherName: row.teacher_name,
    roomName: row.room_name,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status as BoardRow['status'],
    onHoliday: row.on_holiday,
    students: row.students,
    marked: row.marked,
    present: row.present,
    late: row.late,
    absent: row.absent,
    onLeave: row.on_leave,
  }));
}

export interface StudentMark {
  lectureId: string;
  startsAt: string;
  subjectName: string;
  batchName: string;
  /** Null: the lecture is not marked yet. */
  status: AttendanceStatus | null;
}

/** A student's lectures that have started, newest first (at most a year). */
export async function listStudentAttendance(
  studentId: string,
  from: string,
  to: string,
): Promise<StudentMark[]> {
  const { data, error } = await supabase.rpc('student_attendance', {
    p_student: studentId,
    p_from: from,
    p_to: to,
  });
  if (error) fail(error);
  return data.map((row) => ({
    lectureId: row.lecture_id,
    startsAt: row.starts_at,
    subjectName: row.subject_name,
    batchName: row.batch_name,
    status: row.status as AttendanceStatus | null,
  }));
}
