import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { ListItem, SearchField, Text } from '@/components/ui';
import type { StudentAccount } from '@/services/accountsApi';

import { useStudents } from './queries';

/** Find an active student of a branch, by name or admission number. */
export function StudentSearch({
  branchId,
  onPick,
}: {
  branchId: string;
  onPick: (student: StudentAccount) => void;
}) {
  const { t } = useTranslation();
  const students = useStudents(branchId);
  const [search, setSearch] = useState('');
  const matches = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return [];
    return (students.data ?? [])
      .filter((s) => s.status === 'active' && s.batch)
      .filter(
        (s) =>
          s.fullName.toLowerCase().includes(needle) || s.admissionNo.toLowerCase().includes(needle),
      )
      .slice(0, 20);
  }, [students.data, search]);

  return (
    <View className="gap-2">
      <SearchField
        label={t('accounts.studentSearch.label')}
        value={search}
        onChangeText={setSearch}
        clearLabel={t('fees.dues.clearSearch')}
      />
      <QueryView
        pending={students.isPending}
        error={students.isError}
        onRetry={() => void students.refetch()}
      >
        {search.trim() && matches.length === 0 ? (
          <Text tone="secondary">{t('accounts.studentSearch.none')}</Text>
        ) : (
          <View>
            {matches.map((s) => (
              <ListItem
                key={s.id}
                title={s.fullName}
                subtitle={[s.admissionNo, s.batch?.name].filter(Boolean).join(' · ')}
                onPress={() => onPick(s)}
              />
            ))}
          </View>
        )}
      </QueryView>
    </View>
  );
}
