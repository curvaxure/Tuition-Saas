import { RequireGate } from '@/features/auth/RequireGate';
import { ChangePlanScreen } from '@/features/billing/ChangePlanScreen';
import { RequireCentreHead } from '@/features/billing/RequireCentreHead';

// A paused centre's Centre head picks a plan here (outside /staff, which
// needs the gates passed).
export default function PausedPlansRoute() {
  return (
    <RequireGate gate="paused">
      <RequireCentreHead>
        <ChangePlanScreen base="/paused" />
      </RequireCentreHead>
    </RequireGate>
  );
}
