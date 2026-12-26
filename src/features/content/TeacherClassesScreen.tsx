import { router } from 'expo-router';
import { BookOpen } from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Text as RNText, View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import { Card, EmptyState, Text } from '@/components/ui';
import { useToGrade } from '@/features/assignments/queries';
import { useBranches } from '@/features/shell/queries';
import { Eyebrow, SubjectSquare, TeacherPage, useWide } from '@/features/teacher/parts';
import { SUBJECT_GLYPH } from '@/features/teacher/subjectGlyph';
import { cn } from '@/lib/cn';
import type { ContentSubject } from '@/services/contentApi';
import { SUBJECT_INK, subjectColour, subjectKind } from '@/theme/subjects';

import { useContentSubjects, useLibrarySubjects } from './queries';
import { className, TeacherSubjectBody } from './TeacherSubjectBody';

const keyOf = (row: Pick<ContentSubject, 'batchId' | 'subjectId'>) =>
  `${row.batchId}:${row.subjectId}`;

/**
 * The teacher's Classes (canvas T-Classes, W-T-Classes): one card per batch
 * and subject in two columns, with how many answers wait for a grade, and
 * branch chips when they teach at more than one branch. Wide screens list
 * the classes beside the open class's content. When the centre lets
 * teachers see the whole library, the other batches of their branches
 * follow under "Other batches in your branch", read only.
 */
export function TeacherClassesScreen() {
  const { t } = useTranslation();
  const wide = useWide();
  const subjects = useContentSubjects(null, null);
  const library = useLibrarySubjects();
  const toGrade = useToGrade(true);
  const branches = useBranches();
  const [branch, setBranch] = useState<string>('all');
  const [openKey, setOpenKey] = useState<string | null>(null);
  const all = subjects.data ?? [];
  const branchIds = [...new Set(all.map((row) => row.branchId))];
  const rows = branch === 'all' ? all : all.filter((row) => row.branchId === branch);
  const libraryAll = library.data ?? [];
  const libraryRows =
    branch === 'all' ? libraryAll : libraryAll.filter((row) => row.branchId === branch);
  const waiting = (row: ContentSubject) =>
    (toGrade.data ?? [])
      .filter((g) => g.batchName === row.batchName && g.subjectName === row.subjectName)
      .reduce((sum, g) => sum + g.waiting, 0);
  const open = (row: ContentSubject) =>
    router.push({
      pathname: '/teacher/classes/[batchId]/[subjectId]',
      params: { batchId: row.batchId, subjectId: row.subjectId },
    });

  const chips =
    branchIds.length > 1 ? (
      <ChoiceChips
        label={t('content.teacher.branches')}
        oneLine
        options={[
          { value: 'all', label: t('content.teacher.allBranches') },
          ...branchIds.map((id) => ({
            value: id,
            label: branches.data?.find((b) => b.id === id)?.name ?? '…',
          })),
        ]}
        value={branch}
        onChange={setBranch}
      />
    ) : null;
  const empty = <EmptyState icon={BookOpen} message={t('content.home.teacherNone')} />;
  const libraryHead =
    libraryRows.length > 0 ? (
      <View className="gap-1">
        <Eyebrow title={t('content.teacher.otherBatches')} />
        <Text variant="small" tone="muted" className="mx-0.5">
          {t('content.teacher.otherBatchesNote')}
        </Text>
      </View>
    ) : null;

  if (wide) {
    const listed = [...rows, ...libraryRows];
    const selected = listed.find((row) => keyOf(row) === openKey) ?? listed[0] ?? null;
    return (
      <TeacherPage>
        <Text variant="small" tone="muted">
          {t('content.teacher.count', { count: all.length })}
        </Text>
        {chips}
        <QueryView
          pending={subjects.isPending}
          error={subjects.isError}
          onRetry={() => void subjects.refetch()}
        >
          {listed.length === 0 ? (
            empty
          ) : (
            <View className="flex-row items-start gap-4.5">
              <View className="w-console-list gap-3">
                {rows.length > 0 ? (
                  <Card padded={false}>
                    {rows.map((row, index) => (
                      <ClassRow
                        key={keyOf(row)}
                        row={row}
                        divider={index > 0}
                        selected={selected !== null && keyOf(row) === keyOf(selected)}
                        waiting={waiting(row)}
                        onPress={() => setOpenKey(keyOf(row))}
                      />
                    ))}
                  </Card>
                ) : (
                  empty
                )}
                {libraryHead}
                {libraryRows.length > 0 ? (
                  <Card padded={false}>
                    {libraryRows.map((row, index) => (
                      <ClassRow
                        key={keyOf(row)}
                        row={row}
                        divider={index > 0}
                        selected={selected !== null && keyOf(row) === keyOf(selected)}
                        waiting={0}
                        onPress={() => setOpenKey(keyOf(row))}
                      />
                    ))}
                  </Card>
                ) : null}
              </View>
              <View className="min-w-0 flex-1">
                {selected ? <TeacherSubjectBody key={keyOf(selected)} subject={selected} /> : null}
              </View>
            </View>
          )}
        </QueryView>
      </TeacherPage>
    );
  }

  return (
    <TeacherPage>
      {chips}
      <QueryView
        pending={subjects.isPending}
        error={subjects.isError}
        onRetry={() => void subjects.refetch()}
      >
        {rows.length === 0 ? (
          empty
        ) : (
          <View className="flex-row flex-wrap gap-3">
            {rows.map((row) => (
              <ClassCard
                key={keyOf(row)}
                row={row}
                waiting={waiting(row)}
                onPress={() => open(row)}
              />
            ))}
          </View>
        )}
        {libraryHead}
        {libraryRows.length > 0 ? (
          <View className="flex-row flex-wrap gap-3">
            {libraryRows.map((row) => (
              <ClassCard key={keyOf(row)} row={row} waiting={0} onPress={() => open(row)} />
            ))}
          </View>
        ) : null}
      </QueryView>
    </TeacherPage>
  );
}

/**
 * Canvas T-Classes card: a band in the subject colour with the batch in
 * 20 extra bold, a large faint picture and a white "5 to grade" pill; the
 * subject and what is inside under it.
 */
const ClassCard = memo(function ClassCard({
  row,
  waiting,
  onPress,
}: {
  row: ContentSubject;
  waiting: number;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const Glyph = SUBJECT_GLYPH[subjectKind(row.subjectName)];
  const detail = t(row.library ? 'content.teacher.libraryCardSub' : 'content.teacher.cardSub', {
    notes: row.notes + row.classNotes,
    recordings: row.recordings,
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${className(row)}. ${detail}${waiting > 0 ? `. ${t('content.teacher.toGrade', { count: waiting })}` : ''}`}
      onPress={onPress}
      className="grow basis-pair overflow-hidden rounded-card border border-default bg-surface hover:bg-subtle active:bg-subtle"
    >
      <View
        className="h-19 overflow-hidden p-3"
        style={{ backgroundColor: subjectColour(row.subjectName) }}
      >
        <RNText
          className="font-extrabold text-title"
          numberOfLines={1}
          style={{ color: SUBJECT_INK }}
        >
          {row.batchName}
        </RNText>
        <View
          pointerEvents="none"
          aria-hidden
          className="absolute -bottom-3.5 -right-1.5 opacity-30"
        >
          <Glyph size={72} color={SUBJECT_INK} strokeWidth={2} />
        </View>
        {waiting > 0 ? (
          <View className="absolute right-2.5 top-2.5 rounded-lg bg-surface px-2 py-0.5">
            <Text variant="caption" className="font-bold">
              {t('content.teacher.toGrade', { count: waiting })}
            </Text>
          </View>
        ) : null}
      </View>
      <View className="p-3">
        <Text variant="bodyStrong" className="font-bold" numberOfLines={1}>
          {row.subjectName}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
});

/** Canvas W-T-Classes list row: a 36 subject square, "9A · Maths"; the open one tinted. */
const ClassRow = memo(function ClassRow({
  row,
  divider,
  selected,
  waiting,
  onPress,
}: {
  row: ContentSubject;
  divider: boolean;
  selected: boolean;
  waiting: number;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={className(row)}
      aria-selected={selected}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-3',
        divider && 'border-t border-default',
        selected ? 'bg-accent-soft' : 'hover:bg-subtle active:bg-subtle',
      )}
    >
      <SubjectSquare name={row.subjectName} />
      <View className="min-w-0 flex-1">
        <Text variant="bodyStrong" numberOfLines={1}>
          {className(row)}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {waiting > 0
            ? t('content.teacher.toGrade', { count: waiting })
            : t(row.library ? 'content.teacher.libraryCardSub' : 'content.teacher.cardSub', {
                notes: row.notes + row.classNotes,
                recordings: row.recordings,
              })}
        </Text>
      </View>
    </Pressable>
  );
});
