// One error type for the whole app (architecture.md, "Error Handling").
// Screens show t(error.messageKey), never a raw database or auth message.

export type AppErrorCode =
  | 'network'
  | 'not_allowed'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'invalid_credentials'
  | 'rate_limited'
  | 'account_inactive'
  | 'same_password'
  | 'weak_password'
  | 'weak_password_length'
  | 'weak_password_characters'
  | 'weak_password_pwned'
  | 'session_expired'
  | 'past_year'
  | 'overlap'
  | 'students_only'
  | 'too_many_accounts'
  | 'username_taken'
  | 'centre_required'
  | 'file_type'
  | 'file_too_large'
  | 'room_clash'
  | 'teacher_clash'
  | 'batch_clash'
  | 'assignment_overlap'
  | 'not_assigned'
  | 'subject_not_in_batch'
  | 'teacher_subject'
  | 'room_not_available'
  | 'outside_year'
  | 'lecture_past'
  | 'batch_inactive'
  | 'assignment_has_lectures'
  | 'teacher_has_classes'
  | 'payment_refunded'
  | 'enquiry_converted'
  | 'lecture_changed'
  | 'attendance_cancelled'
  | 'attendance_holiday'
  | 'attendance_early'
  | 'attendance_closed'
  | 'attendance_not_in_batch'
  | 'leave_past'
  | 'leave_too_long'
  | 'leave_overlap'
  | 'leave_decided'
  | 'leave_no_batch'
  | 'fee_too_much'
  | 'fee_plan_exists'
  | 'batch_fee_missing'
  | 'fee_no_batch'
  | 'request_open'
  | 'already_linked'
  | 'not_your_child'
  | 'wrong_pin'
  | 'pin_locked'
  | 'pin_required'
  | 'request_handled'
  | 'transfer_no_batch'
  | 'transfer_same_branch'
  | 'transfer_other_year'
  | 'transfer_date'
  | 'reference_required'
  | 'chat_blocked'
  | 'chat_left'
  | 'chat_pending'
  | 'chat_policy_off'
  | 'chat_members'
  | 'payment_date'
  | 'payment_reversed'
  | 'content_file'
  | 'youtube_link'
  | 'content_lecture'
  | 'assignment_marks'
  | 'assignment_due'
  | 'answer_files'
  | 'answer_graded'
  | 'not_turned_in'
  | 'assignment_closed'
  | 'assignment_closes'
  | 'pay_month_closed'
  | 'pay_terms'
  | 'start_outside_year'
  | 'announcement_audience'
  | 'substitute_busy'
  | 'no_substitute'
  | 'nothing_to_undo'
  | 'substitute_on_leave'
  | 'substitute_branch'
  | 'announcement_time'
  | 'announcement_decided'
  | 'too_many_reports'
  | 'pay_period_exists'
  | 'pay_period_closed'
  | 'pay_period_open'
  | 'payout_too_much'
  | 'refund_too_much'
  | 'quiz_empty'
  | 'exam_dates'
  | 'exam_subjects'
  | 'exam_has_marks'
  | 'not_in_batch'
  | 'exam_not_published'
  | 'enquiry_class'
  | 'enquiry_follow_up'
  | 'rollover_years'
  | 'promotion'
  | 'promotion_batch'
  | 'report_range'
  | 'quiz_locked'
  | 'quiz_closed'
  | 'quiz_attempted'
  | 'pay_adjust_too_much'
  | 'pay_month_future'
  | 'feature_off'
  | 'email_in_use'
  | 'code_invalid'
  | 'centre_code_taken'
  | 'centre_code_locked'
  | 'gstin_format'
  | 'branch_limit'
  | 'branch_in_use'
  | 'subject_in_use'
  | 'onboarding_order'
  | 'import_file'
  | 'import_headings'
  | 'own_permissions'
  | 'fees_adjust_needed'
  | 'lecture_requests_off'
  | 'centre_code'
  | 'last_centre_head'
  | 'plan_limit'
  | 'plan_feature'
  | 'coupon_invalid'
  | 'payments_not_set_up'
  | 'support_no_grant'
  | 'email_undeliverable'
  | 'plan_in_use'
  | 'last_owner'
  | 'not_on_trial'
  | 'confirm_text'
  | 'reason_required'
  | 'storage_failed'
  | 'gone'
  | 'change_refused'
  | 'unknown';

const MESSAGE_KEYS = {
  network: 'errors.network',
  not_allowed: 'errors.notAllowed',
  not_found: 'errors.notFound',
  validation: 'errors.validation',
  conflict: 'errors.conflict',
  invalid_credentials: 'errors.invalidCredentials',
  rate_limited: 'errors.rateLimited',
  account_inactive: 'errors.accountInactive',
  same_password: 'errors.samePassword',
  weak_password: 'errors.weakPassword',
  weak_password_length: 'errors.weakPasswordLength',
  weak_password_characters: 'errors.weakPasswordCharacters',
  weak_password_pwned: 'errors.weakPasswordPwned',
  session_expired: 'errors.sessionExpired',
  past_year: 'errors.pastYear',
  overlap: 'errors.overlap',
  students_only: 'errors.studentsOnly',
  too_many_accounts: 'errors.tooManyAccounts',
  username_taken: 'errors.usernameTaken',
  centre_required: 'errors.centreRequired',
  file_type: 'errors.fileType',
  file_too_large: 'errors.fileTooLarge',
  room_clash: 'errors.roomClash',
  teacher_clash: 'errors.teacherClash',
  batch_clash: 'errors.batchClash',
  assignment_overlap: 'errors.assignmentOverlap',
  not_assigned: 'errors.notAssigned',
  subject_not_in_batch: 'errors.subjectNotInBatch',
  teacher_subject: 'errors.teacherSubject',
  room_not_available: 'errors.roomNotAvailable',
  outside_year: 'errors.outsideYear',
  lecture_past: 'errors.lecturePast',
  batch_inactive: 'errors.batchInactive',
  assignment_has_lectures: 'errors.assignmentHasLectures',
  teacher_has_classes: 'errors.teacherHasClasses',
  payment_refunded: 'errors.paymentRefunded',
  enquiry_converted: 'errors.enquiryConverted',
  lecture_changed: 'errors.lectureChanged',
  attendance_cancelled: 'errors.attendanceCancelled',
  attendance_holiday: 'errors.attendanceHoliday',
  attendance_early: 'errors.attendanceEarly',
  attendance_closed: 'errors.attendanceClosed',
  attendance_not_in_batch: 'errors.attendanceNotInBatch',
  leave_past: 'errors.leavePast',
  leave_too_long: 'errors.leaveTooLong',
  leave_overlap: 'errors.leaveOverlap',
  leave_decided: 'errors.leaveDecided',
  leave_no_batch: 'errors.leaveNoBatch',
  fee_too_much: 'errors.feeTooMuch',
  fee_plan_exists: 'errors.feePlanExists',
  batch_fee_missing: 'errors.batchFeeMissing',
  fee_no_batch: 'errors.feeNoBatch',
  request_open: 'errors.requestOpen',
  already_linked: 'errors.alreadyLinked',
  not_your_child: 'errors.notYourChild',
  wrong_pin: 'errors.wrongPin',
  pin_locked: 'errors.pinLocked',
  pin_required: 'errors.pinRequired',
  request_handled: 'errors.requestHandled',
  own_permissions: 'errors.ownPermissions',
  fees_adjust_needed: 'errors.feesAdjustNeeded',
  lecture_requests_off: 'errors.lectureRequestsOff',
  centre_code: 'errors.centreCode',
  last_centre_head: 'errors.lastCentreHead',
  transfer_no_batch: 'errors.transferNoBatch',
  transfer_same_branch: 'errors.transferSameBranch',
  transfer_other_year: 'errors.transferOtherYear',
  transfer_date: 'errors.transferDate',
  reference_required: 'errors.referenceRequired',
  payment_date: 'errors.paymentDate',
  payment_reversed: 'errors.paymentReversed',
  content_file: 'errors.contentFile',
  youtube_link: 'errors.youtubeLink',
  content_lecture: 'errors.contentLecture',
  assignment_marks: 'errors.assignmentMarks',
  assignment_due: 'errors.assignmentDue',
  answer_files: 'errors.answerFiles',
  answer_graded: 'errors.answerGraded',
  not_turned_in: 'errors.notTurnedIn',
  assignment_closed: 'errors.assignmentClosed',
  assignment_closes: 'errors.assignmentCloses',
  pay_month_closed: 'errors.payMonthClosed',
  pay_terms: 'errors.payTerms',
  start_outside_year: 'errors.startOutsideYear',
  announcement_audience: 'errors.announcementAudience',
  announcement_time: 'errors.announcementTime',
  announcement_decided: 'errors.announcementDecided',
  too_many_reports: 'errors.tooManyReports',
  pay_period_exists: 'errors.payPeriodExists',
  pay_period_closed: 'errors.payPeriodClosed',
  pay_period_open: 'errors.payPeriodOpen',
  payout_too_much: 'errors.payoutTooMuch',
  refund_too_much: 'errors.refundTooMuch',
  quiz_empty: 'errors.quizEmpty',
  exam_dates: 'errors.examDates',
  exam_subjects: 'errors.examSubjects',
  exam_has_marks: 'errors.examHasMarks',
  not_in_batch: 'errors.notInBatch',
  exam_not_published: 'errors.examNotPublished',
  enquiry_class: 'errors.enquiryClass',
  enquiry_follow_up: 'errors.enquiryFollowUp',
  rollover_years: 'errors.rolloverYears',
  promotion: 'errors.promotion',
  promotion_batch: 'errors.promotionBatch',
  report_range: 'errors.reportRange',
  quiz_locked: 'errors.quizLocked',
  quiz_closed: 'errors.quizClosed',
  quiz_attempted: 'errors.quizAttempted',
  pay_adjust_too_much: 'errors.payAdjustTooMuch',
  pay_month_future: 'errors.payMonthFuture',
  feature_off: 'errors.featureOff',
  substitute_busy: 'errors.substituteBusy',
  no_substitute: 'errors.noSubstitute',
  nothing_to_undo: 'errors.nothingToUndo',
  substitute_on_leave: 'errors.substituteOnLeave',
  substitute_branch: 'errors.substituteBranch',
  email_in_use: 'errors.emailInUse',
  code_invalid: 'errors.codeInvalid',
  centre_code_taken: 'errors.centreCodeTaken',
  centre_code_locked: 'errors.centreCodeLocked',
  gstin_format: 'errors.gstinFormat',
  branch_limit: 'errors.branchLimit',
  branch_in_use: 'errors.branchInUse',
  subject_in_use: 'errors.subjectInUse',
  onboarding_order: 'errors.onboardingOrder',
  import_file: 'errors.importFile',
  import_headings: 'errors.importHeadings',
  chat_blocked: 'errors.chatBlocked',
  chat_left: 'errors.chatLeft',
  chat_pending: 'errors.chatPending',
  chat_policy_off: 'errors.chatPolicyOff',
  chat_members: 'errors.chatMembers',
  plan_limit: 'errors.planLimit',
  plan_feature: 'errors.planFeature',
  coupon_invalid: 'errors.couponInvalid',
  payments_not_set_up: 'errors.paymentsNotSetUp',
  support_no_grant: 'errors.supportNoGrant',
  email_undeliverable: 'errors.emailUndeliverable',
  plan_in_use: 'errors.planInUse',
  last_owner: 'errors.lastOwner',
  not_on_trial: 'errors.notOnTrial',
  confirm_text: 'errors.confirmText',
  reason_required: 'errors.reasonRequired',
  storage_failed: 'errors.storageFailed',
  gone: 'errors.gone',
  change_refused: 'errors.changeRefused',
  unknown: 'errors.somethingWentWrong',
} as const;

export type AppErrorMessageKey = (typeof MESSAGE_KEYS)[AppErrorCode];

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly messageKey: AppErrorMessageKey;

  constructor(code: AppErrorCode, options?: { cause?: unknown }) {
    super(code, options);
    this.name = 'AppError';
    this.code = code;
    this.messageKey = MESSAGE_KEYS[code];
  }
}

// Supabase Auth error codes we expect.
const AUTH_CODES: Record<string, AppErrorCode> = {
  invalid_credentials: 'invalid_credentials',
  over_request_rate_limit: 'rate_limited',
  user_banned: 'account_inactive',
  same_password: 'same_password',
  weak_password: 'weak_password',
  reauthentication_needed: 'session_expired',
  session_not_found: 'session_expired',
  session_expired: 'session_expired',
  refresh_token_not_found: 'session_expired',
  refresh_token_already_used: 'session_expired',
  // Sign up one-time code (M1b).
  otp_expired: 'code_invalid',
  otp_disabled: 'not_allowed',
};

// Postgres / PostgREST error codes we expect.
const PG_CODES: Record<string, AppErrorCode> = {
  '42501': 'not_allowed', // insufficient privilege or RLS violation
  PGRST116: 'not_found', // .single() matched no row
  P0002: 'not_found', // raised by our functions when a row is missing
  '23505': 'conflict', // unique violation
  '23503': 'conflict', // foreign key violation
  '23514': 'validation', // check violation
  '23502': 'validation', // not null violation
  '22P02': 'validation', // invalid input syntax
  '23P01': 'overlap', // exclusion violation (overlapping date ranges)
  P0429: 'rate_limited', // raised by our functions (too many uploads)
};

// Hints our triggers and functions raise (timetable, setup).
const HINTS: Record<string, AppErrorCode> = {
  // Plans and billing (M2).
  plan_limit: 'plan_limit',
  plan_feature: 'plan_feature',
  coupon_invalid: 'coupon_invalid',
  support_no_grant: 'support_no_grant',
  // platform-team: Auth will not send an invite to this address.
  email_undeliverable: 'email_undeliverable',
  plan_in_use: 'plan_in_use',
  last_owner: 'last_owner',
  not_on_trial: 'not_on_trial',
  confirm: 'confirm_text',
  past_year: 'past_year',
  not_assigned: 'not_assigned',
  subject_not_in_batch: 'subject_not_in_batch',
  teacher_subject: 'teacher_subject',
  room_not_available: 'room_not_available',
  outside_year: 'outside_year',
  lecture_past: 'lecture_past',
  batch_inactive: 'batch_inactive',
  assignment_has_lectures: 'assignment_has_lectures',
  teacher_has_classes: 'teacher_has_classes',
  payment_refunded: 'payment_refunded',
  lecture_not_scheduled: 'lecture_changed',
  lecture_not_cancelled: 'lecture_changed',
  reason_required: 'validation',
  attendance_cancelled: 'attendance_cancelled',
  attendance_holiday: 'attendance_holiday',
  attendance_early: 'attendance_early',
  attendance_closed: 'attendance_closed',
  attendance_not_in_batch: 'attendance_not_in_batch',
  leave_past: 'leave_past',
  leave_too_long: 'leave_too_long',
  leave_overlap: 'leave_overlap',
  leave_decided: 'leave_decided',
  leave_no_batch: 'leave_no_batch',
  leave_dates: 'validation',
  call_note_required: 'validation',
  fee_too_much: 'fee_too_much',
  fee_plan_exists: 'fee_plan_exists',
  batch_fee_missing: 'batch_fee_missing',
  fee_no_batch: 'fee_no_batch',
  request_open: 'request_open',
  // Parent role (M3).
  already_linked: 'already_linked',
  relation: 'validation',
  request_handled: 'request_handled',
  // Policies and permissions (SaaS M5).
  own_permissions: 'own_permissions',
  not_office_staff: 'not_allowed',
  fees_adjust: 'fees_adjust_needed',
  lecture_requests_off: 'lecture_requests_off',
  lecture_time: 'validation',
  centre_code: 'centre_code',
  centre_closed: 'conflict',
  last_centre_head: 'last_centre_head',
  body_required: 'validation',
  requested_by: 'validation',
  transfer_no_batch: 'transfer_no_batch',
  transfer_same_branch: 'transfer_same_branch',
  transfer_other_year: 'transfer_other_year',
  transfer_date: 'transfer_date',
  reference_required: 'reference_required',
  payment_date: 'payment_date',
  payment_reversed: 'payment_reversed',
  amount_required: 'validation',
  ledger_append_only: 'not_allowed',
  // Content (Unit 20).
  text: 'validation',
  file: 'content_file',
  youtube: 'youtube_link',
  lecture: 'content_lecture',
  // Assignments (Unit 21).
  marks: 'assignment_marks',
  due: 'assignment_due',
  files: 'answer_files',
  graded: 'answer_graded',
  not_turned_in: 'not_turned_in',
  closed: 'assignment_closed',
  closes: 'assignment_closes',
  pay_month_closed: 'pay_month_closed',
  pay_terms: 'pay_terms',
  start_outside_year: 'start_outside_year',
  // Announcements (Unit 22).
  audience: 'announcement_audience',
  publish_at: 'announcement_time',
  decided: 'announcement_decided',
  // Problem reports (Unit 24).
  too_many: 'too_many_reports',
  pay_period_exists: 'pay_period_exists',
  pay_period_closed: 'pay_period_closed',
  pay_period_open: 'pay_period_open',
  payout_too_much: 'payout_too_much',
  refund_too_much: 'refund_too_much',
  fine_grace: 'validation',
  fine_waived: 'conflict',
  // Quizzes (Unit 30).
  quiz_question: 'validation',
  quiz_empty: 'quiz_empty',
  quiz_locked: 'quiz_locked',
  quiz_published: 'conflict',
  quiz_closed: 'quiz_closed',
  quiz_attempted: 'quiz_attempted',
  // Exams (Unit 31).
  exam_dates: 'exam_dates',
  exam_subjects: 'exam_subjects',
  exam_has_marks: 'exam_has_marks',
  not_in_batch: 'not_in_batch',
  exam_published: 'conflict',
  exam_not_published: 'exam_not_published',
  doubt_answered: 'conflict',
  reason: 'validation',
  enquiry_class: 'enquiry_class',
  enquiry_follow_up: 'enquiry_follow_up',
  rollover_years: 'rollover_years',
  promotion: 'promotion',
  promotion_batch: 'promotion_batch',
  report_range: 'report_range',
  enquiry_status: 'validation',
  enquiry_student: 'validation',
  enquiry_converted: 'enquiry_converted',
  pay_adjust_too_much: 'pay_adjust_too_much',
  pay_month_future: 'pay_month_future',
  feature_off: 'feature_off',
  pay_note_required: 'validation',
  payout_cancelled: 'conflict',
  // Teacher leave and substitutes (Unit 27).
  decision_note_required: 'validation',
  substitute_same: 'validation',
  substitute_busy: 'substitute_busy',
  no_substitute: 'no_substitute',
  nothing_to_undo: 'nothing_to_undo',
  substitute_on_leave: 'substitute_on_leave',
  substitute_branch: 'substitute_branch',
  // Website, sign up and onboarding (M1).
  lead_limit: 'rate_limited',
  lead_contact: 'validation',
  lead_message: 'validation',
  signup_limit: 'rate_limited',
  email_in_use: 'email_in_use',
  centre_code_taken: 'centre_code_taken',
  centre_code_locked: 'centre_code_locked',
  gstin_format: 'gstin_format',
  branch_limit: 'branch_limit',
  branch_in_use: 'branch_in_use',
  subject_in_use: 'subject_in_use',
  onboarding_class_missing: 'onboarding_order',
  import_file: 'import_file',
  import_headings: 'import_headings',
  lecture_cancelled: 'lecture_changed',
  lecture_started: 'lecture_past',
  // Chat (M4).
  chat_not_member: 'not_allowed',
  chat_not_allowed: 'not_allowed',
  chat_blocked: 'chat_blocked',
  chat_left: 'chat_left',
  chat_pending: 'chat_pending',
  chat_policy_off: 'chat_policy_off',
  chat_members: 'chat_members',
  chat_name: 'validation',
  chat_body: 'validation',
  chat_file: 'file_type',
  chat_link: 'validation',
};

const CONSTRAINTS: Record<string, AppErrorCode> = {
  lectures_room_clash: 'room_clash',
  lectures_teacher_clash: 'teacher_clash',
  lectures_batch_clash: 'batch_clash',
  teacher_assignments_no_overlap: 'assignment_overlap',
};

function lookup(table: Record<string, AppErrorCode>, key: string): AppErrorCode | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

function field(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/** Converts anything thrown by Supabase (auth, PostgREST, fetch) into an AppError. */
/** The AppError code for a database hint, if it names one (used for function answers too). */
export function codeForHint(hint: string): AppErrorCode | undefined {
  return lookup(HINTS, hint);
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  const code = field(error, 'code');
  const status = field(error, 'status');
  const name = field(error, 'name');
  const message = String(field(error, 'message') ?? '');

  // Database triggers that raise with a hint name the exact problem.
  const hint = field(error, 'hint');
  if (typeof hint === 'string') {
    const byHint = lookup(HINTS, hint);
    if (byHint) return new AppError(byHint, { cause: error });
  }
  // Exclusion constraints name what clashed.
  if (code === '23P01') {
    const constraint = /"([a-z_]+)"/.exec(message)?.[1] ?? '';
    const byConstraint = lookup(CONSTRAINTS, constraint);
    if (byConstraint) return new AppError(byConstraint, { cause: error });
  }

  // Auth says why a password is weak (R3L-2): name the missing part.
  if (code === 'weak_password') return weakPasswordError(error);

  if (typeof code === 'string') {
    const mapped = lookup(AUTH_CODES, code) ?? lookup(PG_CODES, code);
    if (mapped) return new AppError(mapped, { cause: error });
  }
  if (status === 429) return new AppError('rate_limited', { cause: error });
  if (
    name === 'AuthRetryableFetchError' ||
    (name === 'TypeError' && /fetch|network/i.test(message)) ||
    /network request failed|failed to fetch/i.test(message)
  ) {
    return new AppError('network', { cause: error });
  }
  return new AppError('unknown', { cause: error });
}

/** Auth's weak_password answer lists reasons: length, characters and/or pwned. */
function weakPasswordError(error: unknown): AppError {
  const reasons = field(error, 'reasons');
  const list = Array.isArray(reasons) ? reasons.map(String) : [];
  if (list.includes('characters'))
    return new AppError('weak_password_characters', { cause: error });
  if (list.includes('length')) return new AppError('weak_password_length', { cause: error });
  if (list.includes('pwned')) return new AppError('weak_password_pwned', { cause: error });
  return new AppError('weak_password', { cause: error });
}

/**
 * A detail read that failed because the item is gone or out of reach: our
 * detail functions answer an empty result (not_found) or 42501 for both,
 * so the screen shows "deleted or you no longer have access" (R3L-3).
 */
export function isGone(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  const { code } = toAppError(error);
  return code === 'not_found' || code === 'not_allowed' || code === 'gone';
}

/**
 * For an edit or delete of an item the person already had open. A missing
 * row (PGRST116 from .single(), P0002, a function's not_found, or an update
 * that matched 0 rows) means someone else deleted or changed it: 'gone'.
 * Our SQL answers 42501 for a missing item too, so it never says whether
 * the item exists (code-standards.md, "Deletes"); on a change that becomes
 * 'change_refused', which names both causes instead of only "no access".
 */
export function toChangeError(error: unknown): AppError {
  const appError = toAppError(error);
  if (appError.code === 'not_found') return new AppError('gone', { cause: error });
  if (appError.code === 'not_allowed') return new AppError('change_refused', { cause: error });
  return appError;
}
