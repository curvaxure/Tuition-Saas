import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui';

export function GallerySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text variant="caption" tone="muted">
        {title.toUpperCase()}
      </Text>
      {children}
    </View>
  );
}
