import { router } from 'expo-router';
import {
  CalendarOff,
  ClipboardCheck,
  FileCheck2,
  IndianRupee,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Card, ListItem } from '@/components/ui';

import { sectionFor } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useFeature } from '@/lib/useFeature';

import { navItemsFor, overflowItems, type NavItem } from './navConfig';
import { OverflowList } from './OverflowList';
import { useNavKeep } from './useNavKeep';

/** Staff phones: every menu item that is not a bottom tab. */
export function MoreScreen() {
  const { state } = useSession();
  const centreRole = state.status === 'signedIn' ? state.user.profile.role : null;
  const keep = useNavKeep(centreRole === 'platform' ? null : centreRole);
  if (state.status !== 'signedIn') return null;
  const { role, permissions } = state.user.profile;
  if (role === 'platform') return null;
  return (
    <ScrollView contentContainerClassName="w-full max-w-content self-center p-4">
      <OverflowList items={overflowItems(role, navItemsFor(role, permissions, keep))} />
    </ScrollView>
  );
}

/**
 * Student and teacher "Me": the student's own pages (My attendance,
 * Leave, My fees), My profile for both; extra menu items are listed
 * here on phones.
 */
export function MeScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const selfAbsence = useFeature('selfAbsence');
  const phone = useBreakpoint() === 'phone';
  if (state.status !== 'signedIn') return null;
  const { role, permissions } = state.user.profile;
  if (role === 'platform') return null;
  const items: NavItem[] = overflowItems(role, navItemsFor(role, permissions));
  return (
    <ScrollView contentContainerClassName="w-full max-w-content flex-grow self-center gap-6 p-4 tablet:p-6">
      <View className="w-full max-w-reading">
        <Card padded={false}>
          <ListItem
            title={t('profile.title')}
            subtitle={t('profile.menuHint')}
            icon={UserRound}
            onPress={() => router.push(`/${sectionFor(role)}/profile` as never)}
          />
        </Card>
      </View>
      {role === 'student' ? (
        <View className="w-full max-w-reading">
          <Card padded={false}>
            <ListItem
              title={t('myAttendance.title')}
              icon={ClipboardCheck}
              onPress={() => router.push('/student/me/attendance')}
            />
            {selfAbsence ? (
              <ListItem
                title={t('myLeave.title')}
                subtitle={t('myLeave.menuHint')}
                icon={CalendarOff}
                onPress={() => router.push('/student/me/leave')}
                className="border-t border-default"
              />
            ) : null}
            <ListItem
              title={t('myFees.title')}
              icon={IndianRupee}
              onPress={() => router.push('/student/me/fees')}
              className="border-t border-default"
            />
            <ListItem
              title={t('myExams.title')}
              icon={FileCheck2}
              onPress={() => router.push('/student/me/exams')}
              className="border-t border-default"
            />
            <ListItem
              title={t('myData.title')}
              subtitle={t('myData.menuHint')}
              icon={ShieldCheck}
              onPress={() => router.push('/student/me/data')}
              className="border-t border-default"
            />
          </Card>
        </View>
      ) : null}
      {phone ? <OverflowList items={items} /> : null}
    </ScrollView>
  );
}
