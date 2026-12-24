import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, MailCheck, Send, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { z } from 'zod';

import { Button, Icon, Text, TextField } from '@/components/ui';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import { isValidUsername } from '@/lib/username';
import * as authService from '@/services/authService';

import { AuthHeader, AuthResult, AuthScreenLayout, authBack } from './AuthScreenLayout';

const schema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'auth.usernameRequired')
    .refine(isValidUsername, 'auth.usernameInvalid'),
});
type Form = z.input<typeof schema>;

const backToSignIn = authBack;

/**
 * "Forgot password" (Unit 12, canvas Auth-Forgot): asks for a reset link by
 * email. The answer is the same whether or not the username exists or has
 * an email.
 */
export function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [errorKey, setErrorKey] = useState<AppErrorMessageKey | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Form, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { username: '' },
  });

  const onSubmit = handleSubmit(async ({ username }) => {
    setErrorKey(null);
    try {
      await authService.requestPasswordReset(username);
      setSent(true);
    } catch (error) {
      setErrorKey(toAppError(error).messageKey);
    }
  });

  if (sent) {
    return (
      <AuthScreenLayout onBack={backToSignIn}>
        <AuthResult icon={MailCheck} title={t('auth.linkSentTitle')} message={t('auth.linkSent')} />
        <Button label={t('auth.backToSignIn')} variant="outline" fullWidth onPress={backToSignIn} />
      </AuthScreenLayout>
    );
  }

  return (
    <AuthScreenLayout onBack={backToSignIn}>
      <AuthHeader icon={Lock} title={t('auth.forgotTitle')} intro={t('auth.forgotIntro')} />
      <Controller
        control={control}
        name="username"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label={t('auth.username')}
            left={<Icon icon={UserRound} tone="muted" />}
            placeholder={t('saas.signIn.usernamePlaceholder')}
            error={
              errors.username?.message
                ? t(errors.username.message as 'auth.usernameRequired')
                : undefined
            }
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="send"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      {errorKey ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t(errorKey)}
        </Text>
      ) : null}
      <Button
        label={t('auth.sendLink')}
        size="lg"
        icon={Send}
        fullWidth
        loading={isSubmitting}
        onPress={() => void onSubmit()}
      />
    </AuthScreenLayout>
  );
}
