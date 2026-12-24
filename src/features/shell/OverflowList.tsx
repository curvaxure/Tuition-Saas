import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ListItem } from '@/components/ui';

import type { NavItem } from './navConfig';

/** The menu items that are not phone tabs: the More page and the bottom of Me. */
export function OverflowList({ items }: { items: readonly NavItem[] }) {
  const { t } = useTranslation();
  if (items.length === 0) return null;
  return (
    <View className="overflow-hidden rounded-2xl border border-default bg-surface">
      {items.map((entry) => (
        <ListItem
          key={entry.name}
          title={t(`nav.${entry.label}`)}
          icon={entry.icon}
          onPress={() => router.navigate(entry.href as never)}
        />
      ))}
    </View>
  );
}
