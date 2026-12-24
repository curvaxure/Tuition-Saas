import { RequireSection } from '@/features/auth/RequireSection';
import { SettingsScreen } from '@/features/settings/SettingsScreen';

export default function SettingsRoute() {
  return (
    <RequireSection section="any">
      <SettingsScreen />
    </RequireSection>
  );
}
