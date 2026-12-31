import { router } from 'expo-router';
import {
  CalendarOff,
  ClipboardCheck,
  FileCheck2,
  IndianRupee,
  Megaphone,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { PersonAvatar } from '@/components/files/PersonAvatar';
import { Card, ListItem } from '@/components/ui';
import { sectionFor } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';
import { useMyDetails } from '@/features/profile/queries';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useSelfAbsence } from '@/features/policies/useSelfAbsence';

import { navItemsFor, overflowItems, type NavItem } from './navConfig';
import { OverflowList, OverflowTiles } from './OverflowList';
import { useNavKeep } from './useNavKeep';

const openSettings = () => router.push('/settings');

/**
 * Staff phones (canvas A-More): every menu item that is not a bottom tab as
 * a two-column grid of tiles, then My profile and Settings.
 */
export function MoreScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const centreRole = state.status === 'signedIn' ? state.user.profile.role : null;
  const keep = useNavKeep(centreRole === 'platform' ? null : centreRole);
  const photo = useMyDetails(state.status === 'signedIn').data?.avatarFileId ?? null;
  if (state.status !== 'signedIn') return null;
  const { role, levels, fullName } = state.user.profile;
  if (role === 'platform') return null;
  return (
    <ScrollView contentContainerClassName="w-full max-w-content self-center gap-3 px-4 pb-7 pt-2">
      <OverflowTiles items={overflowItems(role, navItemsFor(role, levels, keep))} />
      <Card padded={false}>
        <ListItem
          title={t('profile.title')}
          subtitle={`${fullName} · ${t(`profile.roles.${role}`)}`}
          left={<PersonAvatar name={fullName} fileId={photo} size="sm" />}
          onPress={() => router.push(`/${sectionFor(role)}/profile` as never)}
        />
        <ListItem
          title={t('shell.settings')}
          icon={Settings}
          iconTone="n"
          divider
          onPress={openSettings}
        />
      </Card>
    </ScrollView>
  );
}

/**
 * Student and teacher "Me" (canvas S-Me, T-Me): the student's own pages
 * (My attendance, Exams, Leave, My fees, Updates), then My profile, My
 * data and Settings; a teacher's extra menu items are listed on phones.
 */
export function MeScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const selfAbsence = useSelfAbsence() === true;
  const phone = useBreakpoint() === 'phone';
  if (state.status !== 'signedIn') return null;
  const { role, levels } = state.user.profile;
  if (role === 'platform') return null;
  // Students reach Updates from their own card below, not the overflow list.
  const items: NavItem[] = overflowItems(role, navItemsFor(role, levels)).filter(
    (entry) => !(role === 'student' && entry.label === 'updates'),
  );
  return (
    <ScrollView contentContainerClassName="w-full max-w-content flex-grow self-center gap-3 px-4 pb-7 pt-2 tablet:px-8">
      {role === 'student' ? (
        <View className="w-full max-w-reading">
          <Card padded={false}>
            <ListItem
              title={t('myAttendance.title')}
              icon={ClipboardCheck}
              iconTone="g"
              onPress={() => router.push('/student/me/attendance')}
            />
            <ListItem
              title={t('myExams.title')}
              icon={FileCheck2}
              iconTone="p"
              divider
              onPress={() => router.push('/student/me/exams')}
            />
            {selfAbsence ? (
              <ListItem
                title={t('myLeave.title')}
                subtitle={t('myLeave.menuHint')}
                icon={CalendarOff}
                iconTone="b"
                divider
                onPress={() => router.push('/student/me/leave')}
              />
            ) : null}
            <ListItem
              title={t('myFees.title')}
              icon={IndianRupee}
              iconTone="y"
              divider
              onPress={() => router.push('/student/me/fees')}
            />
            <ListItem
              title={t('nav.updates')}
              icon={Megaphone}
              iconTone="y"
              divider
              onPress={() => router.push('/student/announcements' as never)}
            />
          </Card>
        </View>
      ) : null}
      {phone && items.length > 0 ? (
        <View className="w-full max-w-reading">
          <OverflowList items={items} />
        </View>
      ) : null}
      <View className="w-full max-w-reading">
        <Card padded={false}>
          <ListItem
            title={t('profile.title')}
            subtitle={t('profile.menuHint')}
            icon={UserRound}
            iconTone="n"
            onPress={() => router.push(`/${sectionFor(role)}/profile` as never)}
          />
          {role === 'student' ? (
            <ListItem
              title={t('myData.title')}
              subtitle={t('myData.menuHint')}
              icon={ShieldCheck}
              iconTone="n"
              divider
              onPress={() => router.push('/student/me/data')}
            />
          ) : null}
          <ListItem
            title={t('shell.settings')}
            icon={Settings}
            iconTone="n"
            divider
            onPress={openSettings}
          />
        </Card>
      </View>
    </ScrollView>
  );
}
