import { router } from 'expo-router';
import { FileSpreadsheet, GraduationCap, UserCheck } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import { Banner, Button, Card, EmptyState, ListItem, SearchField, Text } from '@/components/ui';
import { DataTable, Fab, OfficePage, PersonPhoto, type TableColumn } from '@/features/office';
import { useWorkingBranch } from '@/features/setup/parts';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { PersonStatus, StudentAccount } from '@/services/accountsApi';

import { PersonStatusButton, PersonStatusLabel } from './AdminsScreen';
import { useStudents } from './queries';
import { useAccountRights } from './rights';
import { FeeStateLabel, useFeeStates, type FeeState } from './StudentFeeStatus';
import { StudentPanel } from './StudentPanel';

const ALL = 'all';
const OVERDUE = 'overdue';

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

const openProfile = (id: string) =>
  router.push({ pathname: '/staff/students/[id]', params: { id } });

/**
 * Students of the branch (canvas A-Students, W-A-Students): search with a
 * status filter, batch chips (and Overdue with the Fees switch), rows with
 * the fee state; "Admit student" floats on phones and sits in the filter
 * row on wide screens, where the list is a table with the picked
 * student's card beside it.
 */
export function StudentsScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { branchId } = useWorkingBranch();
  const rights = useAccountRights('students');
  const students = useStudents(branchId);
  const fees = useFeeStates(branchId);
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<string>(ALL);
  const [status, setStatus] = useState<PersonStatus | 'all'>('active');
  const [picked, setPicked] = useState<string | null>(null);

  if (!branchId) {
    return (
      <OfficePage>
        <EmptyState icon={GraduationCap} message={t('accounts.students.pickBranch')} />
      </OfficePage>
    );
  }

  const all = students.data ?? [];
  const batches = [
    ...new Map(all.flatMap((s) => (s.batch ? [[s.batch.id, s.batch.name] as const] : []))),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const shown = all.filter(
    (s) =>
      (status === 'all' || s.status === status) &&
      (chip === ALL || (chip === OVERDUE ? fees.get(s.id) === 'overdue' : s.batch?.id === chip)) &&
      matchesStudent(s, query),
  );
  const selected = shown.find((s) => s.id === picked) ?? shown[0] ?? null;
  const admit = () => router.push('/staff/students/admit');

  const search = (
    <View className="min-w-0 flex-1">
      <SearchField
        label={t('accounts.students.search')}
        placeholder={t('accounts.students.searchHint')}
        clearLabel={t('accounts.students.clearSearch')}
        value={query}
        onChangeText={setQuery}
      />
    </View>
  );
  const chips = (
    <ChoiceChips
      label={t('accounts.students.batch')}
      oneLine
      options={[
        { value: ALL, label: t('accounts.students.statuses.all') },
        ...batches.map(([id, name]) => ({ value: id, label: name })),
        ...(fees.size > 0 ? [{ value: OVERDUE, label: t('accounts.students.fee.overdue') }] : []),
      ]}
      value={chip}
      onChange={setChip}
    />
  );
  const right = (student: StudentAccount) =>
    student.status !== 'active' ? (
      <PersonStatusLabel status={student.status} />
    ) : (
      <FeeCell state={fees.get(student.id)} />
    );

  return (
    <View className="flex-1">
      <OfficePage fabSpace={!wide && rights.manage}>
        {rights.manage ? null : <Banner tone="info" message={t('accounts.students.readOnly')} />}
        {wide ? (
          <View className="flex-row items-center gap-2">
            {search}
            <View className="max-w-reading shrink">{chips}</View>
            <PersonStatusButton value={status} onChange={setStatus} />
            {rights.manage ? (
              <>
                <Button
                  label={t('studentImport.pageTitle')}
                  icon={FileSpreadsheet}
                  variant="outline"
                  onPress={() => router.push('/staff/students/import')}
                />
                <Button label={t('accounts.students.admit')} icon={UserCheck} onPress={admit} />
              </>
            ) : null}
          </View>
        ) : (
          <>
            <View className="flex-row items-center gap-2">
              {search}
              <PersonStatusButton value={status} onChange={setStatus} />
            </View>
            {chips}
          </>
        )}
        <QueryView
          pending={students.isPending}
          error={students.isError}
          onRetry={() => void students.refetch()}
        >
          <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
            {t('accounts.students.count', { count: shown.length })}
          </Text>
          {shown.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              message={t(all.length ? 'accounts.students.noMatch' : 'accounts.students.empty')}
            />
          ) : wide ? (
            <View className="flex-row items-start gap-4.5">
              <Card padded={false} className="min-w-0 flex-1">
                <StudentTable
                  rows={shown}
                  selectedId={selected?.id ?? null}
                  onPick={(student) => setPicked(student.id)}
                  right={right}
                />
              </Card>
              {selected ? (
                <View className="w-aside">
                  <StudentPanel
                    student={selected}
                    fee={fees.get(selected.id) ?? null}
                    canEdit={rights.manage}
                  />
                </View>
              ) : null}
            </View>
          ) : (
            <Card padded={false}>
              {shown.map((student, index) => (
                <ListItem
                  key={student.id}
                  left={<PersonPhoto name={student.fullName} fileId={student.avatarFileId} />}
                  title={student.fullName}
                  subtitle={[
                    student.admissionNo,
                    student.batch?.name ?? t('accounts.students.noBatch'),
                  ].join(' · ')}
                  divider={index > 0}
                  onPress={() => openProfile(student.id)}
                  right={right(student)}
                />
              ))}
            </Card>
          )}
          {!wide && rights.manage ? (
            <Button
              label={t('studentImport.pageTitle')}
              icon={FileSpreadsheet}
              variant="ghost"
              size="sm"
              onPress={() => router.push('/staff/students/import')}
            />
          ) : null}
        </QueryView>
      </OfficePage>
      {!wide && rights.manage ? (
        <Fab label={t('accounts.students.admit')} icon={UserCheck} onPress={admit} />
      ) : null}
    </View>
  );
}

function FeeCell({ state }: { state: FeeState | undefined }) {
  if (!state) return null;
  return <FeeStateLabel state={state} />;
}

/** W-A-Students table: student, admission, batch and fees; a row picks the student. */
function StudentTable({
  rows,
  selectedId,
  onPick,
  right,
}: {
  rows: StudentAccount[];
  selectedId: string | null;
  onPick: (student: StudentAccount) => void;
  right: (student: StudentAccount) => ReactNode;
}) {
  const { t } = useTranslation();
  const columns: TableColumn[] = [
    { key: 'student', label: t('accounts.students.col.student'), grow: 1.6 },
    { key: 'admission', label: t('accounts.students.col.admission') },
    { key: 'batch', label: t('accounts.students.col.batch') },
    { key: 'fees', label: t('accounts.students.col.fees') },
  ];
  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(student) => student.id}
      rowLabel={(student) => student.fullName}
      selectedKey={selectedId}
      onRowPress={onPick}
      minWidth={520}
      renderCell={(student, column) => {
        switch (column.key) {
          case 'student':
            return (
              <View className="flex-row items-center gap-2">
                <PersonPhoto name={student.fullName} fileId={student.avatarFileId} />
                <Text variant="bodyStrong" numberOfLines={1} className="flex-1">
                  {student.fullName}
                </Text>
              </View>
            );
          case 'admission':
            return (
              <Text mono numberOfLines={1} className="text-small">
                {student.admissionNo}
              </Text>
            );
          case 'batch':
            return student.batch?.name ?? t('accounts.students.noBatch');
          default:
            return right(student);
        }
      }}
    />
  );
}
