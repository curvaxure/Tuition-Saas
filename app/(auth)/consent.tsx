import { ConsentScreen } from '@/features/auth/ConsentScreen';
import { RequireGate } from '@/features/auth/RequireGate';

export default function ConsentRoute() {
  return (
    <RequireGate gate="consent">
      <ConsentScreen />
    </RequireGate>
  );
}
