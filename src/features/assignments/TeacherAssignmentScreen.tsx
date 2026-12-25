import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Pencil, Trash2, X } from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { FileViewer } from '@/components/files/FileViewer';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Icon,
  ListItem,
  Segmented,
  StatusLabel,
  Text,
  useToast,
  type CardTone,
} from '@/components/ui';
import { BackRow, PanelCard, TeacherPage, TwoColumns, useWide } from '@/features/teacher/parts';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import type { AssignmentDetail, QueueRow } from '@/services/assignmentsApi';

import { AssignmentEditor, closeNote, dueWhen } from './AssignmentsTab';
import { useAssignment, useDeleteAssignment, useGradingQueue, useSettleAtDue } from './queries';
import { formatMarks } from './schema';
import { TeacherGradePanel, turnedInAt } from './TeacherGradePanel';

type Tab = 'toGrade' | 'graded' | 'missing';

const waitingRow = (row: QueueRow) => row.submissionId !== null && row.marks === null;

/**
 * One of the teacher's assignments (canvas T-Submissions, T-Grade,
 * W-T-Submissions, W-T-Grade): counts, the answers by To grade / Graded /
 * Missing, and grading one answer with Save and next. The assignment's
 * details and Change sit with it (the editor opens in place).
 */
export function TeacherAssignmentScreen() {
  const { t } = useTranslation();
  const wide = useWide();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const assignment = useAssignment(id);
  const data = assignment.data;
  const [editing, setEditing] = useState(false);
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (data)
      router.replace({
        pathname: '/teacher/classes/[batchId]/[subjectId]',
        params: { batchId: data.batchId, subjectId: data.subjectId },
      });
    else router.replace('/teacher/classes');
  };

  return (
    <TeacherPage>
      <BackRow
        title={data?.title ?? t('content.teacher.assignments')}
        sub={
          data
            ? `${data.batchName} · ${t('assignments.due', { when: dueWhen(data.dueAt) })}`
            : undefined
        }
        onBack={goBack}
      />
      <QueryView
        pending={assignment.isPending}
        error={assignment.isError}
        onRetry={() => void assignment.refetch()}
      >
        {data ? (
          editing ? (
            <View className="w-full max-w-reading">
              <AssignmentEditor
                target={{
                  branchId: data.branchId,
                  batchId: data.batchId,
                  subjectId: data.subjectId,
                }}
                row={{ ...data, fileName: null, fileSize: null }}
                onDone={() => {
                  setEditing(false);
                  void assignment.refetch();
                }}
              />
            </View>
          ) : (
            <Answers
              assignment={data}
              wide={wide}
              onEdit={data.canEdit ? () => setEditing(true) : undefined}
              onDeleted={goBack}
            />
          )
        ) : (
          <EmptyState icon={X} message={t('assignments.teacher.notFound')} />
        )}
      </QueryView>
    </TeacherPage>
  );
}

function Answers({
  assignment,
  wide,
  onEdit,
  onDeleted,
}: {
  assignment: AssignmentDetail;
  wide: boolean;
  onEdit?: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const queue = useGradingQueue(assignment.id, true);
  useSettleAtDue(assignment, true);
  const [tab, setTab] = useState<Tab>('toGrade');
  const [openId, setOpenId] = useState<string | null>(null);
  const rows = queue.data ?? [];
  const submitted = rows.filter((row) => row.submissionId);
  const graded = submitted.filter((row) => row.marks !== null);
  const waiting = rows.filter(waitingRow);
  const missing = rows.filter((row) => !row.submissionId);
  const shown = tab === 'toGrade' ? waiting : tab === 'graded' ? graded : missing;
  const open = rows.find((row) => row.studentId === openId && row.submissionId) ?? null;

  /** The next answer still waiting after this student, if any. */
  const nextWaiting = (after: string) => {
    const index = waiting.findIndex((row) => row.studentId === after);
    return waiting[index + 1] ?? waiting.find((row) => row.studentId !== after) ?? null;
  };
  const previous = (of: string) => {
    const list = tab === 'graded' ? graded : waiting;
    const index = list.findIndex((row) => row.studentId === of);
    return index > 0 ? list[index - 1] : undefined;
  };

  const tabs = (
    <Segmented
      label={t('assignments.teacher.show')}
      options={[
        { value: 'toGrade', label: t('assignments.teacher.toGradeTab', { count: waiting.length }) },
        { value: 'graded', label: t('assignments.teacher.gradedTab') },
        { value: 'missing', label: t('assignments.teacher.missingTab') },
      ]}
      value={tab}
      onChange={(next) => {
        setTab(next);
        setOpenId(null);
      }}
    />
  );
  const counts = (
    <Text variant="small" tone="muted">
      {t('assignments.counts', {
        submitted: submitted.length,
        students: rows.length,
        graded: graded.length,
      })}
    </Text>
  );
  const list =
    shown.length === 0 ? (
      <Card>
        <Text variant="small" tone="muted">
          {t(`assignments.teacher.none.${tab}`)}
        </Text>
      </Card>
    ) : (
      <Card padded={false}>
        {shown.map((row, index) => (
          <AnswerRow
            key={row.studentId}
            row={row}
            max={assignment.maxMarks}
            divider={index > 0}
            selected={wide && row.studentId === open?.studentId}
            onPress={row.submissionId ? () => setOpenId(row.studentId) : undefined}
          />
        ))}
      </Card>
    );
  const grade = open ? (
    <TeacherGradePanel
      key={open.studentId}
      row={open}
      maxMarks={assignment.maxMarks}
      canGrade={assignment.canGrade}
      wide={wide}
      onPrevious={
        previous(open.studentId)
          ? () => setOpenId(previous(open.studentId)?.studentId ?? null)
          : undefined
      }
      onSaved={() => setOpenId(nextWaiting(open.studentId)?.studentId ?? null)}
    />
  ) : null;

  const stats = (
    <View className="flex-row gap-3 tablet:gap-3.5">
      <Count
        tone={wide ? 'info' : 'default'}
        value={submitted.length}
        label={t('assignments.teacher.turnedIn')}
      />
      <Count
        tone={wide ? 'success' : 'default'}
        value={graded.length}
        label={t('assignments.teacher.graded')}
      />
      {wide ? (
        <Count tone="accentSoft" value={waiting.length} label={t('assignments.teacher.toGrade')} />
      ) : null}
      <Count
        tone={wide ? 'subtle' : 'default'}
        value={missing.length}
        label={t('assignments.teacher.missing')}
      />
    </View>
  );

  return (
    <QueryView pending={queue.isPending} error={queue.isError} onRetry={() => void queue.refetch()}>
      {wide ? (
        open ? (
          <View className="flex-row items-start gap-4.5">
            <View className="w-console-list gap-2.5">
              {tabs}
              {list}
            </View>
            <View className="min-w-0 flex-1">{grade}</View>
          </View>
        ) : (
          <>
            {stats}
            <TwoColumns
              main={
                <PanelCard title={t('assignments.answers')} right={counts}>
                  <View className="px-4 pb-3">{tabs}</View>
                  {shown.length === 0 ? (
                    <Text variant="small" tone="muted" className="px-4 pb-4">
                      {t(`assignments.teacher.none.${tab}`)}
                    </Text>
                  ) : (
                    shown.map((row) => (
                      <AnswerRow
                        key={row.studentId}
                        row={row}
                        max={assignment.maxMarks}
                        divider
                        selected={false}
                        onPress={row.submissionId ? () => setOpenId(row.studentId) : undefined}
                        withTime
                      />
                    ))
                  )}
                </PanelCard>
              }
              side={
                <Details
                  assignment={assignment}
                  wide={wide}
                  onEdit={onEdit}
                  onDeleted={onDeleted}
                />
              }
            />
          </>
        )
      ) : open ? (
        grade
      ) : (
        <>
          {stats}
          {tabs}
          {counts}
          {list}
          <Details assignment={assignment} wide={wide} onEdit={onEdit} onDeleted={onDeleted} />
        </>
      )}
    </QueryView>
  );
}

/** Canvas count tile (.grid3 .card on phones, tinted .g4 cards on the web). */
function Count({ value, label, tone }: { value: number; label: string; tone: CardTone }) {
  return (
    <Card
      tone={tone}
      padded={false}
      accessible
      accessibilityLabel={`${label}: ${value}`}
      className="min-w-0 flex-1 gap-0.5 p-3 tablet:p-4"
    >
      <Text variant="title" numeric className="font-bold tablet:text-page">
        {String(value)}
      </Text>
      <Text variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </Text>
    </Card>
  );
}

/** Who, when (or marks / not turned in), opening the answer when there is one. */
const AnswerRow = memo(function AnswerRow({
  row,
  max,
  divider,
  selected,
  onPress,
  withTime = false,
}: {
  row: QueueRow;
  max: number;
  divider: boolean;
  selected: boolean;
  onPress?: () => void;
  withTime?: boolean;
}) {
  const { t } = useTranslation();
  const status =
    row.marks !== null ? (
      <StatusLabel status="approved" label={`${formatMarks(row.marks)} / ${max}`} />
    ) : !row.submissionId ? (
      <StatusLabel status="cancelled" label={t('assignments.status.notSubmitted')} />
    ) : row.late ? (
      <StatusLabel status="late" label={t('assignments.status.waitingLate')} />
    ) : (
      <StatusLabel status="pending" label={t('assignments.status.waiting')} />
    );
  const when = row.submittedAt ? turnedInAt(row.submittedAt) : row.admissionNo;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={row.fullName}
      aria-selected={selected}
      disabled={!onPress}
      onPress={onPress}
      className={cn(
        'min-h-14 flex-row items-center gap-3 px-4 py-3',
        divider && 'border-t border-default',
        selected ? 'bg-accent-soft' : onPress && 'hover:bg-subtle active:bg-subtle',
      )}
    >
      <Avatar name={row.fullName} size="sm" tone="soft" />
      <View className="min-w-0 flex-1">
        <Text variant="bodyStrong" numberOfLines={1}>
          {row.fullName}
        </Text>
        <Text variant="small" tone="muted" numberOfLines={1}>
          {withTime || row.marks === null ? when : row.admissionNo}
          {row.late && row.submittedAt ? ` · ${t('assignments.late').toLowerCase()}` : ''}
        </Text>
      </View>
      {status}
      {onPress && !withTime ? <Icon icon={ChevronRight} size={20} tone="muted" /> : null}
    </Pressable>
  );
});

/**
 * The assignment itself (canvas W-T-Submissions side card) and the Actions
 * rows: Edit opens the editor in place; Delete asks first (canvas sheet
 * "Delete Worksheet 4?") and goes back once it is gone.
 */
function Details({
  assignment,
  wide,
  onEdit,
  onDeleted,
}: {
  assignment: AssignmentDetail;
  wide: boolean;
  onEdit?: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const remove = useDeleteAssignment();
  const [asking, setAsking] = useState(false);
  const note = closeNote(assignment, t);
  return (
    <>
      <Card className="gap-3.5">
        <View className="gap-1">
          <Text variant="heading">{assignment.title}</Text>
          <Text variant="small" tone="muted">
            {[
              t('assignments.due', { when: dueWhen(assignment.dueAt) }),
              t('assignments.outOf', { max: assignment.maxMarks }).toLowerCase(),
              `${assignment.batchName} ${assignment.subjectName}`,
            ].join(' · ')}
          </Text>
          {note ? (
            <Text variant="small" tone="muted">
              {note}
            </Text>
          ) : null}
        </View>
        {assignment.instructions ? <Text>{assignment.instructions}</Text> : null}
        {assignment.fileId ? (
          <FileViewer fileId={assignment.fileId} label={t('assignments.worksheet')} />
        ) : null}
      </Card>
      {onEdit ? (
        <PanelCard title={wide ? t('assignments.teacher.actions') : undefined}>
          <ListItem
            icon={Pencil}
            iconTone={wide ? 'r' : 'n'}
            title={t('assignments.teacher.editTitle')}
            subtitle={t('assignments.teacher.editSub')}
            onPress={onEdit}
          />
          <ListItem
            divider
            icon={Trash2}
            iconTone="r"
            title={t('assignments.teacher.deleteTitle')}
            subtitle={t('assignments.teacher.deleteSub')}
            onPress={() => setAsking(true)}
          />
          {asking ? (
            <View accessibilityRole="alert" className="gap-2.5 border-t border-default px-4 py-3">
              <Text variant="heading">
                {t('assignments.deleteConfirm', { title: assignment.title })}
              </Text>
              <View className="flex-row gap-2.5">
                <Button
                  label={t('assignments.teacher.keep')}
                  variant="outline"
                  className="flex-1"
                  onPress={() => setAsking(false)}
                />
                <Button
                  label={t('content.deleteYes')}
                  variant="destructive"
                  className="flex-1"
                  loading={remove.isPending}
                  onPress={() =>
                    remove.mutate(assignment.id, {
                      onSuccess: () => {
                        toast.show(t('content.deleted'));
                        onDeleted();
                      },
                      onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
                    })
                  }
                />
              </View>
            </View>
          ) : null}
        </PanelCard>
      ) : null}
    </>
  );
}
