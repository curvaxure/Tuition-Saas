import { RequireSection } from '@/features/auth/RequireSection';
import { AppShell } from '@/features/shell/AppShell';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function StudentLayout() {
  return (
    <RequireSection section="student">
      <AppShell section="student" />
    </RequireSection>
  );
}
