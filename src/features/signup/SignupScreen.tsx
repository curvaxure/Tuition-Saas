// Canvas Signup (phone) and W-Signup (desktop: dark panel left, form right).
// Email where the canvas shows a mobile number (S03: no SMS provider yet).
import { router } from 'expo-router';
import { ArrowLeft, Check, GraduationCap } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cleanText } from '@/lib/text';
import { IconButton, Icon, ProgressBar, Text, useToast } from '@/components/ui';
import { addDays, formatDayShort, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { createCentre } from '@/services/centreApi';
import {
  sendSignupCode,
  skipOnboarding,
  startSignup,
  suggestCentreCode,
  verifySignupCode,
} from '@/services/signupApi';
import { useTheme } from '@/theme/ThemeProvider';

import { useSession } from '../auth/SessionProvider';

import { CentreStep, CodeStep, DoneStep, EmailStep, type CentreDetails } from './SignupSteps';

type Step = 1 | 2 | 3 | 4;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** "Fri, 2 Jan 2027": the last day of the 14-day trial that starts today. */
export function trialEndLabel(today: string = todayIst()): string {
  const end = addDays(today, 14);
  return `${formatDayShort(end)} ${end.slice(0, 4)}`;
}

function Panel() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const ticks = ['panelTick1', 'panelTick2', 'panelTick3', 'panelTick4'] as const;
  return (
    <View className="w-signup-panel shrink-0 gap-6 bg-ink p-12">
      <View className="flex-row items-center gap-2.5">
        <View className="h-10 w-10 items-center justify-center rounded-lg bg-accent" aria-hidden>
          <GraduationCap size={20} color={colors['--text-on-accent']} strokeWidth={2} />
        </View>
        <Text tone="onInk" className="font-extrabold text-site-title">
          {t('site.brandName')}
        </Text>
      </View>
      <Text tone="onInk" className="mt-10 font-bold text-site-panel tracking-panel">
        {t('signup.panelTitle')}
      </Text>
      <Text tone="onInkMuted" className="text-site-panel-lead">
        {t('signup.panelLead')}
      </Text>
      <View className="gap-3">
        {ticks.map((key) => (
          <View key={key} className="flex-row items-center gap-2.5">
            <Icon icon={Check} size={16} tone="onInk" />
            <Text tone="onInk">{t(`signup.${key}`)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export function SignupScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const desktop = useBreakpoint() === 'desktop';
  const { refresh } = useSession();
  const [step, setStep] = useState<Step>(1);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [centre, setCentre] = useState<CentreDetails>({
    ownerName: '',
    centreName: '',
    kind: 'institute',
    size: 'up_to_300',
    city: '',
  });
  const [centreCode, setCentreCode] = useState('');

  const emailOk = EMAIL.test(email.trim());
  const codeOk = /^\d{6}$/.test(code);
  const problems = tried
    ? {
        ownerName: cleanText(centre.ownerName) ? undefined : t('signup.nameRequired'),
        centreName: cleanText(centre.centreName) ? undefined : t('signup.centreRequired'),
      }
    : {};

  // One step at a time: a quick second press (before `busy` re-renders the
  // button) must not send a second code or create a second centre.
  const running = useRef(false);
  async function run(work: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setError(null);
    setBusy(true);
    try {
      await work();
    } catch (e) {
      setError(t(toAppError(e).messageKey));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const go = (next: Step) => {
    setTried(false);
    setError(null);
    setStep(next);
  };

  const onSend = () => {
    if (!emailOk) return setTried(true);
    void run(async () => {
      await startSignup(email.trim().toLowerCase());
      go(2);
    });
  };
  const onVerify = () => {
    if (!codeOk) return setTried(true);
    void run(async () => {
      await verifySignupCode(email.trim().toLowerCase(), code);
      go(3);
    });
  };
  const onCreate = () => {
    if (!cleanText(centre.ownerName) || !cleanText(centre.centreName)) return setTried(true);
    void run(async () => {
      const suggested = await suggestCentreCode(centre.centreName);
      const made = await createCentre({
        code: suggested,
        name: cleanText(centre.centreName),
        kind: centre.kind,
        owner_name: cleanText(centre.ownerName),
        city: cleanText(centre.city) || undefined,
        students: centre.size,
      });
      setCentreCode(made.code ?? suggested);
      await refresh();
      go(4);
    });
  };
  const onSkip = () =>
    void run(async () => {
      await skipOnboarding();
      router.replace('/');
    });

  const back = () => {
    if (step === 2) return go(1);
    if (router.canGoBack()) router.back();
    else router.replace('/sign-in');
  };

  const content = (
    <View className="w-full max-w-signup gap-4 self-center">
      <ProgressBar value={step / 4} label={t('signup.step', { n: Math.min(step, 3) })} />
      {step === 1 ? (
        <EmailStep
          email={email}
          onEmail={setEmail}
          showProblem={tried && !emailOk}
          error={error}
          busy={busy}
          onSend={onSend}
        />
      ) : null}
      {step === 2 ? (
        <CodeStep
          email={email.trim()}
          code={code}
          onCode={setCode}
          showProblem={tried && !codeOk}
          error={error}
          busy={busy}
          onVerify={onVerify}
          onBack={() => go(1)}
          onResend={async () => {
            try {
              await sendSignupCode(email.trim().toLowerCase());
              toast.show(t('signup.codeSent'));
            } catch (e) {
              setError(t(toAppError(e).messageKey));
            }
          }}
        />
      ) : null}
      {step === 3 ? (
        <CentreStep
          value={centre}
          onChange={setCentre}
          problems={problems}
          error={error}
          busy={busy}
          onCreate={onCreate}
        />
      ) : null}
      {step === 4 ? (
        <DoneStep
          code={centreCode}
          trialEnds={trialEndLabel()}
          busy={busy}
          onSetUp={() => router.replace('/')}
          onSkip={onSkip}
        />
      ) : null}
    </View>
  );

  if (desktop) {
    return (
      <View className="flex-1 flex-row bg-base">
        <Panel />
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-grow justify-center px-8 py-10"
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-base">
      <View style={{ paddingTop: insets.top }} className="flex-row items-center px-4 pb-2 pt-3.5">
        {step < 3 ? (
          <IconButton icon={ArrowLeft} accessibilityLabel={t('signup.back')} onPress={back} />
        ) : null}
      </View>
      <ScrollView
        contentContainerClassName="flex-grow px-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}
        keyboardShouldPersistTaps="handled"
      >
        {content}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
