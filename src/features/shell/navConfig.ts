import {
  ArchiveRestore,
  ArrowUpRight,
  BadgePercent,
  Globe,
  Headset,
  KeyRound,
  LineChart,
  MessageCircleQuestion,
  MessagesSquare,
  Power,
  SlidersHorizontal,
  UsersRound,
  PhoneCall,
  BarChart3,
  BookOpen,
  ChartLine,
  CircleHelp,
  ClipboardList,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FolderOpen,
  GraduationCap,
  History,
  House,
  IndianRupee,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Layers,
  Megaphone,
  Menu as MenuIcon,
  MessageSquareWarning,
  Repeat,
  Settings2,
  ShieldCheck,
  User,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';

import type { FeatureName } from '../../../clients/types';
import type { IconTileTone } from '@/components/ui';
import type { RoleSection } from '@/features/auth/roleHome';
import { isFeatureEnabled } from '@/lib/clientConfig';
import { levelRights, noLevels, type StaffLevels, type StaffPermission } from '@/lib/staffLevels';
import type { PlatformRole, Role } from '@/services/api';

// ui-context.md "Navigation per role", matched to the SaaS canvas boards:
// phone bottom bars from S-Home, T-Today, A-Dashboard and SA-People (the
// tabs and their order are PHONE_TABS below; staff also get "More");
// tablet and desktop side nav from W-S-Home, W-T-Today, W-A-Dashboard and
// W-SA-Dashboard (order and groups in SIDE_NAV_GROUPS). More tiles take
// their colour from `tone` (canvas A-More).

export type NavLabel =
  | 'home'
  | 'timetable'
  | 'classroom'
  | 'updates'
  | 'me'
  | 'today'
  | 'classes'
  | 'announcements'
  | 'dashboard'
  | 'students'
  | 'teachers'
  | 'more'
  | 'profile'
  | 'attendance'
  | 'leaveRequests'
  | 'fees'
  | 'content'
  | 'setup'
  | 'auditLog'
  | 'branches'
  | 'people'
  | 'reports'
  | 'admins'
  | 'transfers'
  | 'years'
  | 'boards'
  | 'consentRequests'
  | 'problems'
  | 'leave'
  | 'teacherPay'
  | 'myPay'
  | 'exams'
  | 'enquiries'
  | 'promotion'
  | 'chat'
  | 'chatReports'
  | 'progress'
  | 'assignments'
  | 'quizzes'
  | 'doubts'
  | 'deleted'
  | 'policies'
  | 'supportAccess'
  | 'contactSupport'
  | 'closeCentre'
  | 'billing'
  // Platform owner console (SaaS M2).
  | 'overview'
  | 'institutes'
  | 'revenue'
  | 'plansFeatures'
  | 'coupons'
  | 'tickets'
  | 'supportSignIn'
  | 'team'
  | 'website';

export interface NavItem {
  /** Route name inside the section folder (file path without extension). */
  name: string;
  href: string;
  label: NavLabel;
  icon: LucideIcon;
  /** Tile colour on the More page (canvas A-More .ico); neutral when unset. */
  tone?: IconTileTone;
  /**
   * Office staff see it with any of these permissions at View or more and
   * not at None (M5 levels); hidden otherwise, not greyed. The Centre head
   * has every level.
   */
  level?: readonly StaffPermission[];
  superAdminOnly?: boolean;
  /** Not on the SuperAdmin's menu (covered by another item). */
  adminOnly?: boolean;
  /** Shown only when this client has the feature switched on. */
  feature?: FeatureName;
  /** Console: only these company roles (the owner sees everything). */
  platformRoles?: PlatformRole[];
  /** Console: the side nav group it sits under. */
  group?: 'platform' | 'public';
  /**
   * A page inside another tab's folder (e.g. me/exams): the menu opens it
   * by its address; it is not a tab route of the section's navigator.
   */
  nested?: boolean;
}

const item = (
  section: RoleSection,
  name: string,
  rest: Omit<NavItem, 'name' | 'href'>,
): NavItem => ({
  name,
  href: name === 'index' ? `/${section}` : `/${section}/${name}`,
  ...rest,
});

const STUDENT: NavItem[] = [
  item('student', 'index', { label: 'home', icon: House }),
  item('student', 'timetable', { label: 'timetable', icon: CalendarDays }),
  item('student', 'classroom', { label: 'classroom', icon: BookOpen }),
  // Canvas S-Home: Updates is no longer a tab; Home ("See all updates")
  // and Me (the Updates row) open it.
  item('student', 'announcements', { label: 'updates', icon: Megaphone, tone: 'y' }),
  // Canvas W-S-Home side nav: Exams and Doubts (wide screens; on phones
  // they open from Me and Classroom).
  item('student', 'me/exams', { label: 'exams', icon: FileCheck2, tone: 'p', nested: true }),
  item('student', 'classroom/doubts', {
    label: 'doubts',
    icon: CircleHelp,
    tone: 'a',
    nested: true,
  }),
  item('student', 'chat', { label: 'chat', icon: MessagesSquare }),
  item('student', 'me', { label: 'me', icon: User }),
];

const TEACHER: NavItem[] = [
  item('teacher', 'index', { label: 'today', icon: CalendarCheck }),
  item('teacher', 'timetable', { label: 'timetable', icon: CalendarDays }),
  item('teacher', 'classes', { label: 'classes', icon: Layers }),
  // Canvas W-T-Today side nav: Assignments, Quizzes and Doubts across the
  // teacher's classes (design pass part 2), then Exams, Announcements, Leave.
  item('teacher', 'assignments', { label: 'assignments', icon: ClipboardList, tone: 'b' }),
  item('teacher', 'quizzes', { label: 'quizzes', icon: ListChecks, tone: 'p' }),
  item('teacher', 'doubts', { label: 'doubts', icon: CircleHelp, tone: 'a' }),
  item('teacher', 'chat', { label: 'chat', icon: MessagesSquare }),
  item('teacher', 'exams', { label: 'exams', icon: FileCheck2, tone: 'p' }),
  item('teacher', 'announcements', { label: 'announcements', icon: Megaphone, tone: 'y' }),
  item('teacher', 'leave', { label: 'leave', icon: CalendarOff, tone: 'b' }),
  item('teacher', 'pay', { label: 'myPay', icon: Wallet, tone: 'g', feature: 'teacherPay' }),
  item('teacher', 'me', { label: 'me', icon: User }),
];

// Parent (M3, canvas P-* and W-P-*): Home, Progress, Fees, Chat, Me.
const PARENT: NavItem[] = [
  item('parent', 'index', { label: 'home', icon: House }),
  item('parent', 'progress', { label: 'progress', icon: ChartLine }),
  item('parent', 'fees', { label: 'fees', icon: Wallet }),
  item('parent', 'chats', { label: 'chat', icon: MessagesSquare }),
  item('parent', 'me', { label: 'me', icon: User }),
];

// Canvas W-A-Dashboard side nav order (Office staff); the Centre head's
// order and groups come from SIDE_NAV_GROUPS.
const STAFF: NavItem[] = [
  item('staff', 'index', { label: 'dashboard', icon: LayoutDashboard }),
  item('staff', 'super/branches', { label: 'branches', icon: Building2, superAdminOnly: true }),
  item('staff', 'super/people', { label: 'people', icon: Users, superAdminOnly: true }),
  item('staff', 'students', {
    label: 'students',
    icon: GraduationCap,
    tone: 'b',
    level: ['students'],
  }),
  item('staff', 'teachers', { label: 'teachers', icon: Users, tone: 'p', level: ['teachers'] }),
  item('staff', 'timetable', {
    label: 'timetable',
    icon: CalendarDays,
    tone: 'b',
    level: ['timetable'],
  }),
  item('staff', 'attendance', {
    label: 'attendance',
    icon: ClipboardCheck,
    tone: 'g',
    level: ['attendance'],
  }),
  item('staff', 'chat', { label: 'chat', icon: MessagesSquare }),
  // With student leave switched off, kept only while requests still wait.
  item('staff', 'leave-requests', {
    label: 'leaveRequests',
    icon: CalendarOff,
    tone: 'r',
    level: ['leave'],
    feature: 'selfAbsence',
  }),
  item('staff', 'fees', {
    label: 'fees',
    icon: IndianRupee,
    tone: 'p',
    level: ['fees_record', 'fees_adjust'],
  }),
  item('staff', 'content', { label: 'content', icon: FolderOpen, tone: 'b', level: ['content'] }),
  item('staff', 'announcements', {
    label: 'announcements',
    icon: Megaphone,
    tone: 'y',
    level: ['announcements'],
  }),
  // Exams and results sit with content (roles doc: "Syllabus, content library,
  // exams, results").
  item('staff', 'exams', { label: 'exams', icon: FileCheck2, tone: 'p', level: ['content'] }),
  item('staff', 'enquiries', {
    label: 'enquiries',
    icon: PhoneCall,
    tone: 'b',
    level: ['enquiries'],
    feature: 'enquiries',
  }),
  item('staff', 'teacher-pay', {
    label: 'teacherPay',
    icon: Wallet,
    tone: 'g',
    level: ['teacher_pay'],
    feature: 'teacherPay',
  }),
  item('staff', 'promotion', {
    label: 'promotion',
    icon: ArrowUpRight,
    tone: 'y',
    level: ['setup'],
  }),
  // Centre head: a phone tab; Office staff with Reports at View: under More.
  item('staff', 'reports', { label: 'reports', icon: BarChart3, tone: 'b', level: ['reports'] }),
  item('staff', 'setup', { label: 'setup', icon: Settings2, level: ['setup'] }),
  item('staff', 'audit-log', { label: 'auditLog', icon: History }),
  // Office staff with Students at View or more see their branch's requests.
  item('staff', 'super/consent-requests', {
    label: 'consentRequests',
    icon: FileCheck2,
    tone: 'y',
    level: ['students'],
  }),
  // Canvas A-Deleted: enquiries and notes deleted in the last 30 days.
  item('staff', 'deleted', { label: 'deleted', icon: ArchiveRestore, tone: 'a' }),
  // Chats people reported (M4): the Centre head and the branch's office staff.
  item('staff', 'chat-reports', { label: 'chatReports', icon: MessageSquareWarning, tone: 'a' }),
  item('staff', 'problems', {
    label: 'problems',
    icon: LifeBuoy,
    tone: 'a',
    superAdminOnly: true,
  }),
  item('staff', 'super/admins', { label: 'admins', icon: ShieldCheck, superAdminOnly: true }),
  item('staff', 'super/transfers', { label: 'transfers', icon: Repeat, superAdminOnly: true }),
  item('staff', 'super/years', { label: 'years', icon: CalendarDays, superAdminOnly: true }),
  item('staff', 'super/boards', { label: 'boards', icon: BookOpen, superAdminOnly: true }),
  item('staff', 'super/policies', {
    label: 'policies',
    icon: SlidersHorizontal,
    superAdminOnly: true,
  }),
  item('staff', 'super/support', { label: 'supportAccess', icon: Headset, superAdminOnly: true }),
  item('staff', 'support', { label: 'contactSupport', icon: MessageCircleQuestion }),
  item('staff', 'super/close-centre', { label: 'closeCentre', icon: Power, superAdminOnly: true }),
  // The Centre head's plan, usage and invoices (SaaS unit M2).
  item('staff', 'billing', { label: 'billing', icon: CreditCard, superAdminOnly: true }),
];

/**
 * Phone bottom bar per role, in canvas order (S-Home, T-Today,
 * A-Dashboard, SA-People). Staff also get More at the end.
 */
const PHONE_TABS: Record<Role, readonly string[]> = {
  // Canvas: Home, Timetable, Classroom, Chat, Me.
  student: ['index', 'timetable', 'classroom', 'chat', 'me'],
  // Canvas: Today, Timetable, Classes, Doubts, Chat, Me (six-tab bar).
  teacher: ['index', 'timetable', 'classes', 'doubts', 'chat', 'me'],
  // Canvas: Dashboard, Attendance, Timetable, Chat, More.
  admin: ['index', 'attendance', 'timetable', 'chat'],
  // Canvas: Dashboard, Branches, People, Reports, Chat, More.
  super_admin: ['index', 'super/branches', 'super/people', 'reports', 'chat'],
  // Canvas P-Home: Home, Progress, Fees, Chat, Me.
  parent: ['index', 'progress', 'fees', 'chats', 'me'],
};

/** Side-nav group headings (canvas .side .grp), shown on tablet and desktop. */
export type NavGroup = 'tools' | 'centre' | 'centreHead' | 'insideBranch';

interface NavSectionSpec {
  group?: NavGroup;
  /** Item names in order; items of the role that no section names go last. */
  names: readonly string[];
}

/**
 * Canvas W-A-Dashboard (Office staff): the daily items, then "Phase 2"
 * (here "More tools") and "Centre". Canvas W-SA-Dashboard (Centre head):
 * the four headline items, then "SuperAdmin" (here "Centre head") and
 * "Inside a branch". Students and teachers have one list.
 */
const SIDE_NAV_GROUPS: Partial<Record<Role, readonly NavSectionSpec[]>> = {
  admin: [
    {
      names: [
        'index',
        'students',
        'teachers',
        'timetable',
        'attendance',
        'leave-requests',
        'fees',
        'content',
        'announcements',
        'chat',
      ],
    },
    { group: 'tools', names: ['exams', 'enquiries', 'teacher-pay', 'promotion', 'reports'] },
    {
      group: 'centre',
      names: ['setup', 'audit-log', 'super/consent-requests', 'chat-reports', 'deleted', 'support'],
    },
  ],
  super_admin: [
    { names: ['index', 'super/branches', 'super/people', 'reports', 'chat'] },
    {
      group: 'centreHead',
      names: [
        'super/admins',
        'super/transfers',
        'super/years',
        'super/boards',
        'super/consent-requests',
        'chat-reports',
        'problems',
        'deleted',
        'super/policies',
        'super/support',
        'billing',
        'support',
        'super/close-centre',
      ],
    },
    {
      group: 'insideBranch',
      names: [
        'students',
        'teachers',
        'fees',
        'audit-log',
        'timetable',
        'attendance',
        'leave-requests',
        'teacher-pay',
        'content',
        'announcements',
        'exams',
        'enquiries',
        'setup',
        'promotion',
      ],
    },
  ],
};

export interface NavSection {
  group?: NavGroup;
  items: NavItem[];
}

/** The side nav's sections for this person: groups in canvas order, empty ones left out. */
export function sideNavSections(role: Role, items: readonly NavItem[]): NavSection[] {
  const spec = SIDE_NAV_GROUPS[role];
  if (!spec) return [{ items: [...items] }];
  const byName = new Map(items.map((entry) => [entry.name, entry]));
  const used = new Set<string>();
  const sections = spec.map((section) => {
    const found = section.names.flatMap((name) => {
      const entry = byName.get(name);
      if (!entry) return [];
      used.add(name);
      return [entry];
    });
    return { group: section.group, items: found };
  });
  const rest = items.filter((entry) => !used.has(entry.name));
  const last = sections[sections.length - 1];
  if (rest.length > 0 && last) last.items.push(...rest);
  return sections.filter((section) => section.items.length > 0);
}

// The platform owner console (canvas W-P-*): one side nav on every width.
export const PLATFORM: NavItem[] = [
  item('platform', 'index', { label: 'overview', icon: LayoutDashboard, group: 'platform' }),
  item('platform', 'institutes', { label: 'institutes', icon: Building2, group: 'platform' }),
  item('platform', 'revenue', {
    label: 'revenue',
    icon: LineChart,
    group: 'platform',
    platformRoles: ['billing'],
  }),
  item('platform', 'plans', { label: 'plansFeatures', icon: Layers, group: 'platform' }),
  item('platform', 'coupons', {
    label: 'coupons',
    icon: BadgePercent,
    group: 'platform',
    platformRoles: ['billing', 'sales'],
  }),
  item('platform', 'tickets', {
    label: 'tickets',
    icon: MessagesSquare,
    group: 'platform',
    platformRoles: ['support'],
  }),
  item('platform', 'support', {
    label: 'supportSignIn',
    icon: KeyRound,
    group: 'platform',
    platformRoles: ['support'],
  }),
  item('platform', 'team', {
    label: 'team',
    icon: UsersRound,
    group: 'platform',
    platformRoles: [],
  }),
];

/** Console items a company role may open (owner: all; team: owner only). */
export function platformItemsFor(role: PlatformRole): NavItem[] {
  return PLATFORM.filter(
    (entry) =>
      role === 'owner' || entry.platformRoles === undefined || entry.platformRoles.includes(role),
  );
}

export const PLATFORM_WEBSITE_ICON = Globe;

/** Staff phones get a "More" tab listing the items that are not tabs. */
export const MORE_ITEM: NavItem = item('staff', 'more', { label: 'more', icon: MenuIcon });

/** My profile: a page of every section, opened from the avatar menu and Me, not a menu item. */
export const PROFILE_ITEMS: Record<RoleSection, NavItem> = {
  student: item('student', 'profile', { label: 'profile', icon: UserRound }),
  teacher: item('teacher', 'profile', { label: 'profile', icon: UserRound }),
  staff: item('staff', 'profile', { label: 'profile', icon: UserRound }),
  parent: item('parent', 'profile', { label: 'profile', icon: UserRound }),
  platform: item('platform', 'profile', { label: 'profile', icon: UserRound }),
};

/** Every route a section's navigator knows about (filtered menus come from navItemsFor). */
export const SECTION_ROUTES: Record<RoleSection, NavItem[]> = {
  student: [...STUDENT, PROFILE_ITEMS.student],
  teacher: [...TEACHER, PROFILE_ITEMS.teacher],
  staff: [...STAFF, MORE_ITEM, PROFILE_ITEMS.staff],
  parent: [...PARENT, PROFILE_ITEMS.parent],
  platform: PLATFORM,
};

/**
 * The menu items this person may see, in menu order. Office staff see an
 * item at View or more of its permission (their own `levels`); the same
 * list decides which routes the shell lets them open. `keep` names items
 * shown even though their feature is off (Leave requests while some wait).
 */
export function navItemsFor(
  role: Role,
  levels: StaffLevels = noLevels(),
  keep: readonly string[] = [],
): NavItem[] {
  return itemsForRole(role, levels).filter(
    (entry) =>
      entry.feature === undefined || isFeatureEnabled(entry.feature) || keep.includes(entry.name),
  );
}

function itemsForRole(role: Role, levels: StaffLevels): NavItem[] {
  switch (role) {
    case 'student':
      return STUDENT;
    case 'teacher':
      return TEACHER;
    case 'parent':
      return PARENT;
    case 'super_admin':
      return STAFF.filter((entry) => !entry.adminOnly);
    case 'admin':
      return STAFF.filter(
        (entry) =>
          !entry.superAdminOnly &&
          (entry.level === undefined ||
            entry.level.some((permission) => levelRights(role, levels, permission).view)),
      );
  }
}

/** Items for the phone bottom bar, in canvas order, plus "More" for staff. */
export function phoneTabsFor(role: Role, items: readonly NavItem[]): NavItem[] {
  const tabs = PHONE_TABS[role].flatMap((name) => items.filter((entry) => entry.name === name));
  return role === 'admin' || role === 'super_admin' ? [...tabs, MORE_ITEM] : tabs;
}

function isPhoneTab(role: Role, entry: NavItem): boolean {
  return PHONE_TABS[role].includes(entry.name);
}

/** Items reached through More (staff phones) or Me (teacher phones). */
export function overflowItems(role: Role, items: readonly NavItem[]): NavItem[] {
  return items.filter((entry) => !isPhoneTab(role, entry));
}

/** The item whose page is showing, by longest matching href. */
export function activeItem(pathname: string, items: readonly NavItem[]): NavItem | undefined {
  return [...items, MORE_ITEM]
    .filter((entry) => pathname === entry.href || pathname.startsWith(`${entry.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
