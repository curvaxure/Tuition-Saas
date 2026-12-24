import { Stack } from 'expo-router';

export { RouteErrorBoundary as ErrorBoundary } from '@/components/RouteErrorBoundary';

export default function DevLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
