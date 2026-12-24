// "Report a problem" (Unit 24b). Anyone signed in reports; the SuperAdmin
// is told, lists the reports and resolves them. Every Supabase error
// leaves this file as an AppError.
import { toAppError } from '@/lib/errors';

import { supabase } from './supabaseClient';

function fail(error: unknown): never {
  throw toAppError(error);
}

const SQL_NULL = null as unknown as string;

export interface ProblemInput {
  message: string;
  /** The route they came from. */
  screen: string | null;
  platform: 'web' | 'android' | 'ios';
  appVersion: string | null;
}

export async function reportProblem(input: ProblemInput): Promise<string> {
  const { data, error } = await supabase.rpc('report_problem', {
    p_message: input.message,
    p_screen: input.screen ?? SQL_NULL,
    p_platform: input.platform,
    p_version: input.appVersion ?? SQL_NULL,
  });
  if (error) fail(error);
  return data;
}

export type ProblemStatus = 'open' | 'resolved';

export interface Problem {
  id: string;
  reporterName: string;
  reporterUsername: string;
  role: string;
  branchName: string | null;
  message: string;
  screen: string | null;
  platform: string | null;
  appVersion: string | null;
  status: ProblemStatus;
  createdAt: string;
  resolvedAt: string | null;
}

/** SuperAdmin: reports, newest first. */
export async function listProblems(status: ProblemStatus): Promise<Problem[]> {
  const { data, error } = await supabase.rpc('problem_list', { p_status: status });
  if (error) fail(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    reporterName: row.reporter_name,
    reporterUsername: row.reporter_username,
    role: row.role,
    branchName: row.branch_name,
    message: row.message,
    screen: row.screen,
    platform: row.platform,
    appVersion: row.app_version,
    status: row.status as ProblemStatus,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
  }));
}

export async function resolveProblem(id: string, resolved: boolean): Promise<void> {
  const { error } = await supabase.rpc('resolve_problem', { p_id: id, p_resolved: resolved });
  if (error) fail(error);
}
