import { useSession } from '@/features/auth/SessionProvider';
import { useBranches } from '@/features/shell/queries';
import { useScope } from '@/stores/scope';

/**
 * The branch a setup page works on: an Admin's own branch; for the
 * SuperAdmin the branch picked in the top bar (null = "All branches").
 */
export function useWorkingBranch() {
  const { state } = useSession();
  const isSuperAdmin = state.status === 'signedIn' && state.user.profile.role === 'super_admin';
  const branches = useBranches();
  const picked = useScope((scope) => scope.branchId);
  const list = branches.data ?? [];
  const branchId = isSuperAdmin ? picked : (list[0]?.id ?? null);
  return { branchId, branches: list, isSuperAdmin, loading: branches.isPending };
}
