import { AttendanceSync } from '@/features/attendance/AttendanceSync';
import { RequireSection } from '@/features/auth/RequireSection';
import { AppShell } from '@/features/shell/AppShell';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function TeacherLayout() {
  return (
    <RequireSection section="teacher">
      <AttendanceSync />
      <AppShell section="teacher" />
    </RequireSection>
  );
}
