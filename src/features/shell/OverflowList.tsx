import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, IconTile, ListItem, Text } from '@/components/ui';

import type { NavItem } from './navConfig';

const open = (entry: NavItem) => router.navigate(entry.href as never);

/** The menu items that are not phone tabs, as rows (teacher Me on phones). */
export function OverflowList({ items }: { items: readonly NavItem[] }) {
  const { t } = useTranslation();
  if (items.length === 0) return null;
  return (
    <Card padded={false}>
      {items.map((entry, index) => (
        <ListItem
          key={entry.name}
          title={t(`nav.${entry.label}`)}
          icon={entry.icon}
          iconTone={entry.tone ?? 'n'}
          divider={index > 0}
          onPress={() => open(entry)}
        />
      ))}
    </Card>
  );
}

/**
 * The More page grid (canvas A-More): two columns of cards, each a coloured
 * icon tile and the page name (12 padding, 10 gap, 14/18 semibold).
 */
export function OverflowTiles({ items }: { items: readonly NavItem[] }) {
  const { t } = useTranslation();
  if (items.length === 0) return null;
  return (
    <View className="-m-1.5 flex-row flex-wrap">
      {items.map((entry) => {
        const label = t(`nav.${entry.label}`);
        return (
          <View key={entry.name} className="w-1/2 p-1.5 tablet:w-1/3">
            <Card
              onPress={() => open(entry)}
              accessibilityRole="link"
              accessibilityLabel={label}
              padded={false}
              className="min-h-16 flex-row items-center gap-2.5 p-3"
            >
              <IconTile icon={entry.icon} tone={entry.tone ?? 'n'} />
              <Text variant="label" numberOfLines={2} className="flex-1">
                {label}
              </Text>
            </Card>
          </View>
        );
      })}
    </View>
  );
}
