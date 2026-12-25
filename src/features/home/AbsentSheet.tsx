import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Dialog } from '@/components/Dialog';
import { Button, Chip } from '@/components/ui';

export type AbsentDay = 'today' | 'tomorrow' | 'pick';

const DAYS: readonly AbsentDay[] = ['today', 'tomorrow', 'pick'];

/**
 * Home's "I will be absent" sheet (canvas S-Home): pick today, tomorrow or
 * other dates, then Continue opens the request with that day set.
 */
export function AbsentSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [day, setDay] = useState<AbsentDay>('today');
  return (
    <Dialog
      visible={visible}
      title={t('home.absentSheet.title')}
      body={t('home.absentSheet.body')}
      onClose={onClose}
      actions={
        <View className="flex-1 gap-2">
          <Button
            label={t('home.absentSheet.continue')}
            size="lg"
            fullWidth
            onPress={() => {
              onClose();
              router.push({ pathname: '/student/me/leave-new', params: { day } } as never);
            }}
          />
          <Button
            label={t('home.absentSheet.notNow')}
            variant="ghost"
            size="sm"
            fullWidth
            onPress={onClose}
          />
        </View>
      }
    >
      <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
        {DAYS.map((value) => (
          <Chip
            key={value}
            label={t(`home.absentSheet.${value}`)}
            selected={day === value}
            onPress={() => setDay(value)}
          />
        ))}
      </View>
    </Dialog>
  );
}
