import { router } from 'expo-router';
import { LinkIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Heading, Icon, Text } from '@/components/ui';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import * as authService from '@/services/authService';

import { AuthScreenLayout } from './AuthScreenLayout';
import { ChangePasswordScreen } from './ChangePasswordScreen';

type Step =
  | { step: 'checking' }
  | { step: 'ready' }
  | { step: 'invalid'; messageKey: AppErrorMessageKey | 'auth.linkInvalid' };

/**
 * Where the reset email's link lands (Unit 12): the one-time token signs
 * the person in, then they choose a new password.
 */
export function ResetPasswordScreen({ tokenHash }: { tokenHash: string | undefined }) {
  const { t } = useTranslation();
  const [state, setState] = useState<Step>(
    tokenHash ? { step: 'checking' } : { step: 'invalid', messageKey: 'auth.linkInvalid' },
  );

  useEffect(() => {
    if (!tokenHash) return;
    let live = true;
    authService
      .openResetLink(tokenHash)
      .then(() => live && setState({ step: 'ready' }))
      .catch((error: unknown) => {
        if (!live) return;
        const appError = toAppError(error);
        setState({
          step: 'invalid',
          messageKey:
            appError.code === 'session_expired' ? 'auth.linkInvalid' : appError.messageKey,
        });
      });
    return () => {
      live = false;
    };
  }, [tokenHash]);

  if (state.step === 'ready') return <ChangePasswordScreen mode="reset" />;

  return (
    <AuthScreenLayout>
      {state.step === 'checking' ? (
        <View className="items-center gap-3" accessibilityLiveRegion="polite">
          <ActivityIndicator />
          <Text tone="secondary">{t('auth.checkingLink')}</Text>
        </View>
      ) : (
        <>
          <View className="gap-3" accessibilityLiveRegion="polite">
            <Icon icon={LinkIcon} size={24} tone="muted" />
            <Heading>{t('auth.forgotTitle')}</Heading>
            <Text tone="secondary" accessibilityRole="alert">
              {t(state.messageKey)}
            </Text>
          </View>
          <View className="gap-2">
            <Button
              label={t('auth.newLink')}
              size="lg"
              fullWidth
              onPress={() => router.replace('/forgot-password')}
            />
            <Button
              label={t('auth.backToSignIn')}
              variant="ghost"
              fullWidth
              onPress={() => router.replace('/sign-in')}
            />
          </View>
        </>
      )}
    </AuthScreenLayout>
  );
}
