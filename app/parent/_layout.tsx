import { RequireSection } from '@/features/auth/RequireSection';
import { ParentShell } from '@/features/parent/ParentShell';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function ParentLayout() {
  return (
    <RequireSection section="parent">
      <ParentShell />
    </RequireSection>
  );
}
