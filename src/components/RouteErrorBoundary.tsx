import type { ErrorBoundaryProps } from 'expo-router';
import { View } from 'react-native';

import { ErrorState } from '@/components/ui';

// Shared Expo Router ErrorBoundary; every route group re-exports it.
export function RouteErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View className="flex-1 justify-center bg-base">
      <ErrorState onRetry={retry} />
    </View>
  );
}
