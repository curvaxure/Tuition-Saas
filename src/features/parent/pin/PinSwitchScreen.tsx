import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, LockKeyhole } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { toAppError } from '@/lib/errors';
import { firstName } from '@/lib/names';
import { isPin, MAX_PIN_TRIES } from '@/services/parentPin';

import { IconTile } from '../parts';
import { PinPad } from './PinPad';

/**
 * A child hands the phone to their parent (M3): the parent types their
 * 4-digit PIN to switch to their own login. Wrong tries are counted; the
 * fifth signs the parent out of this phone. "Forgot PIN?" signs the
 * parent out here, so they sign in again with their password.
 */
export function PinSwitchScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { to } = useLocalSearchParams<{ to?: string }>();
  const { state, otherAccounts, switchAccount, forgetAccount } = useSession();
  const [value, setValue] = useState('');
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const parent = otherAccounts.find((a) => a.userId === to && a.role === 'parent');

  if (state.status !== 'signedIn' || !parent) return <Redirect href="/" />;
  const name = firstName(parent.fullName);

  const onChange = (next: string) => {
    setErrorKey(null);
    setValue(next);
    if (!isPin(next)) return;
    setBusy(true);
    switchAccount(parent.userId, next)
      .then(() => {
        toast.show(t('accounts.nowViewing', { name }));
        router.replace('/');
      })
      .catch((error: unknown) => {
        const appError = toAppError(error);
        setValue('');
        if (appError.code === 'wrong_pin') {
          setErrorKey(appError.messageKey);
        } else {
          toast.show(t(appError.messageKey), 'error');
          router.replace('/');
        }
      })
      .finally(() => setBusy(false));
  };

  const forgot = () => {
    void (async () => {
      await forgetAccount(parent.userId);
      toast.show(t('parent.pin.signedOutHere', { name }));
      router.replace('/');
    })();
  };

  return (
    <ScrollView
      className="flex-1 bg-base"
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: insets.top + 14,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <View className="px-4">
        <Button
          label={t('parent.back')}
          icon={ArrowLeft}
          variant="ghost"
          align="start"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </View>
      <View className="mx-auto w-full max-w-form flex-1 items-center gap-3 px-6 pt-6">
        <IconTile icon={LockKeyhole} tone="y" />
        <Text accessibilityRole="header" className="text-center font-extrabold text-hero">
          {t('parent.pin.enterFor', { name })}
        </Text>
        <Text tone="muted" className="text-center">
          {t('parent.pin.switchHelp', { tries: MAX_PIN_TRIES })}
        </Text>
        {errorKey ? (
          <Text variant="small" tone="error" accessibilityLiveRegion="polite">
            {t(errorKey as never)}
          </Text>
        ) : null}
        <View className="w-full pt-6">
          <PinPad value={value} onChange={onChange} error={errorKey !== null} disabled={busy} />
        </View>
        <Button label={t('parent.pin.forgot')} variant="ghost" onPress={forgot} />
      </View>
    </ScrollView>
  );
}
