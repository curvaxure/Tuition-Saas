import { Stack } from 'expo-router';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function GroupLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
