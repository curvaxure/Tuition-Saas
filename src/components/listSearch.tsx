import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { SearchField } from '@/components/ui';

/**
 * The search box above a list (Unit 24 search pass): "Search" label,
 * a hint saying what it matches, and a clear button. Pair with
 * `matchesText` from `@/lib/search` to filter the list in the app.
 * `filter` (usually a `FilterButton`) sits beside the box on the same line.
 */
export function ListSearch({
  value,
  onChangeText,
  hint,
  filter,
}: {
  value: string;
  onChangeText: (text: string) => void;
  hint: string;
  filter?: ReactNode;
}) {
  const { t } = useTranslation();
  const field = (
    <SearchField
      label={t('common.search')}
      placeholder={hint}
      clearLabel={t('common.clearSearch')}
      value={value}
      onChangeText={onChangeText}
    />
  );
  if (!filter) return field;
  return (
    <View className="flex-row items-end gap-2">
      <View className="flex-1">{field}</View>
      {filter}
    </View>
  );
}
