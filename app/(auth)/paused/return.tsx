import { RequireGate } from '@/features/auth/RequireGate';
import { CheckoutReturnScreen } from '@/features/billing/CheckoutReturnScreen';
import { RequireCentreHead } from '@/features/billing/RequireCentreHead';

export default function PausedReturnRoute() {
  return (
    <RequireGate gate="paused">
      <RequireCentreHead>
        <CheckoutReturnScreen base="/paused" />
      </RequireCentreHead>
    </RequireGate>
  );
}
