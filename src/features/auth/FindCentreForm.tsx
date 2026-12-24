import { router } from 'expo-router';
import { ArrowRight, Globe } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { getClientConfig } from '@/lib/clientConfig';
import { toAppError, type AppErrorMessageKey } from '@/lib/errors';
import { lookupCentre } from '@/services/centreApi';
import { useCentre } from '@/stores/centre';
import { useTheme } from '@/theme/ThemeProvider';

/** "demotuition", "demotuition.yourapp.in" or a full link → "demotuition". */
export function centreCodeFromInput(input: string, appDomain: string): string {
  let text = input.trim().toLowerCase();
  text = text.replace(/^https?:\/\//, '').split('/')[0] ?? '';
  const suffix = `.${appDomain.toLowerCase()}`;
  if (text.endsWith(suffix)) text = text.slice(0, -suffix.length);
  return text;
}

// The shared app's first step (missing from the canvas, built in the style
// of Auth-SignIn): the person types their centre's code or web address once;
// the sign-in page then shows that centre's name. A Centre head can sign in
// with their email straight away, and a new owner can start a trial.
export function FindCentreForm({ onDone, onEmail }: { onDone: () => void; onEmail: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const setCentre = useCentre((s) => s.setCentre);
  const appDomain = getClientConfig().appDomain;
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppErrorMessageKey | 'saas.findCentre.notFound' | null>(null);

  const submit = async () => {
    const code = centreCodeFromInput(value, appDomain);
    if (!/^[a-z0-9][a-z0-9-]{2,29}$/.test(code)) {
      setError('saas.findCentre.notFound');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const found = await lookupCentre(code);
      if (!found) {
        setError('saas.findCentre.notFound');
      } else {
        setCentre(found);
        onDone();
      }
    } catch (e) {
      setError(toAppError(e).messageKey);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <View>
        <Text className="font-extrabold text-hero tracking-[-0.4px]">
          {t('saas.findCentre.title')}
        </Text>
        <Text tone="muted" className="mt-1 text-[15px] leading-[22px]">
          {t('saas.findCentre.help')}
        </Text>
      </View>
      <TextField
        label={t('saas.findCentre.label')}
        left={<Globe size={20} color={colors['--text-muted']} strokeWidth={2} />}
        placeholder={t('saas.findCentre.placeholder', { domain: appDomain })}
        value={value}
        onChangeText={setValue}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
        error={error ? t(error) : undefined}
        hint={error ? undefined : t('saas.findCentre.hint')}
      />
      <View className="mt-1 gap-3">
        <Button
          label={t('saas.findCentre.next')}
          size="lg"
          fullWidth
          iconRight={ArrowRight}
          loading={busy}
          onPress={() => void submit()}
        />
        <Pressable
          accessibilityRole="link"
          onPress={() => router.push('/signup')}
          className="self-center py-1"
        >
          <Text tone="accent" className="font-semibold text-[14px]">
            {t('saas.findCentre.startTrial')}
          </Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={onEmail} className="mt-auto self-center py-2">
        <Text variant="small" tone="muted" className="text-center">
          {t('saas.findCentre.ownerEmail')}
        </Text>
      </Pressable>
    </>
  );
}
