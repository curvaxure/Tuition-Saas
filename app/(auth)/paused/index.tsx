import { RequireGate } from '@/features/auth/RequireGate';
import { PausedScreen } from '@/features/billing/PlanStates';

export default function PausedRoute() {
  return (
    <RequireGate gate="paused">
      <PausedScreen />
    </RequireGate>
  );
}
