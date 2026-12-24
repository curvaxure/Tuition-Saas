import { router } from 'expo-router';
import { FileSpreadsheet, GraduationCap } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView, SectionHeader } from '@/components/editor';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  ListItem,
  SearchField,
  Select,
  Text,
} from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import type { PersonStatus, StudentAccount } from '@/services/accountsApi';

import { PersonStatusButton, PersonStatusLabel } from './AdminsScreen';
import { useStudents } from './queries';
import { useAccountRights } from './rights';

const ALL = 'all';

/** Matches name, username, admission number or parent phone (digits only). */
export function matchesStudent(student: StudentAccount, query: string): boolean {
  const text = query.trim().toLowerCase();
  if (!text) return true;
  const digits = text.replace(/\D/g, '');
  return (
    student.fullName.toLowerCase().includes(text) ||
    student.username.toLowerCase().includes(text) ||
    student.admissionNo.toLowerCase().includes(text) ||
    (digits.length >= 3 && student.parentPhone.replace(/\D/g, '').includes(digits))
  );
}

/**
 * Students of the branch (ui-context.md "Admin: Students list"): search,
 * batch and status filters, tap for the profile, "Admit student" with
 * the Accounts switch. Filtering runs on the branch's list in the app.
 */
export function StudentsScreen() {
  const { t } = useTranslation();
  const { branchId } = useWorkingBranch();
  const rights = useAccountRights();
  const students = useStudents(branchId);
  const [query, setQuery] = useState('');
  const [batchId, setBatchId] = useState<string>(ALL);
  const [status, setStatus] = useState<PersonStatus | 'all'>('active');

  if (!branchId) {
    return (
      <PageBody>
        <EmptyState icon={GraduationCap} message={t('accounts.students.pickBranch')} />
      </PageBody>
    );
  }

  const all = students.data ?? [];
  const batches = [
    ...new Map(all.flatMap((s) => (s.batch ? [[s.batch.id, s.batch.name] as const] : []))),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const shown = all.filter(
    (s) =>
      (status === 'all' || s.status === status) &&
      (batchId === ALL || s.batch?.id === batchId) &&
      matchesStudent(s, query),
  );

  return (
    <PageBody>
      <View className="gap-3">
        <SectionHeader
          pageTitle
          title={t('accounts.students.title')}
          extra={
            <>
              <Select
                label={t('accounts.students.batch')}
                value={batchId}
                onChange={setBatchId}
                options={[
                  { value: ALL, label: t('accounts.students.allBatches') },
                  ...batches.map(([id, name]) => ({ value: id, label: name })),
                ]}
              />
              {rights.manage ? (
                <Button
                  label={t('studentImport.pageTitle')}
                  icon={FileSpreadsheet}
                  variant="outline"
                  onPress={() => router.push('/staff/students/import')}
                />
              ) : null}
            </>
          }
          actionLabel={rights.manage ? t('accounts.students.admit') : undefined}
          onAction={() => router.push('/staff/students/admit')}
        />
        {rights.manage ? null : <Banner tone="info" message={t('accounts.students.readOnly')} />}
        <View className="flex-row items-end gap-2">
          <View className="flex-1">
            <SearchField
              label={t('accounts.students.search')}
              placeholder={t('accounts.students.searchHint')}
              clearLabel={t('accounts.students.clearSearch')}
              value={query}
              onChangeText={setQuery}
            />
          </View>
          <PersonStatusButton value={status} onChange={setStatus} />
        </View>
        <QueryView
          pending={students.isPending}
          error={students.isError}
          onRetry={() => void students.refetch()}
        >
          {shown.length ? (
            <View className="gap-2">
              <Text variant="small" tone="secondary" accessibilityLiveRegion="polite">
                {t('accounts.students.count', { count: shown.length })}
              </Text>
              <Card padded={false}>
                {shown.map((student) => (
                  <ListItem
                    key={student.id}
                    title={student.fullName}
                    subtitle={[
                      student.admissionNo,
                      student.batch?.name ?? t('accounts.students.noBatch'),
                    ].join(' · ')}
                    onPress={() =>
                      router.push({ pathname: '/staff/students/[id]', params: { id: student.id } })
                    }
                    right={<PersonStatusLabel status={student.status} />}
                  />
                ))}
              </Card>
            </View>
          ) : (
            <EmptyState
              icon={GraduationCap}
              message={t(all.length ? 'accounts.students.noMatch' : 'accounts.students.empty')}
            />
          )}
        </QueryView>
      </View>
    </PageBody>
  );
}
