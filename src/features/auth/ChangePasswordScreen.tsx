import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View, type TextInput } from 'react-native';

import { Button, Heading, PasswordField, Text, useToast } from '@/components/ui';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import * as authService from '@/services/authService';

import {
  changePasswordSchema,
  type ChangePasswordInput,
  type ChangePasswordMessageKey,
  type ChangePasswordOutput,
} from './changePasswordSchema';
import { AuthScreenLayout } from './AuthScreenLayout';
import { PasswordRules } from './PasswordRules';
import { useSession } from './SessionProvider';

// Forced on first login and after an Admin reset (must_change_password).
// The database clears the flag when the password changes; refresh() then
// moves the person on to consent or their home. In "reset" mode it is the
// end of "Forgot password" (Unit 12): after saving, go home.
export function ChangePasswordScreen({ mode = 'forced' }: { mode?: 'forced' | 'reset' }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { refresh, signOut } = useSession();
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [errorKey, setErrorKey] = useState<AppErrorMessageKey | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput, unknown, ChangePasswordOutput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  });
  const newPassword = useWatch({ control, name: 'newPassword' });

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    setErrorKey(null);
    try {
      await authService.changePassword(newPassword);
    } catch (error) {
      const appError = toAppError(error);
      if (appError.code === 'session_expired') {
        toast.show(t(appError.messageKey), 'error');
        await signOut().catch(() => undefined);
        return;
      }
      setErrorKey(appError.messageKey);
      return;
    }
    toast.show(t('auth.passwordChanged'));
    try {
      await refresh();
      if (mode === 'reset') router.replace('/');
    } catch (error) {
      setErrorKey(toAppError(error).messageKey);
    }
  });

  const fieldError = (key: string | undefined) =>
    key ? t(key as ChangePasswordMessageKey) : undefined;

  return (
    <AuthScreenLayout>
      <View className="gap-2">
        <Heading>{t('auth.changePasswordTitle')}</Heading>
        <Text tone="secondary">
          {t(mode === 'reset' ? 'auth.resetIntro' : 'auth.changePasswordIntro')}
        </Text>
      </View>

      <View className="gap-4">
        <View className="gap-2">
          <Controller
            control={control}
            name="newPassword"
            render={({ field: { onChange, onBlur, value } }) => (
              <PasswordField
                label={t('auth.newPassword')}
                error={fieldError(errors.newPassword?.message)}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => confirmRef.current?.focus()}
              />
            )}
          />
          <PasswordRules value={newPassword} />
        </View>
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, onBlur, value } }) => (
            <PasswordField
              ref={confirmRef}
              label={t('auth.confirmPassword')}
              error={fieldError(errors.confirmPassword?.message)}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="go"
              onSubmitEditing={() => void onSubmit()}
            />
          )}
        />
      </View>

      {errorKey ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t(errorKey)}
        </Text>
      ) : null}

      <View className="gap-2">
        <Button
          label={t('auth.savePassword')}
          size="lg"
          fullWidth
          loading={isSubmitting}
          onPress={() => void onSubmit()}
        />
        <Button
          label={t('scaffold.signOut')}
          variant="ghost"
          fullWidth
          disabled={isSubmitting}
          onPress={() => void signOut().catch(() => undefined)}
        />
      </View>
    </AuthScreenLayout>
  );
}
