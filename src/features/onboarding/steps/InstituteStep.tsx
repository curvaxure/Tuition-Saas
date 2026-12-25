// Wizard step 1 (canvas Onboard st0): logo, name, type, city, GSTIN.
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChipGroup, Text, TextField } from '@/components/ui';
import { LogoField } from '@/features/setup/LogoField';
import { useOrgLogo, useSetOrgLogo } from '@/features/setup/queries';
import { saveCentreProfile, type CentreSetup } from '@/services/onboardingApi';

import { useSaveStep } from '../queries';
import { useStepSave } from '../stepContext';

const KINDS = ['solo', 'institute'] as const;

export function InstituteStep({ setup }: { setup: CentreSetup }) {
  const { t } = useTranslation();
  const logo = useOrgLogo();
  const setLogo = useSetOrgLogo();
  const save = useSaveStep(saveCentreProfile);
  const [name, setName] = useState(setup.name);
  const [kind, setKind] = useState(setup.kind);
  const [city, setCity] = useState(setup.city ?? '');
  const [gstin, setGstin] = useState(setup.gstin ?? '');
  const [tried, setTried] = useState(false);

  useStepSave(async () => {
    if (!name.trim()) {
      setTried(true);
      return false;
    }
    await save.mutateAsync({ name: name.trim(), kind, city: city.trim(), gstin: gstin.trim() });
    return true;
  });

  return (
    <View className="gap-4">
      <View className="gap-1.5">
        <Text className="font-bold">{t('onboarding.institute.logo')}</Text>
        <LogoField
          fileId={logo.data ?? null}
          alt={t('onboarding.institute.logoAlt')}
          target={{ area: 'org_logo', branchId: null }}
          onSet={(fileId) => setLogo.mutateAsync(fileId)}
          saving={setLogo.isPending}
          emptyText={t('onboarding.institute.logoNone')}
          hint={t('onboarding.institute.logoHint')}
        />
      </View>
      <TextField
        label={t('onboarding.institute.name')}
        autoComplete="organization"
        value={name}
        onChangeText={setName}
        error={tried && !name.trim() ? t('onboarding.institute.nameRequired') : undefined}
      />
      <ChipGroup
        label={t('onboarding.institute.type')}
        options={KINDS.map((k) => ({ value: k, label: t(`site.kinds.${k}`) }))}
        value={kind}
        onChange={setKind}
      />
      <View className="gap-4 tablet:flex-row">
        <View className="tablet:flex-1">
          <TextField
            label={t('onboarding.institute.city')}
            autoComplete="postal-address-locality"
            value={city}
            onChangeText={setCity}
          />
        </View>
        <View className="tablet:flex-1">
          <TextField
            label={t('onboarding.institute.gstin')}
            placeholder={t('onboarding.institute.gstinPlaceholder')}
            autoCapitalize="characters"
            maxLength={15}
            value={gstin}
            onChangeText={setGstin}
          />
        </View>
      </View>
    </View>
  );
}
