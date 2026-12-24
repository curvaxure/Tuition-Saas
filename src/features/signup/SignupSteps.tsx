// The steps of sign up (canvas Signup / W-Signup, sc-if s1-s4).
import { Link } from 'expo-router';
import { ArrowLeft, Check, TriangleAlert } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { Button, ChipGroup, Icon, Text, TextField } from '@/components/ui';
import { getClientConfig } from '@/lib/clientConfig';
import { useTheme } from '@/theme/ThemeProvider';

import type { CentreKind, CentreSize } from '@/services/siteApi';

const KINDS: CentreKind[] = ['solo', 'institute'];
const SIZES: CentreSize[] = ['up_to_50', 'up_to_300', 'up_to_1000', 'more'];

function StepHead({ n, title, lead }: { n?: number; title: string; lead?: string }) {
  const { t } = useTranslation();
  return (
    <View className="gap-3">
      {n ? (
        <Text variant="caption" tone="muted">
          {t('signup.step', { n })}
        </Text>
      ) : null}
      <Text accessibilityRole="header" className="font-bold text-display tracking-display">
        {title}
      </Text>
      {lead ? (
        <Text tone="muted" className="text-[15px] leading-[22px]">
          {lead}
        </Text>
      ) : null}
    </View>
  );
}

/** Canvas .st.bad: a red line under a field. */
export function FieldProblem({ children }: { children: string }) {
  return (
    <View accessibilityRole="alert" className="flex-row items-center gap-1.5">
      <Icon icon={TriangleAlert} size={16} tone="error" />
      <Text tone="error" className="font-semibold text-[14px] leading-[18px]">
        {children}
      </Text>
    </View>
  );
}

export function EmailStep({
  email,
  onEmail,
  showProblem,
  error,
  busy,
  onSend,
}: {
  email: string;
  onEmail: (v: string) => void;
  showProblem: boolean;
  error: string | null;
  busy: boolean;
  onSend: () => void;
}) {
  const { t } = useTranslation();
  return (
    <View className="gap-4">
      <StepHead n={1} title={t('signup.emailTitle')} lead={t('signup.emailLead')} />
      <View className="gap-1.5">
        <TextField
          label={t('signup.email')}
          placeholder={t('signup.emailPlaceholder')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          value={email}
          onChangeText={onEmail}
          returnKeyType="go"
          onSubmitEditing={onSend}
        />
        {showProblem ? <FieldProblem>{t('signup.emailInvalid')}</FieldProblem> : null}
        <Text variant="small" tone="muted">
          {t('signup.emailHint')}
        </Text>
      </View>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button label={t('signup.sendCode')} size="lg" fullWidth loading={busy} onPress={onSend} />
      <Text variant="small" tone="muted" className="text-center">
        {t('signup.haveAccount')}{' '}
        <Link href="/sign-in" className="font-semibold text-accent">
          {t('signup.signIn')}
        </Link>
      </Text>
      <Text variant="small" tone="muted" className="text-center">
        {t('signup.agree')}{' '}
        <Link href="/terms" className="text-accent">
          {t('signup.terms')}
        </Link>{' '}
        {t('signup.and')}{' '}
        <Link href="/privacy" className="text-accent">
          {t('signup.privacy')}
        </Link>
        .
      </Text>
    </View>
  );
}

const RESEND_SECONDS = 24;

export function CodeStep({
  email,
  code,
  onCode,
  showProblem,
  error,
  busy,
  onVerify,
  onBack,
  onResend,
}: {
  email: string;
  code: string;
  onCode: (v: string) => void;
  showProblem: boolean;
  error: string | null;
  busy: boolean;
  onVerify: () => void;
  onBack: () => void;
  onResend: () => Promise<void>;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [left, setLeft] = useState(RESEND_SECONDS);
  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((v) => v - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  return (
    <View className="gap-4">
      <StepHead n={2} title={t('signup.codeTitle')} lead={t('signup.codeLead', { email })} />
      <View className="gap-1.5">
        <Text tone="secondary" className="font-semibold text-[14px] leading-[18px]">
          {t('signup.code')}
        </Text>
        <TextInput
          accessibilityLabel={t('signup.code')}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={6}
          placeholder="000000"
          placeholderTextColor={colors['--text-muted']}
          value={code}
          onChangeText={(v) => onCode(v.replace(/\D/g, ''))}
          onSubmitEditing={onVerify}
          style={{ borderWidth: 1.5, letterSpacing: 10, fontSize: 24 }}
          className="min-h-13 rounded-xl border-strong bg-surface px-3.5 text-center font-mono text-primary web:outline-none"
        />
        {showProblem ? <FieldProblem>{t('signup.codeInvalid')}</FieldProblem> : null}
      </View>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button label={t('signup.verify')} size="lg" fullWidth loading={busy} onPress={onVerify} />
      <View className="flex-row items-center justify-between gap-2">
        <Button
          label={t('signup.changeEmail')}
          icon={ArrowLeft}
          size="sm"
          variant="ghost"
          onPress={onBack}
        />
        {left > 0 ? (
          <Text variant="small" tone="muted">
            {t('signup.resendIn', { seconds: String(left).padStart(2, '0') })}
          </Text>
        ) : (
          <Button
            label={t('signup.resend')}
            size="sm"
            variant="ghost"
            onPress={() => void onResend().then(() => setLeft(RESEND_SECONDS))}
          />
        )}
      </View>
    </View>
  );
}

export interface CentreDetails {
  ownerName: string;
  centreName: string;
  kind: CentreKind;
  size: CentreSize;
  city: string;
}

export function CentreStep({
  value,
  onChange,
  problems,
  error,
  busy,
  onCreate,
}: {
  value: CentreDetails;
  onChange: (v: CentreDetails) => void;
  problems: { ownerName?: string; centreName?: string };
  error: string | null;
  busy: boolean;
  onCreate: () => void;
}) {
  const { t } = useTranslation();
  const set = <K extends keyof CentreDetails>(key: K, v: CentreDetails[K]) =>
    onChange({ ...value, [key]: v });
  return (
    <View className="gap-4">
      <StepHead n={3} title={t('signup.centreTitle')} />
      <TextField
        label={t('signup.yourName')}
        placeholder={t('signup.yourNamePlaceholder')}
        autoComplete="name"
        value={value.ownerName}
        onChangeText={(v) => set('ownerName', v)}
        error={problems.ownerName}
      />
      <TextField
        label={t('signup.centreName')}
        placeholder={t('signup.centreNamePlaceholder')}
        autoComplete="organization"
        value={value.centreName}
        onChangeText={(v) => set('centreName', v)}
        error={problems.centreName}
      />
      <ChipGroup
        label={t('signup.kind')}
        options={KINDS.map((k) => ({ value: k, label: t(`site.kinds.${k}`) }))}
        value={value.kind}
        onChange={(v) => set('kind', v)}
      />
      <ChipGroup
        label={t('signup.size')}
        options={SIZES.map((k) => ({ value: k, label: t(`site.sizes.${k}`) }))}
        value={value.size}
        onChange={(v) => set('size', v)}
        hint={t('signup.sizeHint')}
      />
      <TextField
        label={t('signup.city')}
        placeholder={t('signup.city')}
        autoComplete="postal-address-locality"
        value={value.city}
        onChangeText={(v) => set('city', v)}
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button label={t('signup.create')} size="lg" fullWidth loading={busy} onPress={onCreate} />
    </View>
  );
}

export function DoneStep({
  code,
  trialEnds,
  busy,
  onSetUp,
  onSkip,
}: {
  code: string;
  trialEnds: string;
  busy: boolean;
  onSetUp: () => void;
  onSkip: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const address = `${code}.${getClientConfig().appDomain}`;
  return (
    <View className="items-center gap-4 pt-6" accessibilityLiveRegion="polite">
      <View className="h-[72px] w-[72px] items-center justify-center rounded-sheet bg-success-soft">
        <Check size={32} strokeWidth={2} color={colors['--state-success']} />
      </View>
      <Text
        accessibilityRole="header"
        className="text-center font-bold text-display tracking-display"
      >
        {t('signup.doneTitle')}
      </Text>
      <Text tone="muted" className="text-center text-[15px] leading-[22px]">
        {t('signup.doneLead')}
      </Text>
      <View className="w-full gap-1.5 rounded-card bg-accent-soft p-4">
        <View className="flex-row justify-between gap-2">
          <Text className="font-bold">{t('signup.trialEnds')}</Text>
          <Text>{trialEnds}</Text>
        </View>
        <View className="flex-row justify-between gap-2">
          <Text className="font-bold">{t('signup.webAddress')}</Text>
          <Text mono className="shrink text-right">
            {address}
          </Text>
        </View>
      </View>
      <Button label={t('signup.setUp')} size="lg" fullWidth onPress={onSetUp} />
      <Button label={t('signup.skip')} variant="ghost" fullWidth loading={busy} onPress={onSkip} />
    </View>
  );
}
