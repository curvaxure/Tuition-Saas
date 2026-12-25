import {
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
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  ChartLine,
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
  MessageSquareWarning,
  Layers,
  Megaphone,
  Menu as MenuIcon,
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
import type { RoleSection } from '@/features/auth/roleHome';
import { isFeatureEnabled } from '@/lib/clientConfig';
import type { AdminPermission, PlatformRole, Role } from '@/services/api';

// ui-context.md "Navigation per role". Phone: the items marked phoneTab
// in the bottom bar (staff also get "More"). Tablet and desktop: every
// item in the side nav. Phase 2 items arrive with their units.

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
  /** In the phone bottom bar ('admin': only for Admins; 'super': only the SuperAdmin). */
  phoneTab?: boolean | 'admin' | 'super';
  /** Admin needs this switch on; hidden otherwise (not greyed). */
  permission?: AdminPermission;
  superAdminOnly?: boolean;
  /** Not on the SuperAdmin's menu (covered by another item). */
  adminOnly?: boolean;
  /** Shown only when this client has the feature switched on. */
  feature?: FeatureName;
  /** Console: only these company roles (the owner sees everything). */
  platformRoles?: PlatformRole[];
  /** Console: the side nav group it sits under. */
  group?: 'platform' | 'public';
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
  item('student', 'index', { label: 'home', icon: House, phoneTab: true }),
  item('student', 'timetable', { label: 'timetable', icon: CalendarDays, phoneTab: true }),
  item('student', 'classroom', { label: 'classroom', icon: BookOpen, phoneTab: true }),
  // Canvas: Updates opens from Home; the Chat tab takes its place (M4).
  item('student', 'chat', { label: 'chat', icon: MessagesSquare, phoneTab: true }),
  item('student', 'announcements', { label: 'updates', icon: Megaphone }),
  item('student', 'me', { label: 'me', icon: User, phoneTab: true }),
];

const TEACHER: NavItem[] = [
  item('teacher', 'index', { label: 'today', icon: CalendarCheck, phoneTab: true }),
  item('teacher', 'timetable', { label: 'timetable', icon: CalendarDays, phoneTab: true }),
  item('teacher', 'classes', { label: 'classes', icon: Layers, phoneTab: true }),
  item('teacher', 'chat', { label: 'chat', icon: MessagesSquare, phoneTab: true }),
  item('teacher', 'me', { label: 'me', icon: User, phoneTab: true }),
  item('teacher', 'announcements', { label: 'announcements', icon: Megaphone }),
  item('teacher', 'leave', { label: 'leave', icon: CalendarOff }),
  item('teacher', 'exams', { label: 'exams', icon: FileCheck2 }),
  item('teacher', 'pay', { label: 'myPay', icon: Wallet, feature: 'teacherPay' }),
];

// Parent (M3): Home, Progress, Fees, Chat, Me on phones; the web side nav
// leaves Chat to the chat module (design W-P-*).
const PARENT: NavItem[] = [
  item('parent', 'index', { label: 'home', icon: House, phoneTab: true }),
  item('parent', 'progress', { label: 'progress', icon: ChartLine, phoneTab: true }),
  item('parent', 'fees', { label: 'fees', icon: Wallet, phoneTab: true }),
  item('parent', 'chats', { label: 'chat', icon: MessagesSquare, phoneTab: true }),
  item('parent', 'me', { label: 'me', icon: User, phoneTab: true }),
];

const STAFF: NavItem[] = [
  item('staff', 'index', { label: 'dashboard', icon: LayoutDashboard, phoneTab: true }),
  item('staff', 'super/branches', {
    label: 'branches',
    icon: Building2,
    phoneTab: true,
    superAdminOnly: true,
  }),
  item('staff', 'super/people', {
    label: 'people',
    icon: Users,
    phoneTab: true,
    superAdminOnly: true,
  }),
  // SuperAdmin: a phone tab; Admins with the Reports switch: under More.
  item('staff', 'reports', {
    label: 'reports',
    icon: BarChart3,
    phoneTab: 'super',
    permission: 'reports',
  }),
  // Canvas (Chat boards): Admin phones show Dashboard, Attendance,
  // Timetable, Chat, More; Students and Teachers move under More (M4).
  item('staff', 'students', { label: 'students', icon: GraduationCap }),
  item('staff', 'teachers', { label: 'teachers', icon: Users }),
  item('staff', 'attendance', { label: 'attendance', icon: ClipboardCheck, phoneTab: 'admin' }),
  item('staff', 'timetable', { label: 'timetable', icon: CalendarDays, phoneTab: 'admin' }),
  item('staff', 'chat', { label: 'chat', icon: MessagesSquare, phoneTab: true }),
  // With student leave switched off, kept only while requests still wait.
  item('staff', 'leave-requests', {
    label: 'leaveRequests',
    icon: CalendarOff,
    feature: 'selfAbsence',
  }),
  item('staff', 'fees', { label: 'fees', icon: IndianRupee, permission: 'fees' }),
  item('staff', 'teacher-pay', {
    label: 'teacherPay',
    icon: Wallet,
    permission: 'teacher_pay',
    feature: 'teacherPay',
  }),
  item('staff', 'content', { label: 'content', icon: FolderOpen }),
  item('staff', 'exams', { label: 'exams', icon: FileCheck2 }),
  item('staff', 'enquiries', {
    label: 'enquiries',
    icon: PhoneCall,
    permission: 'enquiries',
    feature: 'enquiries',
  }),
  item('staff', 'announcements', {
    label: 'announcements',
    icon: Megaphone,
    permission: 'announcements',
  }),
  item('staff', 'setup', { label: 'setup', icon: Settings2, permission: 'academics' }),
  item('staff', 'promotion', { label: 'promotion', icon: ArrowUpRight, permission: 'academics' }),
  item('staff', 'audit-log', { label: 'auditLog', icon: History }),
  item('staff', 'super/admins', { label: 'admins', icon: ShieldCheck, superAdminOnly: true }),
  item('staff', 'super/transfers', { label: 'transfers', icon: Repeat, superAdminOnly: true }),
  item('staff', 'super/years', { label: 'years', icon: CalendarDays, superAdminOnly: true }),
  item('staff', 'super/boards', { label: 'boards', icon: BookOpen, superAdminOnly: true }),
  // Admins with the Accounts switch handle their branch's requests.
  item('staff', 'super/consent-requests', {
    label: 'consentRequests',
    icon: FileCheck2,
    permission: 'accounts',
  }),
  // Chats people reported: the Centre head and the branch's office staff.
  item('staff', 'chat-reports', { label: 'chatReports', icon: MessageSquareWarning }),
  item('staff', 'problems', { label: 'problems', icon: LifeBuoy, superAdminOnly: true }),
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
 * The menu items this person may see, in menu order. `keep` names items
 * shown even though their feature is off (Leave requests while some wait).
 */
export function navItemsFor(
  role: Role,
  permissions: readonly AdminPermission[],
  keep: readonly string[] = [],
): NavItem[] {
  return itemsForRole(role, permissions).filter(
    (entry) =>
      entry.feature === undefined || isFeatureEnabled(entry.feature) || keep.includes(entry.name),
  );
}

function itemsForRole(role: Role, permissions: readonly AdminPermission[]): NavItem[] {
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
          (entry.permission === undefined || permissions.includes(entry.permission)),
      );
  }
}

/** Items for the phone bottom bar: the tabs, plus "More" for staff. */
export function phoneTabsFor(role: Role, items: readonly NavItem[]): NavItem[] {
  const tabs = items.filter((entry) => isPhoneTab(role, entry));
  return role === 'admin' || role === 'super_admin' ? [...tabs, MORE_ITEM] : tabs;
}

function isPhoneTab(role: Role, entry: NavItem): boolean {
  return (
    entry.phoneTab === true ||
    (entry.phoneTab === 'admin' && role === 'admin') ||
    (entry.phoneTab === 'super' && role === 'super_admin')
  );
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
