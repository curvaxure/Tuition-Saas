import { toAppError } from '@/lib/errors';

import { assignmentSchema, lectureSchema } from '../schema';

describe('timetable errors', () => {
  it('names the clash from the exclusion constraint', () => {
    const clash = (name: string) =>
      toAppError({
        code: '23P01',
        message: `conflicting key value violates exclusion constraint "${name}"`,
      }).code;
    expect(clash('lectures_room_clash')).toBe('room_clash');
    expect(clash('lectures_teacher_clash')).toBe('teacher_clash');
    expect(clash('lectures_batch_clash')).toBe('batch_clash');
    expect(clash('teacher_assignments_no_overlap')).toBe('assignment_overlap');
    expect(clash('batch_holidays_no_overlap')).toBe('overlap');
  });

  it('uses the hint a trigger raises', () => {
    expect(toAppError({ code: '23514', hint: 'not_assigned' }).code).toBe('not_assigned');
    expect(toAppError({ code: '23514', hint: 'assignment_has_lectures' }).code).toBe(
      'assignment_has_lectures',
    );
    expect(toAppError({ code: '23514', hint: 'something_else' }).code).toBe('validation');
  });
});

describe('assignment form', () => {
  const base = { teacherId: 't1', startsOn: '2026-12-11', untilYearEnd: true, endsOn: '' };
  it('needs an end date only when not until the end of the year', () => {
    expect(assignmentSchema.safeParse(base).success).toBe(true);
    expect(assignmentSchema.safeParse({ ...base, untilYearEnd: false }).success).toBe(false);
    expect(
      assignmentSchema.safeParse({ ...base, untilYearEnd: false, endsOn: '2026-12-01' }).success,
    ).toBe(false);
    expect(
      assignmentSchema.safeParse({ ...base, untilYearEnd: false, endsOn: '2027-01-31' }).success,
    ).toBe(true);
  });
});

describe('lecture form', () => {
  const base = {
    subjectId: 's1',
    teacherId: 't1',
    roomId: '',
    weekly: true,
    weekday: '1',
    date: '',
    startsAt: '09:00',
    endsAt: '10:00',
    meetLink: '',
    startsOn: '2026-12-11',
    untilYearEnd: true,
    endsOn: '',
  };
  const ok = (values: Partial<typeof base>) =>
    lectureSchema.safeParse({ ...base, ...values }).success;

  it('accepts a weekly lecture of 15 minutes to 4 hours', () => {
    expect(ok({})).toBe(true);
    expect(ok({ endsAt: '09:10' })).toBe(false);
    expect(ok({ endsAt: '13:30' })).toBe(false);
    expect(ok({ startsAt: '9:00' })).toBe(false);
  });

  it('needs a date for a one-off lecture and a weekday for a weekly one', () => {
    expect(ok({ weekly: false })).toBe(false);
    expect(ok({ weekly: false, date: '2026-12-14' })).toBe(true);
    expect(ok({ weekday: '' })).toBe(false);
  });

  it('accepts only https links', () => {
    expect(ok({ meetLink: 'https://meet.google.com/abc-defg-hij' })).toBe(true);
    expect(ok({ meetLink: 'http://meet.google.com/abc' })).toBe(false);
    expect(lectureSchema.parse(base).meetLink).toBeNull();
  });
});
