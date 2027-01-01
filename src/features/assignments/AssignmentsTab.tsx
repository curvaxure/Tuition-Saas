import type { TFunction } from 'i18next';
import { router } from 'expo-router';
import { ClipboardList, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import { Button, Card, EmptyState, ListItem, StatusLabel } from '@/components/ui';
import type { ContentSection } from '@/features/content/ContentHomeScreen';
import { CONTENT_FOLDER } from '@/features/content/ContentHomeScreen';
import { formatDate, formatIstTime, istDate } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import type { AssignmentRow } from '@/services/assignmentsApi';

import { useAssignments } from './queries';
import { formatMarks } from './schema';
import { AssignmentEditor } from './AssignmentEditor';

export { AssignmentEditor };

interface Target {
  branchId: string;
  batchId: string;
  subjectId: string;
}

/** "12 Dec 2026, 9:00 pm" (IST), for "Due …". */
export function dueWhen(dueAt: string): string {
  return `${formatDate(istDate(dueAt))}, ${formatIstTime(dueAt)}`;
}

/** True once no more turn-ins are taken. */
export function isClosed(row: Pick<AssignmentRow, 'closesAt'>, now = Date.now()): boolean {
  return row.closesAt !== null && now > Date.parse(row.closesAt);
}

/** The due time has come (answers after it are late). */
export function isPastDue(row: Pick<AssignmentRow, 'dueAt'>, now = Date.now()): boolean {
  return now >= Date.parse(row.dueAt);
}

/** "Closes 19 Dec 2026, 8:00 pm", "No late turn-ins" or null (late any time). */
export function closeNote(
  row: Pick<AssignmentRow, 'dueAt' | 'closesAt'>,
  t: TFunction,
): string | null {
  if (!row.closesAt) return null;
  if (Date.parse(row.closesAt) <= Date.parse(row.dueAt)) return t('assignments.lateRule.noneNote');
  return t('assignments.lateRule.closesNote', { when: dueWhen(row.closesAt) });
}

/** A student's own status on an assignment. */
export function MyStatus({
  row,
}: {
  row: Pick<AssignmentRow, 'mySubmittedAt' | 'myMarks' | 'maxMarks' | 'dueAt' | 'closesAt'>;
}) {
  const { t } = useTranslation();
  if (row.myMarks !== null)
    return (
      <StatusLabel
        status="approved"
        label={t('assignments.status.graded', {
          marks: formatMarks(row.myMarks),
          max: row.maxMarks,
        })}
      />
    );
  if (row.mySubmittedAt)
    return row.mySubmittedAt > row.dueAt ? (
      <StatusLabel status="late" label={t('assignments.status.submittedLate')} />
    ) : (
      <StatusLabel status="marked" label={t('assignments.status.submitted')} />
    );
  return (
    <StatusLabel
      status="notSubmitted"
      label={isClosed(row) ? t('assignments.status.closed') : t('assignments.status.notSubmitted')}
    />
  );
}

/** The Assignments tab of a subject page: list, and for posters add and change. */
export function AssignmentsTab({
  section,
  target,
  canPost,
}: {
  section: ContentSection;
  target: Target | null;
  canPost: boolean;
}) {
  const { t } = useTranslation();
  const list = useAssignments(target?.batchId ?? '', target?.subjectId ?? '');
  const [editing, setEditing] = useState<AssignmentRow | 'new' | null>(null);
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'pending'>('all');
  const all = list.data ?? [];
  // "Pending": staff see answers still to grade; students what they have not handed in.
  const pending = (row: AssignmentRow) =>
    section === 'student' ? row.mySubmittedAt === null : (row.submitted ?? 0) > (row.graded ?? 0);
  const rows = all.filter(
    (row) =>
      (show === 'all' || pending(row)) &&
      matchesText(query, [row.title, row.instructions, row.fileName, row.authorName]),
  );
  const open = (id: string) =>
    router.push({
      pathname: `/${section}/${CONTENT_FOLDER[section]}/assignment/[id]`,
      params: { id },
    } as never);

  return (
    <View className="w-full gap-3">
      {canPost && editing === null ? (
        <View className="flex-row">
          <Button
            label={t('assignments.add')}
            icon={Plus}
            variant="secondary"
            onPress={() => setEditing('new')}
          />
        </View>
      ) : null}
      {editing && target ? (
        <AssignmentEditor
          key={editing === 'new' ? 'new' : editing.id}
          target={target}
          row={editing === 'new' ? null : editing}
          onDone={() => setEditing(null)}
        />
      ) : null}
      {all.length > 1 ? (
        <ListSearch
          value={query}
          onChangeText={setQuery}
          hint={t('assignments.searchHint')}
          filter={
            <FilterButton
              title={t('assignments.show')}
              value={show}
              onChange={setShow}
              options={[
                { value: 'all' as const, label: t('common.all') },
                {
                  value: 'pending' as const,
                  label: t(
                    section === 'student' ? 'assignments.notHandedIn' : 'assignments.needsGrading',
                  ),
                },
              ]}
            />
          }
        />
      ) : null}
      <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
        {rows.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            message={t(all.length ? 'common.noMatch' : 'assignments.none')}
          />
        ) : (
          <Card padded={false} className="w-full max-w-reading gap-0">
            {rows.map((row, index) => (
              <View
                key={row.id}
                className={index < rows.length - 1 ? 'border-b border-default' : undefined}
              >
                <ListItem
                  icon={ClipboardList}
                  title={row.title}
                  subtitle={
                    section === 'student'
                      ? t('assignments.due', { when: dueWhen(row.dueAt) })
                      : `${t('assignments.due', { when: dueWhen(row.dueAt) })} · ${t(
                          'assignments.counts',
                          {
                            submitted: row.submitted ?? 0,
                            students: row.students ?? 0,
                            graded: row.graded ?? 0,
                          },
                        )}`
                  }
                  subtitleLines={2}
                  right={section === 'student' ? <MyStatus row={row} /> : undefined}
                  onPress={() => open(row.id)}
                />
                {row.canEdit && section !== 'student' ? (
                  <View className="flex-row px-4 pb-3">
                    <Button
                      label={t('assignments.edit')}
                      variant="ghost"
                      onPress={() => setEditing(row)}
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}
