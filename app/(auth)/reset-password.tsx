import { useLocalSearchParams } from 'expo-router';

import { ResetPasswordScreen } from '@/features/auth/ResetPasswordScreen';

// Opened from the reset email: /reset-password?token_hash=…&type=recovery
export default function ResetPasswordRoute() {
  const { token_hash } = useLocalSearchParams<{ token_hash?: string }>();
  return (
    <ResetPasswordScreen tokenHash={typeof token_hash === 'string' ? token_hash : undefined} />
  );
}
