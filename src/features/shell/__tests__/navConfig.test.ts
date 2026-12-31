import { fullLevels, noLevels, presetLevels, type StaffLevels } from '@/lib/staffLevels';

import {
  activeItem,
  navItemsFor,
  overflowItems,
  phoneTabsFor,
  sideNavSections,
} from '../navConfig';

jest.mock('@/services/supabaseClient', () => ({ supabase: {} }));
let mockFeatures: Record<string, boolean> = { teacherPay: true };
jest.mock('@/lib/clientConfig', () => ({
  isFeatureEnabled: (name: string) => mockFeatures[name] === true,
}));

const labels = (items: { label: string }[]) => items.map((entry) => entry.label);
const only = (over: Partial<StaffLevels>): StaffLevels => ({ ...noLevels(), ...over });

describe('navItemsFor', () => {
  it('gives students the canvas tabs (Chat; Updates opens from Home and Me) and no fees', () => {
    const items = navItemsFor('student');
    expect(labels(phoneTabsFor('student', items))).toEqual([
      'home',
      'timetable',
      'classroom',
      'chat',
      'me',
    ]);
    expect(labels(overflowItems('student', items))).toEqual(['updates', 'exams', 'doubts']);
    expect(labels(items)).not.toContain('fees');
  });

  it('puts teacher announcements, leave, exams and pay outside the phone tabs', () => {
    const items = navItemsFor('teacher');
    expect(labels(phoneTabsFor('teacher', items))).toEqual([
      'today',
      'timetable',
      'classes',
      'doubts',
      'chat',
      'me',
    ]);
    expect(labels(overflowItems('teacher', items))).toEqual([
      'assignments',
      'quizzes',
      'exams',
      'announcements',
      'leave',
      'myPay',
    ]);
  });

  it('hides items of a feature this client has switched off', () => {
    mockFeatures = { teacherPay: false };
    expect(labels(navItemsFor('teacher'))).not.toContain('myPay');
    expect(labels(navItemsFor('admin', only({ teacher_pay: 1 })))).not.toContain('teacherPay');
    mockFeatures = { teacherPay: true };
    expect(labels(navItemsFor('admin', only({ teacher_pay: 1 })))).toContain('teacherPay');
    expect(labels(navItemsFor('admin', only({ fees_record: 3 })))).not.toContain('teacherPay');
  });

  it('keeps Leave requests with student leave off only while asked to', () => {
    mockFeatures = { teacherPay: true, selfAbsence: false };
    expect(labels(navItemsFor('admin', only({ leave: 1 })))).not.toContain('leaveRequests');
    expect(labels(navItemsFor('admin', only({ leave: 1 }), ['leave-requests']))).toContain(
      'leaveRequests',
    );
    mockFeatures = { teacherPay: true, selfAbsence: true };
    expect(labels(navItemsFor('admin', only({ leave: 1 })))).toContain('leaveRequests');
    expect(labels(navItemsFor('admin', only({ leave: 0 })))).not.toContain('leaveRequests');
    mockFeatures = { teacherPay: true };
  });

  it('shows an office staff item at View or more and hides it at None', () => {
    mockFeatures = { teacherPay: true, enquiries: true };
    // Front desk: Setup and Reports None; Teacher pay and Content at View.
    const frontDesk = labels(navItemsFor('admin', presetLevels('frontDesk')));
    expect(frontDesk).not.toContain('setup');
    expect(frontDesk).not.toContain('reports');
    expect(frontDesk).not.toContain('promotion');
    expect(frontDesk).toEqual(
      expect.arrayContaining([
        'teacherPay',
        'enquiries',
        'announcements',
        'fees',
        'attendance',
        'content',
        'exams',
      ]),
    );

    const viewing = labels(
      navItemsFor('admin', only({ setup: 1, teacher_pay: 1, enquiries: 1, announcements: 1 })),
    );
    expect(viewing).toEqual(
      expect.arrayContaining(['setup', 'teacherPay', 'enquiries', 'announcements', 'promotion']),
    );
    expect(viewing).not.toContain('students');
    expect(viewing).not.toContain('fees');

    const nothing = labels(navItemsFor('admin', noLevels()));
    expect(nothing).toEqual(
      expect.arrayContaining(['dashboard', 'chat', 'auditLog', 'contactSupport']),
    );
    expect(nothing).not.toContain('attendance');
    expect(nothing).not.toContain('timetable');

    const manager = labels(navItemsFor('admin', fullLevels()));
    expect(manager).toEqual(expect.arrayContaining(['fees', 'setup', 'announcements']));
    mockFeatures = { teacherPay: true };
  });

  it('opens Fees with either money permission and Consent requests with Students', () => {
    expect(labels(navItemsFor('admin', only({ fees_adjust: 1 })))).toContain('fees');
    expect(labels(navItemsFor('admin', only({ students: 1 })))).toContain('consentRequests');
    expect(labels(navItemsFor('admin', only({ teachers: 3 })))).not.toContain('consentRequests');
  });

  it('never shows SuperAdmin items to an Admin', () => {
    const items = labels(navItemsFor('admin', fullLevels()));
    expect(items).not.toContain('branches');
    expect(items).not.toContain('admins');
  });

  it('gives Admin and SuperAdmin phones their tabs plus More', () => {
    const admin = navItemsFor('admin', fullLevels());
    expect(labels(phoneTabsFor('admin', admin))).toEqual([
      'dashboard',
      'attendance',
      'timetable',
      'chat',
      'more',
    ]);
    const owner = navItemsFor('super_admin', fullLevels());
    expect(labels(phoneTabsFor('super_admin', owner))).toEqual([
      'dashboard',
      'branches',
      'people',
      'reports',
      'chat',
      'more',
    ]);
    expect(labels(overflowItems('super_admin', owner))).toEqual(
      expect.arrayContaining(['timetable', 'fees', 'admins', 'years']),
    );
  });
});

describe('Reports', () => {
  it('is a phone tab for the SuperAdmin and under More for office staff at View', () => {
    const admin = navItemsFor('admin', only({ reports: 1 }));
    expect(labels(admin)).toContain('reports');
    expect(labels(phoneTabsFor('admin', admin))).not.toContain('reports');
    expect(labels(overflowItems('admin', admin))).toContain('reports');
    expect(labels(navItemsFor('admin', only({ fees_record: 3 })))).not.toContain('reports');
  });
});

describe('sideNavSections', () => {
  it('groups the Office staff menu as on the canvas', () => {
    const sections = sideNavSections('admin', navItemsFor('admin', fullLevels()));
    expect(sections.map((section) => section.group)).toEqual([undefined, 'tools', 'centre']);
    expect(labels(sections[0]?.items ?? []).slice(0, 5)).toEqual([
      'dashboard',
      'students',
      'teachers',
      'timetable',
      'attendance',
    ]);
  });

  it('gives the Centre head their own group and the branch pages last', () => {
    const items = navItemsFor('super_admin', fullLevels());
    const sections = sideNavSections('super_admin', items);
    expect(sections.map((section) => section.group)).toEqual([
      undefined,
      'centreHead',
      'insideBranch',
    ]);
    expect(labels(sections[0]?.items ?? [])).toEqual([
      'dashboard',
      'branches',
      'people',
      'reports',
      'chat',
    ]);
    // Every item appears once.
    expect(sections.flatMap((section) => section.items)).toHaveLength(items.length);
  });

  it('keeps one list for students and teachers', () => {
    expect(sideNavSections('teacher', navItemsFor('teacher'))).toHaveLength(1);
  });
});

describe('activeItem', () => {
  const items = navItemsFor('super_admin', fullLevels());

  it('matches the longest href, so the dashboard does not win everywhere', () => {
    expect(activeItem('/staff', items)?.label).toBe('dashboard');
    expect(activeItem('/staff/fees', items)?.label).toBe('fees');
    expect(activeItem('/staff/super/years', items)?.label).toBe('years');
    expect(activeItem('/staff/fees/receipt/1', items)?.label).toBe('fees');
  });
});
