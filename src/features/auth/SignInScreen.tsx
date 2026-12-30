import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { ArrowRight, Building2, Lock, UserRound } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
  type TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, PasswordField, Text, TextField, useToast } from '@/components/ui';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import { firstName } from '@/lib/names';
import { useCentre } from '@/stores/centre';
import { inkOn } from '@/theme/contrast';
import { useTheme } from '@/theme/ThemeProvider';

import { BrandHero } from './BrandHero';
import { FindCentreForm } from './FindCentreForm';
import {
  signInSchema,
  type SignInInput,
  type SignInMessageKey,
  type SignInOutput,
} from './signInSchema';
import { useSession } from './SessionProvider';

// Canvas: Auth-SignIn (phone) and W-SignIn (web, two columns). One shared app
// serves every centre, so the centre is picked first (FindCentreForm) and
// its name heads the page. A Centre head who signed up types their email.
// mode 'addChild' (Unit 06b) signs in a sibling while the current child
// stays signed in on this device.
// mode 'addParent' (M3) signs in the child's parent on the child's phone.
export function SignInScreen({ mode = 'signIn' }: { mode?: 'signIn' | 'addChild' | 'addParent' }) {
  const { t } = useTranslation();
  const centre = useCentre((s) => s.centre);
  const clearCentre = useCentre((s) => s.clearCentre);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const wide = width >= 1200;
  const adding = mode !== 'signIn';
  const [findOpen, setFindOpen] = useState(false);
  // A Centre head or platform staff may sign in with their email, no centre needed.
  const [emailMode, setEmailMode] = useState(false);
  const needCentre = (!centre && !emailMode) || findOpen;
  const name = centre?.name ?? t('saas.brandName');
  // The brand panel keeps its colour in both themes, so its text follows the
  // panel, not the theme (white on the yellow in dark mode, e2e RW-1).
  const panel = centre?.brandPrimary ?? colors['--accent-primary'];
  const panelInk = inkOn(panel);

  const content = needCentre ? (
    <FindCentreForm
      onDone={() => {
        setFindOpen(false);
        setEmailMode(false);
      }}
      onEmail={() => {
        setFindOpen(false);
        setEmailMode(true);
      }}
    />
  ) : (
    <SignInForm
      adding={adding}
      expect={mode === 'addParent' ? 'parent' : 'student'}
      emailMode={emailMode && !centre}
      onChangeCentre={() => setFindOpen(true)}
    />
  );

  if (wide) {
    return (
      <View className="flex-1 flex-row bg-base">
        <View
          className="relative flex-1 justify-end overflow-hidden p-14"
          style={{ backgroundColor: panel }}
        >
          <View
            style={{
              position: 'absolute',
              width: 520,
              height: 520,
              right: -140,
              top: -120,
              backgroundColor: '#FFE55C',
              opacity: centre?.brandPrimary ? 0.25 : 1,
              borderRadius: 260,
            }}
          />
          <View className="mb-5.5 h-18 w-18 items-center justify-center rounded-brand bg-on-accent">
            <Building2 size={36} color={colors['--accent-primary']} strokeWidth={1.8} />
          </View>
          <Text
            className="font-extrabold text-site-panel tracking-brand"
            style={{ color: panelInk }}
          >
            {name}
          </Text>
          <Text className="mt-2 text-site-panel-lead opacity-80" style={{ color: panelInk }}>
            {t('saas.signIn.tagline')}
          </Text>
        </View>
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center gap-4.5 px-30 py-10"
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-base">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <BrandHero name={name} accent={centre?.brandPrimary} />
        <View className="mx-auto w-full max-w-form flex-1 gap-4 px-6 pt-1">
          {content}
          {!needCentre && !adding ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                clearCentre();
                setFindOpen(true);
              }}
              className="self-center py-2"
            >
              <Text variant="small" tone="muted">
                {t('saas.signIn.notYourCentre', { name })}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function SignInForm({
  adding,
  expect,
  emailMode,
  onChangeCentre,
}: {
  adding: boolean;
  expect: 'student' | 'parent';
  emailMode: boolean;
  onChangeCentre: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { colors } = useTheme();
  const { state, signIn, addAccount } = useSession();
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
        const user = await addAccount(username, password, expect);
        toast.show(t('accounts.nowViewing', { name: firstName(user.profile.fullName) }));
        // A parent just added on a child's phone sets the switch PIN first (M3).
        router.replace(expect === 'parent' ? '/parent/me/pin?first=1' : '/');
      } else {
        await signIn(username, password);
      }
    } catch (error) {
      const appError = toAppError(error);
      if (appError.code === 'centre_required') onChangeCentre();
      setErrorKey(appError.messageKey);
    }
  });

  const fieldError = (key: SignInMessageKey | undefined) => (key ? t(key) : undefined);
  const iconColor = colors['--text-muted'];

  return (
    <>
      <View>
        <Text className="font-extrabold text-hero tracking-display">
          {adding
            ? expect === 'parent'
              ? t('parent.addParent.title')
              : t('accounts.addChild')
            : t('saas.signIn.welcome')}
        </Text>
        <Text tone="muted" className="mt-1 text-body">
          {adding
            ? expect === 'parent'
              ? t('parent.addParent.help', { name: currentName })
              : t('accounts.addChildHelp', { name: currentName })
            : emailMode
              ? t('saas.signIn.emailHelp')
              : t('saas.signIn.help')}
        </Text>
      </View>

      <Controller
        control={control}
        name="username"
        render={({ field: { onChange, onBlur, value } }) => (
          <TextField
            label={emailMode ? t('saas.signIn.email') : t('auth.username')}
            left={<UserRound size={20} color={iconColor} strokeWidth={2} />}
            placeholder={
              emailMode ? t('saas.signIn.emailPlaceholder') : t('saas.signIn.usernamePlaceholder')
            }
            keyboardType={emailMode ? 'email-address' : 'default'}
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
            left={<Lock size={20} color={iconColor} strokeWidth={2} />}
            placeholder={t('saas.signIn.passwordPlaceholder')}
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
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t(errorKey)}
        </Text>
      ) : null}

      <View className="mt-1 gap-3">
        <Button
          label={t('auth.signIn')}
          size="lg"
          fullWidth
          iconRight={ArrowRight}
          loading={isSubmitting}
          onPress={() => void onSubmit()}
        />
        {adding ? (
          <Button
            label={t('common.cancel')}
            variant="ghost"
            fullWidth
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          />
        ) : (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/forgot-password')}
            className="self-center py-1"
          >
            <Text tone="accent" className="font-semibold text-label">
              {t('auth.forgotLink')}
            </Text>
          </Pressable>
        )}
      </View>
      {adding ? null : (
        <Text variant="small" tone="muted" className="mt-auto text-center">
          {t('saas.signIn.noAccount')}
        </Text>
      )}
    </>
  );
}
