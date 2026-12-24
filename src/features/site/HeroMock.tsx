// The landing hero's picture (canvas W-Site-Home, right column): a "Today"
// dashboard card and a student's phone, drawn with views. Decorative.
import { Check, TriangleAlert } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Avatar, Icon, ProgressBar, Text } from '@/components/ui';

function Stat({ label, value, soft }: { label: string; value: string; soft?: boolean }) {
  return (
    <View
      style={{ flex: 1 }}
      className={
        soft
          ? 'border-accent-soft gap-0.5 rounded-card border bg-accent-soft p-3'
          : 'gap-0.5 rounded-card border border-default bg-surface p-3'
      }
    >
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text className="font-bold text-[22px] leading-[28px]">{value}</Text>
    </View>
  );
}

function Row({ name, ok, status }: { name: string; ok: boolean; status: string }) {
  return (
    <View className="py-2.5 flex-row items-center justify-between border-t border-default">
      <View className="flex-row items-center gap-2">
        <Avatar name={name} />
        <Text className="font-semibold text-[14px] leading-[20px]">{name}</Text>
      </View>
      <View className="flex-row items-center gap-1.5">
        <Icon icon={ok ? Check : TriangleAlert} size={16} tone={ok ? 'success' : 'warning'} />
        <Text
          tone={ok ? 'success' : 'warning'}
          className="font-semibold text-[13px] leading-[18px]"
        >
          {status}
        </Text>
      </View>
    </View>
  );
}

export function HeroMock() {
  const { t } = useTranslation();
  const m = (key: string) => t(`site.home.mock.${key}` as 'site.home.mock.today');
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ minHeight: 440 }}>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 70,
          top: 0,
          shadowColor: '#1C1A17',
          shadowOpacity: 0.12,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 30 },
        }}
        className="gap-3.5 rounded-3xl border border-default bg-surface p-[22px]"
      >
        <View className="flex-row items-center justify-between">
          <Text className="font-bold">{m('today')}</Text>
          <Text variant="caption" tone="muted">
            {m('date')}
          </Text>
        </View>
        <View className="flex-row gap-3">
          <Stat label={m('present')} value={m('presentValue')} soft />
          <Stat label={m('lectures')} value={m('lecturesValue')} />
          <Stat label={m('feesIn')} value={m('feesValue')} />
        </View>
        <View>
          <Row name="Aarav Joshi" ok status={m('rowPresent')} />
          <Row name="Diya Kulkarni" ok={false} status={m('rowFeesDue')} />
          <Row name="Kabir Singh" ok status={m('rowPresent')} />
        </View>
      </View>
      <View
        style={{
          position: 'absolute',
          right: 0,
          bottom: 0,
          width: 200,
          height: 330,
          borderRadius: 30,
          borderWidth: 8,
          shadowColor: '#1C1A17',
          shadowOpacity: 0.2,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: 30 },
        }}
        className="gap-2.5 border-ink bg-surface p-3.5"
      >
        <Text className="font-bold text-[14px] leading-[20px]">{m('hi')}</Text>
        <View className="p-2.5 gap-0.5 rounded-card bg-accent">
          <Text variant="caption" tone="onAccent">
            {m('next')}
          </Text>
          <Text tone="onAccent" className="font-bold text-[14px] leading-[20px]">
            {m('nextLecture')}
          </Text>
          <Text variant="caption" tone="onAccent">
            {m('room')}
          </Text>
        </View>
        <View className="p-2.5 gap-1 rounded-card border border-default bg-surface">
          <Text variant="caption" tone="muted">
            {m('homework')}
          </Text>
          <Text className="font-bold text-[13px] leading-[18px]">{m('homeworkTitle')}</Text>
          <ProgressBar value={0.6} label={m('homework')} />
        </View>
        <View className="p-2.5 gap-1 rounded-card border border-default bg-surface">
          <Text variant="caption" tone="muted">
            {m('attendance')}
          </Text>
          <Text className="font-bold text-[13px] leading-[18px]">{m('attendanceValue')}</Text>
        </View>
      </View>
    </View>
  );
}
