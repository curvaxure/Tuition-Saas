import { router } from 'expo-router';
import { Building2, Check, Globe, Lock, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Button,
  Heading,
  Icon,
  ListItem,
  PasswordField,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { centreCodeFromInput } from '@/features/auth/FindCentreForm';
import { homeFor } from '@/features/auth/roleHome';
import { useSession } from '@/features/auth/SessionProvider';
import { StandaloneScreen } from '@/features/shell/StandaloneScreen';
import { getClientConfig } from '@/lib/clientConfig';
import { toAppError } from '@/lib/errors';
import { lookupCentre } from '@/services/centreApi';
import { useCentre, type CentreSummary } from '@/stores/centre';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * Choose centre (SaaS M5, roles doc "Teachers at several centres"): a
 * teacher or office staff member who works at more than one centre keeps a
 * login for each on this device and moves between them here. Built in the
 * style of the canvas Settings cards, since the canvas has no screen for it.
 */
export function ChooseCentreScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const { state, otherAccounts, switchAccount } = useSession();
  const centre = useCentre((s) => s.centre);
  const [busyId, setBusyId] = useState<string | null>(null);
  if (state.status !== 'signedIn') return null;
  const me = state.user.profile;
  const others = otherAccounts.filter((a) => a.centre && a.role !== 'student');

  const open = (userId: string) => {
    setBusyId(userId);
    switchAccount(userId)
      .then((user) => {
        toast.show(t('policies.centres.nowAt', { name: useCentre.getState().centre?.name ?? '' }));
        router.replace(homeFor(user.profile.role));
      })
      .catch((error: unknown) => toast.show(t(toAppError(error).messageKey), 'error'))
      .finally(() => setBusyId(null));
  };

  return (
    <StandaloneScreen title={t('policies.centres.title')}>
      <View className="max-w-form gap-2 rounded-2xl border border-default bg-surface p-4">
        <Heading variant="heading">{t('policies.centres.yours')}</Heading>
        <Text tone="muted">{t('policies.centres.help')}</Text>
        <ListItem
          title={centre?.name ?? t('saas.brandName')}
          subtitle={t('policies.centres.signedInAs', { name: me.fullName })}
          icon={Building2}
          right={<Icon icon={Check} size={20} tone="accent" />}
          accessibilityLabel={t('policies.centres.current', { name: centre?.name ?? '' })}
        />
        {others.map((account) => (
          <ListItem
            key={account.userId}
            title={account.centre?.name ?? account.username}
            subtitle={t('policies.centres.signedInAs', { name: account.fullName })}
            icon={Building2}
            disabled={busyId !== null}
            onPress={() => open(account.userId)}
            accessibilityHint={t('policies.centres.switchHint')}
          />
        ))}
      </View>
      <AddCentreCard />
    </StandaloneScreen>
  );
}

function AddCentreCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const { colors } = useTheme();
  const { addCentreAccount } = useSession();
  const appDomain = getClientConfig().appDomain;
  const [code, setCode] = useState('');
  const [found, setFound] = useState<CentreSummary | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const find = async () => {
    const value = centreCodeFromInput(code, appDomain);
    setError(null);
    if (!/^[a-z0-9][a-z0-9-]{2,29}$/.test(value)) {
      setError(t('saas.findCentre.notFound'));
      return;
    }
    setBusy(true);
    try {
      const centre = await lookupCentre(value);
      if (centre) setFound(centre);
      else setError(t('saas.findCentre.notFound'));
    } catch (e) {
      setError(t(toAppError(e).messageKey));
    } finally {
      setBusy(false);
    }
  };

  const signIn = async () => {
    if (!found) return;
    if (!username.trim() || !password) {
      setError(t('policies.centres.fillBoth'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const user = await addCentreAccount(found, username.trim(), password);
      toast.show(t('policies.centres.nowAt', { name: found.name }));
      router.replace(homeFor(user.profile.role));
    } catch (e) {
      setError(t(toAppError(e).messageKey));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="max-w-form gap-3 rounded-2xl border border-default bg-surface p-4">
      <Heading variant="heading">{t('policies.centres.add')}</Heading>
      {found ? (
        <>
          <Text tone="muted">{t('policies.centres.signInAt', { name: found.name })}</Text>
          <TextField
            label={t('policies.centres.username')}
            left={<UserRound size={20} color={colors['--text-muted']} strokeWidth={2} />}
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <PasswordField
            label={t('policies.centres.password')}
            left={<Lock size={20} color={colors['--text-muted']} strokeWidth={2} />}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={() => void signIn()}
            error={error ?? undefined}
          />
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t('policies.centres.signIn')}
              loading={busy}
              onPress={() => void signIn()}
            />
            <Button
              label={t('policies.centres.otherCentre')}
              variant="ghost"
              disabled={busy}
              onPress={() => {
                setFound(null);
                setError(null);
              }}
            />
          </View>
        </>
      ) : (
        <>
          <Text tone="muted">{t('policies.centres.addHelp')}</Text>
          <TextField
            label={t('saas.findCentre.label')}
            left={<Globe size={20} color={colors['--text-muted']} strokeWidth={2} />}
            placeholder={t('saas.findCentre.placeholder', { domain: appDomain })}
            value={code}
            onChangeText={setCode}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onSubmitEditing={() => void find()}
            error={error ?? undefined}
          />
          <Button
            label={t('saas.findCentre.next')}
            loading={busy}
            onPress={() => void find()}
            className="self-start"
          />
        </>
      )}
    </View>
  );
}
