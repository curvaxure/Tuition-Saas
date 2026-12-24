import { RequireSection } from '@/features/auth/RequireSection';
import { AppShell } from '@/features/shell/AppShell';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function StaffLayout() {
  return (
    <RequireSection section="staff">
      <AppShell section="staff" />
    </RequireSection>
  );
}
