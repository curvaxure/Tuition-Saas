import type { StudentMark } from '@/services/attendanceApi';
import type { ExamResult } from '@/services/examsApi';

import {
  bySubject,
  examScore,
  lectureStatus,
  nextDue,
  publishedExams,
  shortExamName,
  subjectPercent,
  yearFeePaise,
} from '../logic';

const subject = (name: string, marks: number | null, max = 50, entered = true, absent = false) => ({
  subjectName: name,
  maxMarks: max,
  passMarks: 18,
  marks,
  absent,
  entered,
});

const exam = (name: string, published: boolean, subjects: ExamResult['subjects']): ExamResult => ({
  examId: name,
  name,
  startsOn: '2026-11-10',
  endsOn: '2026-11-10',
  published,
  reportCardFileId: null,
  reportCardOutdated: false,
  subjects,
});

describe('parent logic', () => {
  it('adds up an exam over the subjects that have marks', () => {
    const ut2 = exam('Unit test 2', true, [
      subject('Maths', 46),
      subject('Chemistry', 40),
      subject('Physics', 40),
      subject('Biology', null, 50, false),
    ]);
    expect(examScore(ut2)).toEqual({ marks: 126, max: 150, percent: 84 });
    expect(subjectPercent(ut2.subjects[0]!)).toBe(92);
    expect(subjectPercent(ut2.subjects[3]!)).toBeNull();
    expect(examScore(exam('Empty', true, [subject('Maths', null, 50, false)]))).toBeNull();
  });

  it('counts an absent subject as zero', () => {
    expect(
      examScore(exam('T', true, [subject('Maths', 30, 50, true, true), subject('Physics', 40)])),
    ).toEqual({
      marks: 40,
      max: 100,
      percent: 40,
    });
  });

  it('keeps only published exams with marks', () => {
    const list = [
      exam('A', true, [subject('Maths', 40)]),
      exam('B', false, [subject('Maths', 40)]),
      exam('C', true, [subject('Maths', null, 50, false)]),
    ];
    expect(publishedExams(list).map((e) => e.name)).toEqual(['A']);
  });

  it('finds the next installment left to pay', () => {
    const fees = {
      installments: [
        {
          id: '2',
          seq: 2,
          amountPaise: 2400000,
          dueOn: '2027-01-15',
          coveredPaise: 400000,
          status: 'part_paid' as const,
        },
        {
          id: '1',
          seq: 1,
          amountPaise: 2400000,
          dueOn: '2026-06-15',
          coveredPaise: 2400000,
          status: 'paid' as const,
        },
      ],
    };
    expect(nextDue(fees)).toEqual({ amountPaise: 2000000, dueOn: '2027-01-15' });
    expect(nextDue({ installments: [] })).toBeNull();
    expect(nextDue(null)).toBeNull();
  });

  it('works out the year fee like My fees', () => {
    expect(
      yearFeePaise({
        totals: {
          installmentsPaise: 4800000,
          openingPaise: 100000,
          finesPaise: 5000,
          discountsPaise: 200000,
          scholarshipsPaise: 0,
          waiversPaise: 5000,
        } as never,
      }),
    ).toBe(4700000);
  });

  it('groups attendance by subject; leave counts neither way', () => {
    const mark = (subjectName: string, status: StudentMark['status']): StudentMark => ({
      lectureId: Math.random().toString(),
      startsAt: '2026-12-01T10:30:00Z',
      subjectName,
      batchName: 'JEE',
      status,
    });
    expect(
      bySubject([
        mark('Maths', 'present'),
        mark('Maths', 'late'),
        mark('Maths', 'absent'),
        mark('Maths', 'on_leave'),
        mark('Physics', null),
        mark('Chemistry', 'present'),
      ]),
    ).toEqual([
      { subjectName: 'Chemistry', attended: 1, marked: 1, percent: 100 },
      { subjectName: 'Maths', attended: 2, marked: 3, percent: 67 },
    ]);
  });

  it('names a lecture by cancel, mark or time', () => {
    const now = new Date('2026-12-16T10:00:00Z');
    expect(
      lectureStatus(
        { status: 'cancelled', attendance: null, startsAt: '2026-12-16T11:00:00Z' },
        now,
      ),
    ).toBe('cancelled');
    expect(
      lectureStatus(
        { status: 'scheduled', attendance: 'late', startsAt: '2026-12-15T11:00:00Z' },
        now,
      ),
    ).toBe('late');
    expect(
      lectureStatus(
        { status: 'scheduled', attendance: 'on_leave', startsAt: '2026-12-15T11:00:00Z' },
        now,
      ),
    ).toBe('onLeave');
    expect(
      lectureStatus(
        { status: 'scheduled', attendance: null, startsAt: '2026-12-16T11:00:00Z' },
        now,
      ),
    ).toBe('upcoming');
    expect(
      lectureStatus(
        { status: 'scheduled', attendance: null, startsAt: '2026-12-16T09:00:00Z' },
        now,
      ),
    ).toBe('notYet');
  });

  it('shortens exam names for the chart', () => {
    expect(shortExamName('Unit test 2')).toBe('UT2');
    expect(shortExamName('Mid term')).toBe('Mid');
    expect(shortExamName('Preliminary exam')).toBe('Preli');
  });
});
