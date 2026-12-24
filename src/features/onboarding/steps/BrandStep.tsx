// Wizard step 2 (canvas Onboard st1): brand colour and web address, with a
// preview of the centre's sign-in page.
import { useQuery } from '@tanstack/react-query';
import { Check, GraduationCap, TriangleAlert } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, TextInput, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { getClientConfig } from '@/lib/clientConfig';
import { cn } from '@/lib/cn';
import { isCentreCodeAvailable } from '@/services/centreApi';
import { saveCentreBrand, type CentreSetup } from '@/services/onboardingApi';
import { useTheme } from '@/theme/ThemeProvider';

import { onboardingKeys, useSaveStep } from '../queries';
import { useStepSave } from '../stepContext';

/** The six canvas swatches. */
export const BRAND_COLOURS = ['#FFDA08', '#2F4FD8', '#1B7F45', '#6B3FD1', '#C62828', '#1C1A17'];
const CODE = /^[a-z0-9][a-z0-9-]{2,29}$/;

/** Dark text on the yellow, white on the rest (contrast, ui-context.md). */
export function textOn(colour: string): string {
  return colour.toUpperCase() === '#FFDA08' ? '#1C1A17' : '#FFFFFF';
}

function useDebounced<T>(value: T, ms = 400): T {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setShown(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return shown;
}

export function BrandStep({ setup }: { setup: CentreSetup }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const domain = getClientConfig().appDomain;
  const save = useSaveStep((v: { colour: string; code: string }) =>
    saveCentreBrand(v.colour, v.code),
  );
  const [colour, setColour] = useState(setup.brandPrimary ?? BRAND_COLOURS[0] ?? '#FFDA08');
  const [code, setCode] = useState(setup.code);
  const typed = useDebounced(code);
  const valid = CODE.test(code) && !code.includes('--') && !code.endsWith('-');
  const changed = code !== setup.code;
  const check = useQuery({
    queryKey: [...onboardingKeys.all, 'code', typed],
    queryFn: () => isCentreCodeAvailable(typed),
    enabled: valid && changed && typed === code && !setup.codeLocked,
  });
  const address = `${code}.${domain}`;
  const free = !changed || check.data === true;

  useStepSave(async () => {
    if (!valid || (changed && check.data !== true)) return false;
    await save.mutateAsync({ colour, code });
    return true;
  });

  return (
    <View className="gap-4">
      <View className="gap-1.5">
        <Text tone="secondary" className="font-semibold text-[14px] leading-[18px]">
          {t('onboarding.brand.colour')}
        </Text>
        <View className="gap-2.5 flex-row flex-wrap">
          {BRAND_COLOURS.map((c) => {
            const on = c.toUpperCase() === colour.toUpperCase();
            return (
              <Pressable
                key={c}
                accessibilityRole="radio"
                aria-checked={on}
                accessibilityLabel={t('onboarding.brand.colourLabel', { colour: c })}
                onPress={() => setColour(c)}
                hitSlop={4}
                style={{ backgroundColor: c, borderWidth: on ? 3 : 0 }}
                className={cn('h-10 w-10 rounded-full', on && 'border-ink')}
              />
            );
          })}
        </View>
        <Text variant="small" tone="muted">
          {t('onboarding.brand.colourHint')}
        </Text>
      </View>

      <View className="gap-1.5">
        <Text tone="secondary" className="font-semibold text-[14px] leading-[18px]">
          {t('onboarding.brand.address')}
        </Text>
        <View
          style={{ borderWidth: 1.5 }}
          className={cn(
            'min-h-13 flex-row items-center gap-2 rounded-xl border-strong bg-surface px-3.5',
            setup.codeLocked && 'bg-subtle opacity-50',
          )}
        >
          <TextInput
            accessibilityLabel={t('onboarding.brand.address')}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!setup.codeLocked}
            value={code}
            onChangeText={(v) => setCode(v.toLowerCase().replace(/\s/g, ''))}
            className="flex-1 py-3 font-sans text-body text-primary web:outline-none"
          />
          <Text variant="small" tone="muted">
            .{domain}
          </Text>
        </View>
        {setup.codeLocked ? (
          <Text variant="small" tone="muted">
            {t('onboarding.brand.locked')}
          </Text>
        ) : !valid ? (
          <Status ok={false} text={t('onboarding.brand.invalid')} />
        ) : changed && (check.isFetching || typed !== code) ? (
          <Text variant="small" tone="muted">
            {t('onboarding.brand.checking')}
          </Text>
        ) : free ? (
          <Status ok text={t('onboarding.brand.free', { address })} />
        ) : (
          <Status ok={false} text={t('onboarding.brand.taken', { address })} />
        )}
      </View>

      <View className="gap-3 rounded-card bg-subtle p-4">
        <Text variant="caption" tone="muted">
          {t('onboarding.brand.preview')}
        </Text>
        <View className="flex-row items-center gap-2">
          <View className="h-10 w-10 items-center justify-center rounded-lg bg-inverse">
            <GraduationCap size={20} color={colors['--accent-primary']} strokeWidth={2} />
          </View>
          <View className="min-w-0 flex-1">
            <Text numberOfLines={1} className="font-bold">
              {setup.name}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {address}
            </Text>
          </View>
        </View>
        <View
          aria-hidden
          className="min-h-12 items-center justify-center rounded-xl"
          style={{ backgroundColor: colour }}
        >
          <Text className="font-bold" style={{ color: textOn(colour) }}>
            {t('onboarding.brand.signIn')}
          </Text>
        </View>
      </View>
    </View>
  );
}

function Status({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View accessibilityRole={ok ? undefined : 'alert'} className="flex-row items-center gap-1.5">
      <Icon icon={ok ? Check : TriangleAlert} size={16} tone={ok ? 'success' : 'error'} />
      <Text tone={ok ? 'success' : 'error'} className="font-semibold text-[14px] leading-[18px]">
        {text}
      </Text>
    </View>
  );
}
