import { zodResolver } from '@hookform/resolvers/zod';
import clientLogo from '@client/logo.png';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View, type TextInput } from 'react-native';

import { Button, Heading, Image, PasswordField, Text, TextField, useToast } from '@/components/ui';
import { firstName } from '@/lib/names';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';

import { AuthScreenLayout } from './AuthScreenLayout';
import {
  signInSchema,
  type SignInInput,
  type SignInMessageKey,
  type SignInOutput,
} from './signInSchema';
import { useSession } from './SessionProvider';

// ui-context.md "All roles: Sign in": logo and name from the client config,
// username + password, no sign-up link. Wide screens: the same card centred.
// mode 'addChild' (Unit 06b) signs in a sibling while the current child
// stays signed in on this device.
export function SignInScreen({ mode = 'signIn' }: { mode?: 'signIn' | 'addChild' }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { state, signIn, addAccount } = useSession();
  const adding = mode === 'addChild';
  const currentName = state.status === 'signedIn' ? firstName(state.user.profile.fullName) : '';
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
      if (adding) {
        const user = await addAccount(username, password);
        toast.show(t('accounts.nowViewing', { name: firstName(user.profile.fullName) }));
        router.replace('/');
      } else {
        await signIn(username, password);
      }
    } catch (error) {
      setErrorKey(toAppError(error).messageKey);
    }
  });

  const fieldError = (key: SignInMessageKey | undefined) => (key ? t(key) : undefined);

  return (
    <AuthScreenLayout>
      <View className="items-center gap-3">
        <Image
          source={clientLogo}
          accessibilityIgnoresInvertColors
          contentFit="contain"
          className="h-14 w-14 rounded-md"
        />
        <Heading className="text-center">
          {adding ? t('accounts.addChild') : Constants.expoConfig?.name}
        </Heading>
        {adding ? (
          <Text tone="secondary" className="text-center">
            {t('accounts.addChildHelp', { name: currentName })}
          </Text>
        ) : null}
      </View>

      <View className="gap-4">
        <Controller
          control={control}
          name="username"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label={t('auth.username')}
              hint={
                errors.username
                  ? undefined
                  : t(adding ? 'accounts.childUsernameHint' : 'auth.usernameHint')
              }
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
      </View>

      {errorKey ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t(errorKey)}
        </Text>
      ) : null}

      <Button
        label={t('auth.signIn')}
        size="lg"
        fullWidth
        loading={isSubmitting}
        onPress={() => void onSubmit()}
      />
      {adding ? null : (
        <Button
          label={t('auth.forgotLink')}
          variant="ghost"
          fullWidth
          onPress={() => router.push('/forgot-password')}
        />
      )}
      {adding ? (
        <Button
          label={t('common.cancel')}
          variant="ghost"
          fullWidth
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      ) : null}
    </AuthScreenLayout>
  );
}
