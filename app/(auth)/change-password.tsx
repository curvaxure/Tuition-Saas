import { ChangePasswordScreen } from '@/features/auth/ChangePasswordScreen';
import { RequireGate } from '@/features/auth/RequireGate';

export default function ChangePasswordRoute() {
  return (
    <RequireGate gate="change_password">
      <ChangePasswordScreen />
    </RequireGate>
  );
}
