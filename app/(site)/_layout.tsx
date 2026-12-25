import { Redirect, Stack } from 'expo-router';

import { showsWebsite } from '@/features/site/showLanding';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

// Public website pages (SaaS unit M1a), web only. In the apps, and on a
// centre's own web address, they lead to sign in.
export default function SiteLayout() {
  if (!showsWebsite()) return <Redirect href="/sign-in" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
