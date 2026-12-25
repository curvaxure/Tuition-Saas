// Typed reads and writes. Every Supabase error leaves this file as an
// AppError. Table helpers are added by the units that need them.
import { AppError, toAppError } from '@/lib/errors';
import {
  fullLevels,
  levelsFromSwitches,
  noLevels,
  parseLevels,
  type StaffLevels,
} from '@/lib/staffLevels';

import { supabase } from './supabaseClient';

export const ROLES = ['super_admin', 'admin', 'teacher', 'student', 'parent'] as const;
export type Role = (typeof ROLES)[number];

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

/** The company's own team (platform owner console, SaaS M2). */
export const PLATFORM_ROLES = ['owner', 'support', 'sales', 'billing'] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export interface MyProfile {
  id: string;
  /** A centre role, or 'platform' for the company's team (no centre). */
  role: Role | 'platform';
  /** Set for the company's team only. */
  platformRole?: PlatformRole;
  username: string;
  fullName: string;
  /** Next first-login gate; 'ok' once the password is changed and (students) consent given. */
  gate: Gate;
  /** Admin switches that are on. A SuperAdmin has every switch; other roles none. */
  permissions: AdminPermission[];
  /**
   * Office staff permission levels (0 none - 3 full); every level Full for a
   * SuperAdmin, None for other roles. The server applies the same rules.
   */
  levels: StaffLevels;
  /** A Centre head who also teaches (has subjects); they can open the Teacher view. */
  teaches: boolean;
}

async function loadTeaches(): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('my_teaching');
    if (error || !data || typeof data !== 'object') return false;
    return (data as { teaching?: unknown }).teaching === true;
  } catch {
    return false;
  }
}

/** Levels from the server, or worked out from the old switches if that read fails. */
async function loadLevels(switches: AdminPermission[]): Promise<StaffLevels> {
  try {
    const { data, error } = await supabase.rpc('staff_levels');
    if (!error && data && typeof data === 'object') return parseLevels(data);
  } catch {
    // fall through
  }
  return levelsFromSwitches(switches);
}

export const ADMIN_PERMISSIONS = [
  'fees',
  'teacher_pay',
  'accounts',
  'academics',
  'enquiries',
  'reports',
  'announcements',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

function isAdminPermission(value: string): value is AdminPermission {
  return (ADMIN_PERMISSIONS as readonly string[]).includes(value);
}

// paused: the centre's plan ended or the company paused it (SaaS M2).
export const GATES = ['paused', 'change_password', 'consent', 'ok'] as const;
export type Gate = (typeof GATES)[number];

function isGate(value: unknown): value is Gate {
  return typeof value === 'string' && (GATES as readonly string[]).includes(value);
}

/**
 * The signed-in user's profile. RLS hides it when the account is
 * deactivated or deleted, so "no row" means the account cannot be used.
 */
export async function getMyProfile(userId: string): Promise<MyProfile> {
  const [profile, gate, switches] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, role, username, full_name')
      .eq('id', userId)
      .maybeSingle(),
    supabase.rpc('my_gate'),
    supabase.from('admin_permissions').select('permission').eq('user_id', userId),
  ]);
  if (profile.error) throw toAppError(profile.error);
  if (gate.error) throw toAppError(gate.error);
  if (switches.error) throw toAppError(switches.error);
  // No centre profile: the company's own team signs in to the console.
  if (!profile.data) {
    const platform = await getPlatformProfile(userId);
    if (platform) return platform;
  }
  // my_gate() is null for a deactivated or deleted account.
  if (!profile.data || gate.data === null) throw new AppError('account_inactive');
  if (!isRole(profile.data.role) || !isGate(gate.data)) throw new AppError('unknown');
  const role = profile.data.role;
  const permissions =
    role === 'super_admin'
      ? [...ADMIN_PERMISSIONS]
      : role === 'admin'
        ? switches.data.map((row) => row.permission).filter(isAdminPermission)
        : [];
  return {
    id: profile.data.id,
    role,
    username: profile.data.username,
    fullName: profile.data.full_name,
    gate: gate.data,
    permissions,
    levels:
      role === 'super_admin'
        ? fullLevels()
        : role === 'admin'
          ? await loadLevels(permissions)
          : noLevels(),
    teaches: role === 'super_admin' ? await loadTeaches() : false,
  };
}

function isPlatformRole(value: unknown): value is PlatformRole {
  return typeof value === 'string' && (PLATFORM_ROLES as readonly string[]).includes(value);
}

/** The company's team member signed in, or null (platform_me, SaaS M2). */
async function getPlatformProfile(userId: string): Promise<MyProfile | null> {
  const { data, error } = await supabase.rpc('platform_me');
  if (error) throw toAppError(error);
  const me = data as { role?: unknown; name?: unknown } | null;
  if (!me || !isPlatformRole(me.role)) return null;
  return {
    id: userId,
    role: 'platform',
    platformRole: me.role,
    username: '',
    fullName: typeof me.name === 'string' ? me.name : '',
    gate: 'ok',
    permissions: [],
    levels: noLevels(),
    teaches: false,
  };
}

export interface Branch {
  id: string;
  code: string;
  name: string;
}

/** Branches the user may see (RLS): all for a SuperAdmin, their own for staff. */
export async function listBranches(): Promise<Branch[]> {
  const { data, error } = await supabase.from('branches').select('id, code, name').order('name');
  if (error) throw toAppError(error);
  return data;
}

export interface AcademicYear {
  id: string;
  label: string;
  startsOn: string;
  endsOn: string;
  isCurrent: boolean;
}

/** Every academic year, newest first. */
export async function listAcademicYears(): Promise<AcademicYear[]> {
  const { data, error } = await supabase
    .from('academic_years')
    .select('id, label, starts_on, ends_on, is_current')
    .order('starts_on', { ascending: false });
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    label: row.label,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    isCurrent: row.is_current,
  }));
}

export interface PolicySection {
  heading: string;
  body: string;
}

export interface Policy {
  id: string;
  version: number;
  /** May contain {centre}; the screen fills in the client's name. */
  title: string;
  sections: PolicySection[];
  publishedAt: string;
}

function isPolicySections(value: unknown): value is PolicySection[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (item: unknown) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as Record<string, unknown>).heading === 'string' &&
        typeof (item as Record<string, unknown>).body === 'string',
    )
  );
}

/** The privacy policy version students consent to. */
export async function getCurrentPolicy(): Promise<Policy> {
  const { data, error } = await supabase
    .from('policy_versions')
    .select('id, version, title, sections, published_at')
    .eq('is_current', true)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) throw new AppError('not_found');
  if (!isPolicySections(data.sections)) throw new AppError('unknown');
  return {
    id: data.id,
    version: data.version,
    title: data.title,
    sections: data.sections,
    publishedAt: data.published_at,
  };
}

export const RELATIONS = ['mother', 'father', 'guardian'] as const;
export type Relation = (typeof RELATIONS)[number];

export interface ConsentInput {
  policyVersionId: string;
  givenByName: string;
  relation: Relation;
  /** Platform and OS version, stored with the consent. */
  device: string;
}

/** Records the parent's in-app consent; the server sets the time, student and method. */
export async function giveConsent(input: ConsentInput): Promise<void> {
  const { error } = await supabase.rpc('give_consent', {
    p_policy_version_id: input.policyVersionId,
    p_given_by_name: input.givenByName,
    p_relation: input.relation,
    p_device: input.device,
  });
  if (error) throw toAppError(error);
}
