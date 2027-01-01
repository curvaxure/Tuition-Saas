import { router } from 'expo-router';
import { CalendarOff, ClipboardCheck, Megaphone, PhoneCall, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import { Card, ListItem, StatusLabel, Text, type IconTileTone } from '@/components/ui';
import { useCanViewStaff } from '@/features/auth/useStaffRights';
import { useCanHandleEnquiries, useFollowUpsDue } from '@/features/enquiries/queries';
import { Eyebrow, PanelCard } from '@/features/office';
import { useWorkingBranch } from '@/features/setup/parts';
import { useBreakpoint } from '@/lib/useBreakpoint';

import type { TodayTotals } from './stats';

/**
 * Canvas "Needs action": a tinted icon, what waits and an "Open" link per
 * row; an eyebrow and a flat card on phones, a panel beside today's
 * lectures on wide screens.
 */
export function NeedsAction({ today }: { today: TodayTotals }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { branchId } = useWorkingBranch();
  const canEnquiries = useCanHandleEnquiries();
  const followUps = useFollowUpsDue(branchId, canEnquiries).data ?? 0;
  const canView = useCanViewStaff();
  const items: {
    key: string;
    count: number;
    text: string;
    icon: typeof Wallet;
    tone: IconTileTone;
    to: string;
  }[] = [
    {
      key: 'leave',
      count: today.openLeave,
      text: t('dashboard.needs.leave', { count: today.openLeave }),
      icon: CalendarOff,
      tone: 'r',
      to: '/staff/leave-requests',
    },
    {
      key: 'fees',
      count: today.overdueStudents ?? 0,
      text: t('dashboard.needs.fees', { count: today.overdueStudents ?? 0 }),
      icon: Wallet,
      tone: 'a',
      to: '/staff/fees',
    },
    {
      key: 'attendance',
      count: today.lecturesUnmarked,
      text: t('dashboard.needs.attendance', { count: today.lecturesUnmarked }),
      icon: ClipboardCheck,
      tone: 'b',
      to: '/staff/attendance',
    },
    {
      key: 'posts',
      count: today.postsWaiting ?? 0,
      text: t('dashboard.needs.posts', { count: today.postsWaiting ?? 0 }),
      icon: Megaphone,
      tone: 'y',
      to: '/staff/announcements?tab=approvals',
    },
    {
      key: 'enquiries',
      count: followUps,
      text: t('dashboard.needs.enquiries', { count: followUps }),
      icon: PhoneCall,
      tone: 'p',
      to: '/staff/enquiries',
    },
  ];
  // Only rows whose page this person's level can open (R4-4).
  const permissionOf: Record<string, Parameters<typeof canView>[0] | null> = {
    leave: 'leave',
    fees: 'fees_record',
    attendance: 'attendance',
    posts: 'announcements',
    enquiries: null,
  };
  const shown = items.filter((item) => {
    const permission = permissionOf[item.key];
    return (
      item.count > 0 && (permission === null || permission === undefined || canView(permission))
    );
  });

  const rows =
    shown.length === 0 ? (
      <Card className="flex-row items-center gap-3">
        <StatusLabel status="approved" label={t('dashboard.needsNone')} />
      </Card>
    ) : (
      shown.map((item, index) => (
        <ListItem
          key={item.key}
          icon={item.icon}
          iconTone={item.tone}
          title={item.text}
          divider={index > 0}
          accessibilityLabel={item.text}
          onPress={() => router.push(item.to as never)}
          right={
            <Text variant="label" tone="accent">
              {t('dashboard.open')}
            </Text>
          }
        />
      ))
    );

  if (wide) {
    return (
      <PanelCard title={t('dashboard.needsTitle')}>
        {shown.length === 0 ? (
          <Text variant="small" tone="muted" className="px-4 pb-4">
            {t('dashboard.needsNone')}
          </Text>
        ) : (
          rows
        )}
      </PanelCard>
    );
  }
  return (
    <>
      <Eyebrow>{t('dashboard.needsTitle')}</Eyebrow>
      {shown.length === 0 ? rows : <Card padded={false}>{rows}</Card>}
    </>
  );
}
