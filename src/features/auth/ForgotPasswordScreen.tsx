import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { z } from 'zod';

import { Button, Heading, Icon, Text, TextField } from '@/components/ui';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import { isValidUsername } from '@/lib/username';
import * as authService from '@/services/authService';

import { AuthScreenLayout } from './AuthScreenLayout';

const schema = z.object({
  username: z
    .string()
    .trim()
    .min(1, 'auth.usernameRequired')
    .refine(isValidUsername, 'auth.usernameInvalid'),
});
type Form = z.input<typeof schema>;

function backToSignIn() {
  if (router.canGoBack()) router.back();
  else router.replace('/sign-in');
}

/**
 * "Forgot password" (Unit 12): asks for a reset link by email. The answer
 * is the same whether or not the username exists or has an email.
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
      <AuthScreenLayout>
        <View className="gap-3" accessibilityLiveRegion="polite">
          <Icon icon={MailCheck} size={24} tone="accent" />
          <Heading>{t('auth.linkSentTitle')}</Heading>
          <Text tone="secondary">{t('auth.linkSent')}</Text>
        </View>
        <Button label={t('auth.backToSignIn')} size="lg" fullWidth onPress={backToSignIn} />
      </AuthScreenLayout>
    );
  }

  return (
    <AuthScreenLayout>
      <View className="gap-2">
        <Heading>{t('auth.forgotTitle')}</Heading>
        <Text tone="secondary">{t('auth.forgotIntro')}</Text>
      </View>
      <Controller
        control={control}
        name="username"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label={t('auth.username')}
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
      <View className="gap-2">
        <Button
          label={t('auth.sendLink')}
          size="lg"
          fullWidth
          loading={isSubmitting}
          onPress={() => void onSubmit()}
        />
        <Button
          label={t('auth.backToSignIn')}
          variant="ghost"
          fullWidth
          disabled={isSubmitting}
          onPress={backToSignIn}
        />
      </View>
    </AuthScreenLayout>
  );
}
