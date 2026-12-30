import { cleanText } from '@/lib/text';
import { todayIst } from '@/lib/dates';
import type { Enquiry, EnquiryStatus } from '@/services/enquiriesApi';

export const PHONE_PATTERN = /^\+?[0-9 ]{6,20}$/;
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const isOpen = (status: EnquiryStatus) =>
  status === 'new' || status === 'contacted' || status === 'trial';

/** An open enquiry whose follow-up is today or earlier. */
export const isDue = (row: Pick<Enquiry, 'status' | 'followUpOn'>, today = todayIst()) =>
  isOpen(row.status) && row.followUpOn !== null && row.followUpOn <= today;

export type EnquiryFilter = 'due' | 'open' | 'joined' | 'lost' | 'all';

export function matchesFilter(row: Enquiry, filter: EnquiryFilter, today = todayIst()): boolean {
  switch (filter) {
    case 'due':
      return isDue(row, today);
    case 'open':
      return isOpen(row.status);
    case 'joined':
      return row.status === 'joined';
    case 'lost':
      return row.status === 'lost';
    default:
      return true;
  }
}

export interface EnquiryDraft {
  studentName: string;
  parentName: string;
  phone: string;
  email: string;
  classId: string;
  schoolName: string;
  source: string;
  status: EnquiryStatus;
  followUpOn: string;
  notes: string;
}

/** Field → message key of the first problems, or {} when it can be saved. */
export function checkDraft(draft: EnquiryDraft): Partial<Record<keyof EnquiryDraft, string>> {
  const errors: Partial<Record<keyof EnquiryDraft, string>> = {};
  const name = cleanText(draft.studentName);
  if (name.length < 1 || name.length > 120) errors.studentName = 'enquiries.errors.name';
  if (cleanText(draft.parentName).length > 120) errors.parentName = 'enquiries.errors.name';
  if (!PHONE_PATTERN.test(draft.phone.trim())) errors.phone = 'accounts.errors.phone';
  if (draft.email.trim() && !EMAIL_PATTERN.test(draft.email.trim()))
    errors.email = 'enquiries.errors.email';
  if (cleanText(draft.schoolName).length > 120) errors.schoolName = 'enquiries.errors.name';
  if (!draft.source) errors.source = 'enquiries.errors.source';
  if (cleanText(draft.notes).length > 2000) errors.notes = 'enquiries.errors.notes';
  return errors;
}
