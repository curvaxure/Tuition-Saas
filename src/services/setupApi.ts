// Organisation setup (Units 07-08): branches, branding, academic years,
// boards, mediums, rooms, classes, subjects, batches and holidays.
// Every Supabase error leaves this file as an AppError. Changes that touch
// several rows go through database functions, so they apply everywhere or
// nowhere.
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
// Branches and branding (SuperAdmin writes)
// ---------------------------------------------------------------------

export interface BranchDetail {
  id: string;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  isActive: boolean;
  receiptFooter: string | null;
  /** The logo in R2 (files row), or null. */
  logoFileId: string | null;
}

export interface BranchInput {
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  isActive: boolean;
  receiptFooter: string | null;
}

export async function listBranchDetails(): Promise<BranchDetail[]> {
  const [branches, branding] = await Promise.all([
    supabase.from('branches').select('id, code, name, address, phone, is_active').order('name'),
    supabase.from('branding').select('branch_id, receipt_footer, logo_file_id'),
  ]);
  if (branches.error) fail(branches.error);
  if (branding.error) fail(branding.error);
  const byBranch = new Map(branding.data.map((row) => [row.branch_id, row]));
  return branches.data.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    address: row.address,
    phone: row.phone,
    isActive: row.is_active,
    receiptFooter: byBranch.get(row.id)?.receipt_footer ?? null,
    logoFileId: byBranch.get(row.id)?.logo_file_id ?? null,
  }));
}

/** Adds a branch (no id) or changes one, then saves its branding. */
export async function saveBranch(id: string | null, input: BranchInput): Promise<string> {
  const row = {
    code: input.code,
    name: input.name,
    address: input.address,
    phone: input.phone,
    is_active: input.isActive,
  };
  const saved = id
    ? await supabase.from('branches').update(row).eq('id', id).select('id').single()
    : await supabase.from('branches').insert(row).select('id').single();
  // Editing a branch someone else removed: .single() finds no row (gone).
  if (saved.error) failChange(saved.error, id);

  const branding = await supabase
    .from('branding')
    .upsert({ branch_id: saved.data.id, receipt_footer: input.receiptFooter });
  if (branding.error) fail(branding.error);
  return saved.data.id;
}

/** Sets the branch logo to an uploaded file, or removes it (null). */
export async function setBranchLogo(branchId: string, fileId: string | null): Promise<void> {
  const { error } = await supabase.rpc('set_branch_logo', {
    p_branch: branchId,
    // The generated types do not know SQL arguments may be null; null removes.
    p_file: fileId as string,
  });
  if (error) fail(error);
}

/** The organisation logo (files row), or null. */
export async function getOrgLogo(): Promise<string | null> {
  const { data, error } = await supabase.from('org_branding').select('logo_file_id').maybeSingle();
  if (error) fail(error);
  return data?.logo_file_id ?? null;
}

/** Sets the organisation logo to an uploaded file, or removes it (null). */
export async function setOrgLogo(fileId: string | null): Promise<void> {
  // The generated types do not know SQL arguments may be null; null removes.
  const { error } = await supabase.rpc('set_org_logo', { p_file: fileId as string });
  if (error) fail(error);
}

// ---------------------------------------------------------------------
// Academic years (SuperAdmin writes)
// ---------------------------------------------------------------------

export interface YearInput {
  label: string;
  startsOn: string;
  endsOn: string;
}

export async function addAcademicYear(input: YearInput): Promise<void> {
  const { error } = await supabase
    .from('academic_years')
    .insert({ label: input.label, starts_on: input.startsOn, ends_on: input.endsOn });
  if (error) fail(error);
}

export async function updateAcademicYear(id: string, input: YearInput): Promise<void> {
  const { error, count } = await supabase
    .from('academic_years')
    .update(
      { label: input.label, starts_on: input.startsOn, ends_on: input.endsOn },
      { count: 'exact' },
    )
    .eq('id', id);
  if (error) failChange(error);
  if (count === 0) throw new AppError('gone');
}

export async function setCurrentYear(id: string): Promise<void> {
  const { error } = await supabase.rpc('set_current_year', { p_year_id: id });
  if (error) fail(error);
}

// ---------------------------------------------------------------------
// Boards and mediums (shared by every branch; SuperAdmin writes)
// ---------------------------------------------------------------------

export type CatalogTable = 'boards' | 'mediums';

export interface CatalogEntry {
  id: string;
  name: string;
  isActive: boolean;
}

export async function listCatalog(table: CatalogTable): Promise<CatalogEntry[]> {
  const { data, error } = await supabase.from(table).select('id, name, is_active').order('name');
  if (error) fail(error);
  return data.map((row) => ({ id: row.id, name: row.name, isActive: row.is_active }));
}

export async function saveCatalogEntry(
  table: CatalogTable,
  id: string | null,
  input: { name: string; isActive: boolean },
): Promise<void> {
  const row = { name: input.name, is_active: input.isActive };
  const { error, count } = id
    ? await supabase.from(table).update(row, { count: 'exact' }).eq('id', id)
    : await supabase.from(table).insert(row);
  if (error) failChange(error, id);
  if (id && count === 0) throw new AppError('gone');
}

// ---------------------------------------------------------------------
// Rooms (per branch)
// ---------------------------------------------------------------------

export interface Room {
  id: string;
  branchId: string;
  name: string;
  capacity: number;
  isActive: boolean;
}

export interface RoomInput {
  name: string;
  capacity: number;
  isActive: boolean;
}

export async function listRooms(branchId: string): Promise<Room[]> {
  const { data, error } = await supabase
    .from('rooms')
    .select('id, branch_id, name, capacity, is_active')
    .eq('branch_id', branchId)
    .order('name');
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    branchId: row.branch_id,
    name: row.name,
    capacity: row.capacity,
    isActive: row.is_active,
  }));
}

export async function saveRoom(branchId: string, id: string | null, input: RoomInput) {
  const row = { name: input.name, capacity: input.capacity, is_active: input.isActive };
  const { error, count } = id
    ? await supabase.from('rooms').update(row, { count: 'exact' }).eq('id', id)
    : await supabase.from('rooms').insert({ ...row, branch_id: branchId });
  if (error) failChange(error, id);
  if (id && count === 0) throw new AppError('gone');
}

// ---------------------------------------------------------------------
// Classes and subjects (per branch; one change can go to many branches)
// ---------------------------------------------------------------------

export interface ClassRow {
  id: string;
  branchId: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface SubjectRow {
  id: string;
  branchId: string;
  name: string;
  isActive: boolean;
}

/** Classes of the given branches (every visible branch when omitted). */
export async function listClasses(branchIds?: string[]): Promise<ClassRow[]> {
  let query = supabase.from('classes').select('id, branch_id, name, sort_order, is_active');
  if (branchIds) query = query.in('branch_id', branchIds);
  const { data, error } = await query.order('sort_order').order('name');
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    branchId: row.branch_id,
    name: row.name,
    sortOrder: row.sort_order,
    isActive: row.is_active,
  }));
}

export async function listSubjects(branchIds?: string[]): Promise<SubjectRow[]> {
  let query = supabase.from('subjects').select('id, branch_id, name, is_active');
  if (branchIds) query = query.in('branch_id', branchIds);
  const { data, error } = await query.order('name');
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    branchId: row.branch_id,
    name: row.name,
    isActive: row.is_active,
  }));
}

export interface ApplyClassInput {
  /** The name it has now when changing; null when adding. */
  originalName: string | null;
  name: string;
  sortOrder: number;
  isActive: boolean;
  branchIds: string[];
}

export async function applyClass(input: ApplyClassInput): Promise<number> {
  const { data, error } = await supabase.rpc('apply_class', {
    // When adding, the row is looked up by the new name (same as null).
    p_original_name: input.originalName ?? input.name,
    p_name: input.name,
    p_sort_order: input.sortOrder,
    p_is_active: input.isActive,
    p_branch_ids: input.branchIds,
  });
  if (error) fail(error);
  return data;
}

export interface ApplySubjectInput {
  originalName: string | null;
  name: string;
  isActive: boolean;
  branchIds: string[];
  /** With yearId, the subject's batches in that year become exactly batchIds. */
  yearId?: string;
  batchIds?: string[];
}

export async function applySubject(input: ApplySubjectInput): Promise<number> {
  const { data, error } = await supabase.rpc('apply_subject', {
    // When adding, the row is looked up by the new name (same as null).
    p_original_name: input.originalName ?? input.name,
    p_name: input.name,
    p_is_active: input.isActive,
    p_branch_ids: input.branchIds,
    p_academic_year_id: input.yearId,
    p_batch_ids: input.batchIds,
  });
  if (error) fail(error);
  return data;
}

// ---------------------------------------------------------------------
// Batches (per branch and year)
// ---------------------------------------------------------------------

export const SHIFTS = ['morning', 'evening'] as const;
export type Shift = (typeof SHIFTS)[number];

function isShift(value: string): value is Shift {
  return (SHIFTS as readonly string[]).includes(value);
}

export interface Batch {
  id: string;
  branchId: string;
  yearId: string;
  name: string;
  classId: string;
  className: string;
  classSortOrder: number;
  boardId: string;
  boardName: string;
  mediumId: string;
  mediumName: string;
  shift: Shift;
  isActive: boolean;
  subjectIds: string[];
  /** The batch's own start date (null: its class's, else the year's). */
  startsOn: string | null;
}

export interface BatchInput {
  name: string;
  classId: string;
  boardId: string;
  mediumId: string;
  shift: Shift;
  isActive: boolean;
  startsOn: string | null;
}

export async function listBatches(branchId: string, yearId: string): Promise<Batch[]> {
  const { data, error } = await supabase
    .from('batches')
    .select(
      'id, branch_id, academic_year_id, name, class_id, board_id, medium_id, shift, is_active, starts_on, ' +
        'classes (name, sort_order), boards (name), mediums (name), batch_subjects (subject_id)',
    )
    .eq('branch_id', branchId)
    .eq('academic_year_id', yearId)
    .order('name')
    .overrideTypes<
      {
        id: string;
        branch_id: string;
        academic_year_id: string;
        name: string;
        class_id: string;
        board_id: string;
        medium_id: string;
        shift: string;
        is_active: boolean;
        starts_on: string | null;
        classes: { name: string; sort_order: number } | null;
        boards: { name: string } | null;
        mediums: { name: string } | null;
        batch_subjects: { subject_id: string }[];
      }[],
      { merge: false }
    >();
  if (error) fail(error);
  return data
    .map((row) => ({
      id: row.id,
      branchId: row.branch_id,
      yearId: row.academic_year_id,
      name: row.name,
      classId: row.class_id,
      className: row.classes?.name ?? '',
      classSortOrder: row.classes?.sort_order ?? 0,
      boardId: row.board_id,
      boardName: row.boards?.name ?? '',
      mediumId: row.medium_id,
      mediumName: row.mediums?.name ?? '',
      shift: isShift(row.shift) ? row.shift : 'morning',
      isActive: row.is_active,
      subjectIds: row.batch_subjects.map((link) => link.subject_id),
      startsOn: row.starts_on,
    }))
    .sort((a, b) => a.classSortOrder - b.classSortOrder || a.name.localeCompare(b.name));
}

export async function saveBatch(
  scope: { branchId: string; yearId: string },
  id: string | null,
  input: BatchInput,
): Promise<void> {
  const row = {
    name: input.name,
    class_id: input.classId,
    board_id: input.boardId,
    medium_id: input.mediumId,
    shift: input.shift,
    is_active: input.isActive,
    starts_on: input.startsOn,
  };
  const { error, count } = id
    ? await supabase.from('batches').update(row, { count: 'exact' }).eq('id', id)
    : await supabase
        .from('batches')
        .insert({ ...row, branch_id: scope.branchId, academic_year_id: scope.yearId });
  if (error) failChange(error, id);
  if (id && count === 0) throw new AppError('gone');
}

// ---------------------------------------------------------------------
// Class start dates (per academic year)

export interface ClassStart {
  classId: string;
  startsOn: string;
}

export async function listClassStarts(branchId: string, yearId: string): Promise<ClassStart[]> {
  const { data, error } = await supabase
    .from('class_year_starts')
    .select('class_id, starts_on')
    .eq('branch_id', branchId)
    .eq('academic_year_id', yearId);
  if (error) fail(error);
  return data.map((row) => ({ classId: row.class_id, startsOn: row.starts_on }));
}

/** Sets a class's start date in a year; null goes back to the year's start. */
export async function saveClassStart(
  scope: { branchId: string; yearId: string },
  classId: string,
  startsOn: string | null,
): Promise<void> {
  const { error } = startsOn
    ? await supabase.from('class_year_starts').upsert({
        class_id: classId,
        academic_year_id: scope.yearId,
        // The database copies it from the class as well.
        branch_id: scope.branchId,
        starts_on: startsOn,
      })
    : await supabase
        .from('class_year_starts')
        .delete()
        .eq('class_id', classId)
        .eq('academic_year_id', scope.yearId);
  if (error) fail(error);
}

// ---------------------------------------------------------------------
// Holidays (per batch; one holiday can go to many batches)
// ---------------------------------------------------------------------

export interface HolidayRow {
  id: string;
  batchId: string;
  startsOn: string;
  endsOn: string;
  reason: string;
}

export async function listHolidays(branchId: string, yearId: string): Promise<HolidayRow[]> {
  const { data, error } = await supabase
    .from('batch_holidays')
    .select('id, batch_id, starts_on, ends_on, reason')
    .eq('branch_id', branchId)
    .eq('academic_year_id', yearId)
    .order('starts_on');
  if (error) fail(error);
  return data.map((row) => ({
    id: row.id,
    batchId: row.batch_id,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    reason: row.reason,
  }));
}

export interface HolidayInput {
  /** Rows of the holiday being edited, replaced by the new ones. */
  replaceIds: string[];
  batchIds: string[];
  startsOn: string;
  endsOn: string;
  reason: string;
}

export async function saveHoliday(input: HolidayInput): Promise<number> {
  const { data, error } = await supabase.rpc('save_holiday', {
    p_replace_ids: input.replaceIds,
    p_batch_ids: input.batchIds,
    p_starts_on: input.startsOn,
    p_ends_on: input.endsOn,
    p_reason: input.reason,
  });
  if (error) failChange(error, input.replaceIds.length > 0);
  return data;
}

/** Nothing deleted (all missing or out of reach): someone else removed them ("gone"). */
export async function deleteHolidays(ids: string[]): Promise<void> {
  const { error, count } = await supabase
    .from('batch_holidays')
    .delete({ count: 'exact' })
    .in('id', ids);
  if (error) failChange(error);
  if (ids.length > 0 && count === 0) throw new AppError('gone');
}
