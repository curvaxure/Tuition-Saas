import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { Lock, LogOut, ShieldCheck } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View, type TextInput } from 'react-native';

import { Button, Icon, PasswordField, Text, useToast } from '@/components/ui';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import * as authService from '@/services/authService';

import {
  changePasswordSchema,
  type ChangePasswordInput,
  type ChangePasswordMessageKey,
  type ChangePasswordOutput,
} from './changePasswordSchema';
import { AuthHeader, AuthScreenLayout } from './AuthScreenLayout';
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

  const lock = <Icon icon={Lock} tone="muted" />;

  // Canvas Auth-ChangePassword (Auth-Reset in reset mode): shield tile, title and intro, the new
  // password with its rules card, the repeat field, then Save and Sign out
  // pinned to the bottom.
  return (
    <AuthScreenLayout
      footer={
        <>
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
            size="sm"
            icon={LogOut}
            fullWidth
            disabled={isSubmitting}
            onPress={() => void signOut().catch(() => undefined)}
          />
        </>
      }
    >
      <AuthHeader
        icon={mode === 'reset' ? Lock : ShieldCheck}
        title={t(mode === 'reset' ? 'auth.resetTitle' : 'auth.changePasswordTitle')}
        intro={t(mode === 'reset' ? 'auth.resetIntro' : 'auth.changePasswordIntro')}
      />

      <Controller
        control={control}
        name="newPassword"
        render={({ field: { onChange, onBlur, value } }) => (
          <PasswordField
            label={t('auth.newPassword')}
            placeholder={t('auth.newPasswordPlaceholder')}
            left={lock}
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
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onChange, onBlur, value } }) => (
          <PasswordField
            ref={confirmRef}
            label={t('auth.confirmPassword')}
            placeholder={t('auth.confirmPasswordPlaceholder')}
            left={lock}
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

      {errorKey ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t(errorKey)}
        </Text>
      ) : null}
    </AuthScreenLayout>
  );
}
