import { RequireSection } from '@/features/auth/RequireSection';
import { NotificationsScreen } from '@/features/notifications/NotificationsScreen';

export default function NotificationsRoute() {
  return (
    <RequireSection section="any">
      <NotificationsScreen />
    </RequireSection>
  );
}
