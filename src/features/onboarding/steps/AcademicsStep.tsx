// Wizard step 4 (canvas Onboard st3): board, mediums and classes.
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChipGroup, Text } from '@/components/ui';
import { setupKeys } from '@/features/setup/queries';
import { saveOnboardingAcademics, type CentreSetup } from '@/services/onboardingApi';

import { useSaveStep } from '../queries';
import { useStepSave } from '../stepContext';

// Canvas choices. Names are saved as shown (board and class names are data).
export const BOARDS = ['CBSE', 'ICSE', 'State board', 'IB', 'Competitive exams'];
export const MEDIUMS = ['English', 'Hindi', 'Marathi', 'Gujarati'];
export const CLASSES = [...Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`), 'JEE', 'NEET'];

const options = (list: string[]) => list.map((value) => ({ value, label: value }));
const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

export function AcademicsStep({ setup }: { setup: CentreSetup }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const save = useSaveStep(saveOnboardingAcademics);
  const [board, setBoard] = useState(setup.academics?.board ?? 'CBSE');
  const [mediums, setMediums] = useState(setup.academics?.mediums ?? ['English']);
  const [classes, setClasses] = useState(
    setup.academics?.classes ?? ['Class 8', 'Class 9', 'Class 10'],
  );
  const [tried, setTried] = useState(false);
  const complete = board !== '' && mediums.length > 0 && classes.length > 0;

  useStepSave(async () => {
    if (!complete) {
      setTried(true);
      return false;
    }
    // Classes in the order of the list, so the database sorts them the same.
    await save.mutateAsync({
      board,
      mediums: MEDIUMS.filter((m) => mediums.includes(m)),
      classes: CLASSES.filter((c) => classes.includes(c)),
    });
    await queryClient.invalidateQueries({ queryKey: setupKeys.all });
    return true;
  });

  return (
    <View className="gap-4">
      <ChipGroup
        label={t('onboarding.academics.board')}
        options={options(BOARDS)}
        value={board}
        onChange={setBoard}
      />
      <ChipGroup
        label={t('onboarding.academics.medium')}
        options={options(MEDIUMS)}
        value={mediums}
        onChange={(v) => setMediums((list) => toggle(list, v))}
      />
      <ChipGroup
        label={t('onboarding.academics.classes')}
        options={options(CLASSES)}
        value={classes}
        onChange={(v) => setClasses((list) => toggle(list, v))}
        hint={`${t('onboarding.academics.count', { count: classes.length })}. ${t('onboarding.academics.subjectsNote')}`}
      />
      {tried && !complete ? (
        <Text tone="error" accessibilityRole="alert">
          {t('onboarding.academics.pickAll')}
        </Text>
      ) : null}
    </View>
  );
}
