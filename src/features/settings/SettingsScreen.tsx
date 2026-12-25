import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Heading, RadioGroup, Skeleton, Switch, useToast, type RadioOption } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { DeleteAccountCard } from '@/features/policies/DeleteAccountCard';
import { useNotificationSettings, useSetMuteAnnouncements } from '@/features/notifications/queries';
import { StandaloneScreen } from '@/features/shell/StandaloneScreen';
import { toAppError } from '@/lib/errors';
import { useThemePreference } from '@/stores/themePreference';
import type { ThemePreference } from '@/theme/ThemeProvider';

const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

export function SettingsScreen() {
  const { t } = useTranslation();
  const { preference, setPreference } = useThemePreference();
  const options: RadioOption<ThemePreference>[] = THEMES.map((value) => ({
    value,
    label: t(`settings.themes.${value}`),
  }));

  return (
    <StandaloneScreen title={t('settings.title')}>
      <View className="max-w-form gap-3 rounded-2xl border border-default bg-surface p-4">
        <Heading variant="heading">{t('settings.appearance')}</Heading>
        <RadioGroup
          label={t('settings.theme')}
          options={options}
          value={preference}
          onChange={setPreference}
        />
      </View>
      <NotificationChoices />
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
    <View className="max-w-form gap-3 rounded-2xl border border-default bg-surface p-4">
      <Heading variant="heading">{t('settings.notifications')}</Heading>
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
  );
}
