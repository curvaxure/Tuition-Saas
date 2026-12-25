import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Globe, LifeBuoy, LogOut } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { PersonAvatar } from '@/components/files/PersonAvatar';
import {
  Button,
  Card,
  Heading,
  ListItem,
  Segmented,
  Skeleton,
  Switch,
  Text,
  useToast,
} from '@/components/ui';
import { sectionFor } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';
import { DeleteAccountCard } from '@/features/policies/DeleteAccountCard';
import { useNotificationSettings, useSetMuteAnnouncements } from '@/features/notifications/queries';
import { useMyDetails } from '@/features/profile/queries';
import { StandaloneScreen } from '@/features/shell/StandaloneScreen';
import { toAppError } from '@/lib/errors';
import { useCentre } from '@/stores/centre';
import { useThemePreference } from '@/stores/themePreference';
import type { ThemePreference } from '@/theme/ThemeProvider';

const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

/**
 * Canvas X-Settings / W-Settings: who you are (with View profile), Look
 * (theme as a segmented control), Notifications (switch rows), Help
 * (Report a problem, Language), Sign out, and the app version.
 */
export function SettingsScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const { state, signOut } = useSession();
  const { preference, setPreference } = useThemePreference();
  const centreName = useCentre((s) => s.centre?.name) ?? t('saas.brandName');
  const photo = useMyDetails(state.status === 'signedIn').data?.avatarFileId ?? null;
  const profile = state.status === 'signedIn' ? state.user.profile : null;
  const options = THEMES.map((value) => ({ value, label: t(`settings.themes.${value}`) }));

  return (
    <StandaloneScreen title={t('settings.title')}>
      <View className="w-full max-w-reading gap-3 self-center">
        {profile ? (
          <Card className="flex-row items-center gap-3.5">
            <PersonAvatar name={profile.fullName} fileId={photo} size="lg" />
            <View className="min-w-0 flex-1 items-start">
              <Heading variant="heading" numberOfLines={1}>
                {profile.fullName}
              </Heading>
              <Text variant="small" tone="muted">
                {t(`profile.roles.${profile.role}`)}
              </Text>
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push(`/${sectionFor(profile.role)}/profile` as never)}
                className="py-1"
              >
                <Text variant="label" tone="accent">
                  {t('settings.viewProfile')}
                </Text>
              </Pressable>
            </View>
          </Card>
        ) : null}

        <Text variant="eyebrow" tone="muted" className="mx-0.5 mt-2.5">
          {t('settings.look')}
        </Text>
        <Segmented
          label={t('settings.theme')}
          options={options}
          value={preference}
          onChange={setPreference}
        />

        <Text variant="eyebrow" tone="muted" className="mx-0.5 mt-2.5">
          {t('settings.notifications')}
        </Text>
        <NotificationChoices />

        <Text variant="eyebrow" tone="muted" className="mx-0.5 mt-2.5">
          {t('settings.help')}
        </Text>
        <Card padded={false}>
          <ListItem
            title={t('shell.reportProblem')}
            subtitle={t('settings.reportHint')}
            icon={LifeBuoy}
            iconTone="b"
            onPress={() => router.push('/report-problem')}
          />
          <ListItem
            title={t('settings.language')}
            subtitle={t('settings.languageEnglish')}
            icon={Globe}
            iconTone="p"
            divider
          />
        </Card>

        <Button
          label={t('scaffold.signOut')}
          icon={LogOut}
          variant="danger"
          fullWidth
          onPress={() => {
            signOut().catch((error: unknown) =>
              toast.show(t(toAppError(error).messageKey), 'error'),
            );
          }}
        />
        <Text variant="caption" tone="muted" className="text-center">
          {t('settings.version', {
            name: centreName,
            version: Constants.expoConfig?.version ?? '',
          })}
        </Text>
      </View>
      <DeleteAccountCard />
    </StandaloneScreen>
  );
}

/** Announcements can be muted (no push or email); the inbox still lists them. */
function NotificationChoices() {
  const { t } = useTranslation();
  const toast = useToast();
  const { state } = useSession();
  const settings = useNotificationSettings();
  const save = useSetMuteAnnouncements(state.status === 'signedIn' ? state.user.userId : '');
  const muted = save.isPending ? save.variables : settings.data?.muteAnnouncements;

  return (
    <Card padded={false}>
      <View className="px-4 py-2">
        {muted === undefined ? (
          <Skeleton className="h-12 w-full" />
        ) : (
          <Switch
            label={t('settings.announcements')}
            description={t('settings.announcementsHint')}
            value={!muted}
            disabled={save.isPending}
            onValueChange={(on) =>
              save.mutate(!on, {
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              })
            }
          />
        )}
      </View>
    </Card>
  );
}
