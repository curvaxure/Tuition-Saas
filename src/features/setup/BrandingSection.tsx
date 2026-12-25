// Canvas A-SetupMore / W-A-SetupMore "Branding": the centre's logo, brand
// colour and web address (Centre head). Receipt name and code live on each
// branch (Branches page), so they are not repeated here.
import { useQuery } from '@tanstack/react-query';
import { Check, TriangleAlert } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Card, Icon, Text, useToast } from '@/components/ui';
import { BRAND_COLOURS } from '@/features/onboarding/steps/BrandStep';
import { onboardingKeys, useCentreSetup, useSaveStep } from '@/features/onboarding/queries';
import { getClientConfig } from '@/lib/clientConfig';
import { cn } from '@/lib/cn';
import { isCentreCodeAvailable } from '@/services/centreApi';
import { saveCentreBrand, type CentreSetup } from '@/services/onboardingApi';

import { OrgLogo } from './OrgLogo';

const CODE = /^[a-z0-9][a-z0-9-]{2,29}$/;

export function BrandingSection({ nav }: { nav: ReactNode }) {
  const setup = useCentreSetup();
  return (
    <ScrollView contentContainerClassName="w-full max-w-content self-center gap-3 px-4 pb-7 pt-2 tablet:gap-4.5 tablet:px-8 tablet:pb-10">
      {nav}
      <View className="gap-3 tablet:flex-row tablet:items-start tablet:gap-4">
        <View className="tablet:flex-1">
          <OrgLogo />
        </View>
        <View className="tablet:flex-1">
          <QueryView
            pending={setup.isPending}
            error={setup.isError}
            onRetry={() => void setup.refetch()}
          >
            {setup.data ? <BrandForm key={setup.data.code} setup={setup.data} /> : null}
          </QueryView>
        </View>
      </View>
    </ScrollView>
  );
}

function BrandForm({ setup }: { setup: CentreSetup }) {
  const { t } = useTranslation();
  const toast = useToast();
  const domain = getClientConfig().appDomain;
  const save = useSaveStep((v: { colour: string; code: string }) =>
    saveCentreBrand(v.colour, v.code),
  );
  const [colour, setColour] = useState(setup.brandPrimary ?? BRAND_COLOURS[0] ?? '#FFDA08');
  const [code, setCode] = useState(setup.code);
  const valid = CODE.test(code) && !code.includes('--') && !code.endsWith('-');
  const changed = code !== setup.code;
  const check = useQuery({
    queryKey: [...onboardingKeys.all, 'code', code],
    queryFn: () => isCentreCodeAvailable(code),
    enabled: valid && changed && !setup.codeLocked,
  });
  const address = `${code}.${domain}`;
  const free = !changed || check.data === true;
  const dirty = changed || colour.toUpperCase() !== (setup.brandPrimary ?? '').toUpperCase();

  return (
    <Card className="gap-4">
      <View className="gap-1.5">
        <Text variant="label" tone="secondary">
          {t('onboarding.brand.colour')}
        </Text>
        <View className="flex-row flex-wrap gap-2.5">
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
                // The swatch shows the colour itself (data, not a theme token).
                style={{ backgroundColor: c, borderWidth: on ? 2 : 0 }}
                className={cn('h-10 w-10 rounded-full', on && 'border-ink')}
              />
            );
          })}
        </View>
        <Text variant="small" tone="muted">
          {t('setup.branding.colourHint')}
        </Text>
      </View>
      <View className="gap-1.5">
        <Text variant="label" tone="secondary">
          {t('setup.branding.address')}
        </Text>
        <View
          className={cn(
            'min-h-13 flex-row items-center gap-2 rounded-xl border-1.5 border-strong bg-surface px-3.5',
            setup.codeLocked && 'bg-subtle opacity-50',
          )}
        >
          <TextInput
            accessibilityLabel={t('setup.branding.address')}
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
        ) : changed && check.isFetching ? (
          <Text variant="small" tone="muted">
            {t('onboarding.brand.checking')}
          </Text>
        ) : changed && free ? (
          <Status ok text={t('onboarding.brand.free', { address })} />
        ) : changed ? (
          <Status ok={false} text={t('onboarding.brand.taken', { address })} />
        ) : (
          <Text variant="small" tone="muted">
            {t('setup.branding.addressHint')}
          </Text>
        )}
      </View>
      <Button
        label={t('setup.manage.saveChanges')}
        icon={Check}
        disabled={!dirty || !valid || !free}
        loading={save.isPending}
        onPress={() =>
          save.mutate({ colour, code }, { onSuccess: () => toast.show(t('setup.saved')) })
        }
      />
    </Card>
  );
}

function Status({ ok, text }: { ok: boolean; text: string }) {
  return (
    <View accessibilityRole={ok ? undefined : 'alert'} className="flex-row items-center gap-1.5">
      <Icon icon={ok ? Check : TriangleAlert} size={16} tone={ok ? 'success' : 'error'} />
      <Text variant="label" tone={ok ? 'success' : 'error'}>
        {text}
      </Text>
    </View>
  );
}
