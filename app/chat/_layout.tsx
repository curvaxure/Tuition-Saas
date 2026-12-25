import { Stack } from 'expo-router';

import { RequireSection } from '@/features/auth/RequireSection';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

// Chat screens open full screen over a role's tabs (M4): a conversation,
// its info and media, new group. Every signed-in role may use them; the
// database decides which chats each person sees.
export default function ChatLayout() {
  return (
    <RequireSection section="any">
      <Stack screenOptions={{ headerShown: false }} />
    </RequireSection>
  );
}
