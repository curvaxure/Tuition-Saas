// Wizard step 5 (canvas Onboard st4): the first batch with its usual days and
// times (lectures are made once a teacher is set in the timetable).
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChipGroup, Text, TextField } from '@/components/ui';
import { weekdayName } from '@/lib/dates';
import { saveOnboardingBatch, type CentreSetup } from '@/services/onboardingApi';

import { useSaveStep } from '../queries';
import { useStepSave } from '../stepContext';

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

/** True for two "HH:MM" times, the end 15 minutes to 4 hours after the start. */
export function timesOk(starts: string, ends: string): boolean {
  if (!TIME.test(starts) || !TIME.test(ends)) return false;
  const minutes = (v: string) => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
  const length = minutes(ends) - minutes(starts);
  return length >= 15 && length <= 240;
}

export function BatchStep({ setup }: { setup: CentreSetup }) {
  const { t } = useTranslation();
  const save = useSaveStep(saveOnboardingBatch);
  const classes = setup.academics?.classes ?? [];
  const [name, setName] = useState('');
  const [className, setClassName] = useState(classes[0] ?? '');
  const [days, setDays] = useState([1, 2, 3, 4, 5, 6]);
  const [starts, setStarts] = useState('07:00');
  const [ends, setEnds] = useState('09:00');
  const [room, setRoom] = useState('Room 1');
  const [tried, setTried] = useState(false);
  const ok = name.trim() !== '' && className !== '' && days.length > 0 && timesOk(starts, ends);

  useStepSave(async () => {
    if (!ok) {
      setTried(true);
      return false;
    }
    await save.mutateAsync({
      name: name.trim(),
      className,
      days: [...days].sort(),
      starts,
      ends,
      room: room.trim(),
    });
    return true;
  });

  if (classes.length === 0) {
    return <Text tone="muted">{t('onboarding.batch.needAcademics')}</Text>;
  }

  return (
    <View className="gap-4">
      <View className="gap-4 tablet:flex-row">
        <View className="tablet:flex-1">
          <TextField
            label={t('onboarding.batch.name')}
            placeholder="9 Morning"
            value={name}
            onChangeText={setName}
            error={tried && !name.trim() ? t('onboarding.batch.nameRequired') : undefined}
          />
        </View>
        <View className="tablet:flex-1">
          <TextField label={t('onboarding.batch.room')} value={room} onChangeText={setRoom} />
        </View>
      </View>
      <ChipGroup
        label={t('onboarding.batch.class')}
        options={classes.map((c) => ({ value: c, label: c }))}
        value={className}
        onChange={setClassName}
      />
      <ChipGroup
        label={t('onboarding.batch.days')}
        options={WEEKDAYS.map((d) => ({ value: String(d), label: weekdayName(d).slice(0, 3) }))}
        value={days.map(String)}
        onChange={(v) => {
          const day = Number(v);
          setDays((list) => (list.includes(day) ? list.filter((d) => d !== day) : [...list, day]));
        }}
      />
      {tried && days.length === 0 ? (
        <Text tone="error" accessibilityRole="alert">
          {t('onboarding.batch.daysRequired')}
        </Text>
      ) : null}
      <View className="flex-row gap-4">
        <View className="min-w-0 flex-1">
          <TextField
            label={t('onboarding.batch.starts')}
            hint={t('onboarding.batch.timeHint')}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            value={starts}
            onChangeText={setStarts}
          />
        </View>
        <View className="min-w-0 flex-1">
          <TextField
            label={t('onboarding.batch.ends')}
            hint={t('onboarding.batch.timeHint')}
            keyboardType="numbers-and-punctuation"
            maxLength={5}
            value={ends}
            onChangeText={setEnds}
          />
        </View>
      </View>
      {tried && !timesOk(starts, ends) ? (
        <Text tone="error" accessibilityRole="alert">
          {t('onboarding.batch.timesInvalid')}
        </Text>
      ) : null}
      <Text variant="small" tone="muted">
        {t('onboarding.batch.teacherNote')}
      </Text>
    </View>
  );
}
