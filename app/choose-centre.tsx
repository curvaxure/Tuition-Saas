import { RequireSection } from '@/features/auth/RequireSection';
import { ChooseCentreScreen } from '@/features/policies/ChooseCentreScreen';

export default function ChooseCentreRoute() {
  return (
    <RequireSection section="any">
      <ChooseCentreScreen />
    </RequireSection>
  );
}
