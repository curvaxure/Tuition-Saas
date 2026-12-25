// Canvas stat cards for office pages. Phones (A-Enquiries, A-TeacherPerf):
// a small card, 12 padding, a 22/28 extra-bold number over a caption, three
// to a row (.grid3). Wide (W-A-Enquiries, W-A-Reports): a tinted card with
// an icon top right, a 28/34 extra-bold number, a 14/18 semibold label and
// a caption, four to a row (.g4).
import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { Card, Icon, Text, type CardTone, type IconTone } from '@/components/ui';

export interface Stat {
  key: string;
  value: string;
  label: string;
  caption?: string;
  icon: LucideIcon;
  tone: 'b' | 'y' | 'g' | 'p' | 'a' | 'r';
}

const TONES: Record<Stat['tone'], { card: CardTone; icon: IconTone }> = {
  b: { card: 'info', icon: 'accent2' },
  y: { card: 'accentSoft', icon: 'accent' },
  g: { card: 'success', icon: 'success' },
  p: { card: 'tertiary', icon: 'accent3' },
  a: { card: 'warning', icon: 'warning' },
  r: { card: 'error', icon: 'error' },
};

/** A row of stat cards: small plain ones on phones, tinted ones on wide screens. */
export function StatRow({ stats, wide }: { stats: readonly Stat[]; wide: boolean }) {
  if (!wide) {
    return (
      <View className="flex-row gap-3">
        {stats.map((stat) => (
          <View key={stat.key} className="min-w-0 flex-1">
            <Card padded={false} className="p-3">
              <Text numeric numberOfLines={1} className="font-extrabold text-plan">
                {stat.value}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={2}>
                {stat.label}
              </Text>
            </Card>
          </View>
        ))}
      </View>
    );
  }
  return (
    <View className="flex-row gap-3.5">
      {stats.map((stat) => {
        const tone = TONES[stat.tone];
        return (
          <View key={stat.key} className="min-w-0 flex-1">
            <Card tone={tone.card} className="gap-1.5">
              <View className="flex-row justify-end">
                <Icon icon={stat.icon} size={22} tone={tone.icon} />
              </View>
              <Text
                variant="display"
                numeric
                numberOfLines={1}
                className="font-extrabold tracking-display"
              >
                {stat.value}
              </Text>
              <Text variant="label" tone="secondary" numberOfLines={1}>
                {stat.label}
              </Text>
              {stat.caption ? (
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {stat.caption}
                </Text>
              ) : null}
            </Card>
          </View>
        );
      })}
    </View>
  );
}
