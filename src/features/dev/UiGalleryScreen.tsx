import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Heading, Text } from '@/components/ui';
import { setThemePreference, type ThemePreference } from '@/theme/ThemeProvider';

import {
  ButtonSection,
  CardSection,
  FeedbackSection,
  FieldSection,
  LoadingSection,
  StatusSection,
  TextSection,
} from './gallerySections';

const themes: { value: ThemePreference; label: 'system' | 'light' | 'dark' }[] = [
  { value: 'system', label: 'system' },
  { value: 'light', label: 'light' },
  { value: 'dark', label: 'dark' },
];

/** Development-only screen showing every UI kit component (route /dev/ui). */
export function UiGalleryScreen() {
  const { t } = useTranslation(undefined, { keyPrefix: 'dev' });
  return (
    <SafeAreaView className="flex-1 bg-base">
      <ScrollView contentContainerClassName="gap-8 p-4 pb-12 tablet:p-6">
        <View className="gap-3">
          <Heading>{t('title')}</Heading>
          <Text variant="small" tone="muted">
            {t('theme')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {themes.map((theme) => (
              <Button
                key={theme.value}
                label={t(theme.label)}
                variant="secondary"
                onPress={() => setThemePreference(theme.value)}
              />
            ))}
          </View>
        </View>
        <TextSection />
        <ButtonSection />
        <FieldSection />
        <CardSection />
        <StatusSection />
        <FeedbackSection />
        <LoadingSection />
      </ScrollView>
    </SafeAreaView>
  );
}
