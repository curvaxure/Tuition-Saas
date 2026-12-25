// Centre head People (canvas SA-People, W-SA-People): everyone in the
// centre in one searchable list, across the branches the top bar picks.
// Phones: a search, Everyone / Students / Teachers / Office staff as a
// segmented control and a row per person (initials, name, what they do,
// their branch as a small chip). Wide: the same filters over a table
// (Name, Role, Branch, Class or subject, Status). Opening a student shows
// their profile; teachers and office staff open their own pages.
import { useQueries } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Users } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import {
  Avatar,
  Card,
  EmptyState,
  ListItem,
  SearchField,
  Segmented,
  StatusLabel,
  Text,
} from '@/components/ui';
import { accountKeys, useAdmins } from '@/features/accounts/queries';
import { useWorkingBranch } from '@/features/setup/parts';
import { useSubjects } from '@/features/setup/queries';
import { TableCard } from '@/features/setup/tableCard';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import * as accountsApi from '@/services/accountsApi';
import type { PersonStatus } from '@/services/accountsApi';

type Kind = 'student' | 'teacher' | 'admin';
type Filter = 'all' | Kind;

interface Person {
  key: string;
  id: string;
  kind: Kind;
  name: string;
  branches: string;
  what: string;
  status: PersonStatus;
}

/** A small outlined chip (canvas .fchip at 28 px) with the branch names. */
function BranchChip({ label }: { label: string }) {
  return (
    <View className="h-7 justify-center rounded-full border border-strong bg-surface px-2.5">
      <Text variant="caption" tone="secondary" className="font-semibold" numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function PeopleScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { branchId, branches, loading } = useWorkingBranch();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const ids = branchId ? [branchId] : branches.map((b) => b.id);
  const nameOf = (id: string | null) => branches.find((b) => b.id === id)?.name ?? '';

  const students = useQueries({
    queries: ids.map((id) => ({
      queryKey: accountKeys.students(id),
      queryFn: () => accountsApi.listStudents(id),
    })),
  });
  const teachers = useQueries({
    queries: ids.map((id) => ({
      queryKey: accountKeys.teachers(id),
      queryFn: () => accountsApi.listTeachers(id),
    })),
  });
  const admins = useAdmins();
  const subjects = useSubjects(ids);
  const subjectName = (id: string) => subjects.data?.find((s) => s.id === id)?.name ?? '';
  const pending =
    loading ||
    students.some((q) => q.isPending) ||
    teachers.some((q) => q.isPending) ||
    admins.isPending;
  const error =
    students.some((q) => q.isError) || teachers.some((q) => q.isError) || admins.isError;
  const retry = () => {
    students.forEach((q) => void q.refetch());
    teachers.forEach((q) => void q.refetch());
    void admins.refetch();
  };

  const people: Person[] = [];
  students.forEach((q, index) => {
    for (const s of q.data ?? []) {
      people.push({
        key: `s:${s.id}`,
        id: s.id,
        kind: 'student',
        name: s.fullName,
        branches: nameOf(ids[index] ?? null),
        what: s.batch?.name ?? t('people.noBatch'),
        status: s.status,
      });
    }
  });
  const seen = new Map<string, Person>();
  teachers.forEach((q) => {
    for (const teacher of q.data ?? []) {
      if (teacher.isCentreHead) continue;
      const taught = [
        ...new Set(teacher.subjects.map((s) => subjectName(s.id)).filter(Boolean)),
      ].join(', ');
      seen.set(teacher.id, {
        key: `t:${teacher.id}`,
        id: teacher.id,
        kind: 'teacher',
        name: teacher.fullName,
        branches: teacher.branchIds.map(nameOf).filter(Boolean).join(', '),
        what: taught || t('people.noSubjects'),
        status: teacher.status,
      });
    }
  });
  people.push(...seen.values());
  for (const admin of admins.data ?? []) {
    if (branchId && admin.branchId !== branchId) continue;
    people.push({
      key: `a:${admin.id}`,
      id: admin.id,
      kind: 'admin',
      name: admin.fullName,
      branches: nameOf(admin.branchId),
      what: t('people.officeWork'),
      status: admin.status,
    });
  }
  const rows = people
    .filter((p) => p.status !== 'deleted')
    .filter((p) => filter === 'all' || p.kind === filter)
    .filter((p) => matchesText(query, [p.name, p.branches, p.what]))
    .sort((a, b) => a.name.localeCompare(b.name));

  const open = (p: Person) => {
    if (p.kind === 'student')
      router.push({ pathname: '/staff/students/[id]', params: { id: p.id } } as never);
    else if (p.kind === 'teacher') router.push('/staff/teachers' as never);
    else router.push('/staff/super/admins' as never);
  };
  const role = (kind: Kind) => t(`people.roles.${kind}`);
  const status = (p: Person) =>
    p.status === 'active' ? (
      <StatusLabel status="approved" label={t('people.active')} />
    ) : (
      <StatusLabel status="cancelled" label={t('people.inactive')} />
    );

  const filters = (
    <>
      <View className={wide ? 'min-w-0 flex-1' : undefined}>
        <SearchField
          label={t('people.search')}
          value={query}
          onChangeText={setQuery}
          clearLabel={t('common.clearSearch')}
        />
      </View>
      <Segmented
        label={t('people.show')}
        className={wide ? 'w-console-list' : undefined}
        options={(['all', 'student', 'teacher', 'admin'] as const).map((value) => ({
          value,
          label: t(`people.filters.${value}`),
        }))}
        value={filter}
        onChange={setFilter}
      />
    </>
  );
  const scope = branchId ? nameOf(branchId) : t('people.allBranches');
  const empty = (
    <EmptyState icon={Users} message={people.length ? t('common.noMatch') : t('people.none')} />
  );

  if (wide) {
    return (
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-4.5 px-8 pb-10 pt-2">
        <View className="flex-row items-center gap-3">{filters}</View>
        <QueryView pending={pending} error={error} onRetry={retry}>
          <TableCard
            title={scope}
            columns={[
              { key: 'name', label: t('people.name'), width: 'w-64' },
              { key: 'role', label: t('people.role'), width: 'w-36' },
              { key: 'branch', label: t('people.branch') },
              { key: 'what', label: t('people.what') },
              { key: 'status', label: t('common.status'), width: 'w-36' },
            ]}
            rows={rows.map((p) => ({
              key: p.key,
              onPress: () => open(p),
              accessibilityLabel: `${p.name}, ${role(p.kind)}`,
              cells: {
                name: (
                  <View className="flex-row items-center gap-2.5">
                    <Avatar name={p.name} size="sm" tone="soft" />
                    <Text variant="bodyStrong" numberOfLines={1} className="min-w-0 flex-1">
                      {p.name}
                    </Text>
                  </View>
                ),
                role: role(p.kind),
                branch: p.branches ? (
                  <View className="flex-row">
                    <BranchChip label={p.branches} />
                  </View>
                ) : (
                  ''
                ),
                what: p.what,
                status: status(p),
              },
            }))}
            empty={empty}
          />
        </QueryView>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerClassName="w-full gap-3 px-4 pb-7 pt-2">
      <Text variant="small" tone="muted" className="font-medium">
        {scope}
      </Text>
      {filters}
      <QueryView pending={pending} error={error} onRetry={retry}>
        {rows.length === 0 ? (
          empty
        ) : (
          <Card padded={false}>
            {rows.map((p, index) => (
              <ListItem
                key={p.key}
                left={<Avatar name={p.name} size="sm" tone="soft" />}
                title={p.name}
                subtitle={`${role(p.kind)} · ${p.what}`}
                divider={index > 0}
                right={p.branches ? <BranchChip label={p.branches} /> : <View />}
                onPress={() => open(p)}
              />
            ))}
          </Card>
        )}
      </QueryView>
    </ScrollView>
  );
}
