import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { CircleAlert, Lock, UserRound, Users } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View, type TextInput } from 'react-native';

import { Button, Card, Icon, PasswordField, Text, TextField, useToast } from '@/components/ui';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import { firstName } from '@/lib/names';
import { MAX_CHILDREN } from '@/services/authService';

import { AuthScreenLayout } from './AuthScreenLayout';
import {
  signInSchema,
  type SignInInput,
  type SignInMessageKey,
  type SignInOutput,
} from './signInSchema';
import { useSession } from './SessionProvider';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * "Add another child" (Unit 06b, canvas Auth-AddChild): signs in a sibling
 * while the current child stays signed in on this device. Top bar with
 * back, a yellow-tint note, the child's username and password, Add child.
 */
export function AddChildScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const { addAccount } = useSession();
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [errorKey, setErrorKey] = useState<AppErrorMessageKey | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInInput, unknown, SignInOutput>({
    resolver: zodResolver(signInSchema),
    defaultValues: { username: '', password: '' },
  });

  const onSubmit = handleSubmit(async ({ username, password }) => {
    setErrorKey(null);
    try {
      const user = await addAccount(username, password);
      toast.show(t('accounts.nowViewing', { name: firstName(user.profile.fullName) }));
      router.replace('/');
    } catch (error) {
      setErrorKey(toAppError(error).messageKey);
    }
  });

  const fieldError = (key: SignInMessageKey | undefined) => (key ? t(key) : undefined);

  return (
    <AuthScreenLayout onBack={goBack} title={t('accounts.addChild')}>
      <Card tone="accentSoft" className="flex-row items-center gap-3">
        <Icon icon={Users} tone="primary" />
        <Text tone="secondary" className="flex-1 text-label">
          {t('accounts.addChildNote')}
        </Text>
      </Card>
      <Controller
        control={control}
        name="username"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label={t('accounts.childUsername')}
            hint={t('accounts.childUsernameHint')}
            left={<Icon icon={UserRound} tone="muted" />}
            error={fieldError(errors.username?.message as SignInMessageKey | undefined)}
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, onBlur, value } }) => (
          <PasswordField
            ref={passwordRef}
            label={t('auth.password')}
            left={<Icon icon={Lock} tone="muted" />}
            error={fieldError(errors.password?.message as SignInMessageKey | undefined)}
            value={value}
            onChangeText={onChange}
            onBlur={onBlur}
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
          />
        )}
      />
      {errorKey ? (
        // Canvas: a red status line under the fields.
        <View
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="flex-row items-center gap-1.5"
        >
          <Icon icon={CircleAlert} size={16} tone="error" />
          <Text variant="label" tone="error" className="flex-1">
            {t(errorKey)}
          </Text>
        </View>
      ) : null}
      <Button
        label={t('accounts.addChildButton')}
        size="lg"
        fullWidth
        loading={isSubmitting}
        onPress={() => void onSubmit()}
      />
      <Text variant="small" tone="muted" className="text-center">
        {t('accounts.addChildLimit', { count: MAX_CHILDREN })}
      </Text>
    </AuthScreenLayout>
  );
}
