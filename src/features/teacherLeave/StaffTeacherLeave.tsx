import { ArrowLeft, CalendarOff, Check, UserRoundCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  Heading,
  ListItem,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { LeaveStatusLabel } from '@/features/leave/status';
import { Eyebrow, SubjectSquare } from '@/features/office';
import { formatDateRange, formatDayShort, formatIstTime, formatMoment, istDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { LeaveLectureRow, StaffTeacherLeave as Leave } from '@/services/teacherLeaveApi';

import {
  useDecideTeacherLeave,
  useLeaveLectures,
  useRemoveSubstitute,
  useSetSubstitute,
  useSubstituteOptions,
  useTeacherLeaves,
} from './queries';

/**
 * Office leave requests → Teachers (canvas A-TeacherLeave,
 * W-A-TeacherLeave): teachers' leaves of the branch, waiting or decided
 * (`open`). Phones show each leave with its lectures in place of the
 * list; wide screens show the list (340) beside the open leave. Each
 * lecture can get a substitute (free subject teachers listed first) or
 * lose one; Approve says how many lectures are covered.
 */
export function StaffTeacherLeave({
  branchId,
  canDecide,
  open = true,
  initialId,
}: {
  branchId: string | null;
  canDecide: boolean;
  open?: boolean;
  initialId?: string;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const [selected, setSelected] = useState<string | null>(initialId ?? null);
  const list = useTeacherLeaves(branchId, open);
  const rows = list.data ?? [];
  const current = rows.find((row) => row.id === selected) ?? (wide ? (rows[0] ?? null) : null);

  const listView =
    rows.length === 0 ? (
      <EmptyState
        icon={CalendarOff}
        message={open ? t('teacherLeave.staff.noneOpen') : t('teacherLeave.staff.noneDecided')}
      />
    ) : (
      <Card padded={false} className={wide ? 'w-console-list' : undefined}>
        {rows.map((row, index) => (
          <ListItem
            key={row.id}
            left={<Avatar name={row.fullName} size="sm" tone="soft" />}
            title={row.fullName}
            subtitle={[
              formatDateRange(row.fromDate, row.toDate),
              row.needsSubstitute > 0
                ? t('teacherLeave.staff.needCount', { count: row.needsSubstitute })
                : t('teacherLeave.staff.lectureCount', { count: row.lectures }),
            ].join(' · ')}
            right={<LeaveStatusLabel status={row.status} />}
            onPress={() => setSelected(row.id)}
            divider={index > 0}
            className={row.id === current?.id && wide ? 'bg-accent-soft' : undefined}
          />
        ))}
      </Card>
    );

  const detail = current ? (
    <LeaveDetail key={current.id} leave={current} branchId={branchId} canDecide={canDecide} />
  ) : null;

  return (
    <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
      {wide ? (
        <View className="flex-row items-start gap-4.5">
          {listView}
          <View className="min-w-0 flex-1">{detail}</View>
        </View>
      ) : current ? (
        <View className="gap-3">
          <View className="flex-row">
            <Button
              label={t('leaveRequests.backToList')}
              icon={ArrowLeft}
              variant="ghost"
              size="sm"
              onPress={() => setSelected(null)}
            />
          </View>
          {detail}
        </View>
      ) : (
        listView
      )}
    </QueryView>
  );
}

function LeaveDetail({
  leave,
  branchId,
  canDecide,
}: {
  leave: Leave;
  branchId: string | null;
  canDecide: boolean;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const toast = useToast();
  const decide = useDecideTeacherLeave();
  const lectures = useLeaveLectures(leave.id, branchId);
  const error = useSaveError(decide.error);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const showLectures = leave.status === 'pending' || leave.status === 'approved';
  // Only lectures still to come need a substitute: over or cancelled ones
  // are left out of the count (R3L-6).
  const rows = needingCover(lectures.data ?? []);
  const covered = rows.filter((row) => row.teacherId !== leave.teacherId).length;

  const send = (approve: boolean) => {
    if (!approve && !note.trim()) {
      setNoteError(t('teacherLeave.staff.noteNeeded'));
      return;
    }
    setNoteError(null);
    decide.mutate(
      { id: leave.id, approve, note: note.trim() },
      {
        onSuccess: () =>
          toast.show(
            approve ? t('teacherLeave.staff.approved') : t('teacherLeave.staff.rejected'),
            'success',
          ),
      },
    );
  };

  const deciding = leave.status === 'pending' && canDecide;

  return (
    <View className="gap-3 tablet:gap-4">
      <Card className="gap-2.5">
        <View className="flex-row items-center gap-3">
          <Avatar name={leave.fullName} size="sm" />
          <View className="min-w-0 flex-1">
            {wide ? (
              <Heading variant="heading">{leave.fullName}</Heading>
            ) : (
              <Text variant="bodyStrong">{leave.fullName}</Text>
            )}
            <Text variant="caption" tone="muted">
              {t('leaveRequests.asked', { when: formatMoment(leave.createdAt) })}
            </Text>
          </View>
          <LeaveStatusLabel status={leave.status} />
        </View>
        <View>
          <Text variant="bodyStrong">{formatDateRange(leave.fromDate, leave.toDate)}</Text>
          <Text variant="small" tone="secondary">
            {[leave.reason, t('teacherLeave.staff.lectureCount', { count: leave.lectures })].join(
              ' · ',
            )}
          </Text>
        </View>
        {leave.decisionNote ? (
          <Text variant="small" tone="secondary">
            {t('teacherLeave.note', { note: leave.decisionNote })}
          </Text>
        ) : null}
        {leave.decidedAt ? (
          <Text variant="small" tone="muted">
            {t('leaveRequests.decidedBy', {
              name: leave.decidedByName ?? t('leaveRequests.someone'),
              when: formatMoment(leave.decidedAt),
            })}
          </Text>
        ) : null}
        {leave.status === 'pending' && !canDecide ? (
          <Text variant="small" tone="secondary">
            {t('leaveRequests.readOnly')}
          </Text>
        ) : null}
      </Card>
      {showLectures ? (
        <LeaveLectures leave={leave} branchId={branchId} canEdit={canDecide} />
      ) : null}
      {deciding ? (
        <View className="gap-3">
          <TextField
            label={t('teacherLeave.staff.noteLabel')}
            hint={t('teacherLeave.staff.noteHint')}
            value={note}
            onChangeText={setNote}
            maxLength={300}
            multiline
            error={noteError ?? undefined}
          />
          {error ? (
            <Text tone="error" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View className="flex-row justify-end gap-2.5">
            <Button
              label={t('leaveRequests.reject')}
              variant="outline"
              loading={decide.isPending && decide.variables?.approve === false}
              disabled={decide.isPending}
              onPress={() => send(false)}
            />
            <Button
              label={
                rows.length
                  ? t('teacherLeave.staff.approveCovered', { covered, count: rows.length })
                  : t('leaveRequests.approve')
              }
              accessibilityLabel={t('leaveRequests.approve')}
              icon={Check}
              className={wide ? undefined : 'flex-1'}
              loading={decide.isPending && decide.variables?.approve === true}
              disabled={decide.isPending}
              onPress={() => send(true)}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

function LeaveLectures({
  leave,
  branchId,
  canEdit,
}: {
  leave: Leave;
  branchId: string | null;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const lectures = useLeaveLectures(leave.id, branchId);
  // Lectures still to come first; over and cancelled ones after them.
  const all = lectures.data ?? [];
  const open = needingCover(all);
  const rows = [...open, ...all.filter((row) => !open.includes(row))];
  return (
    <View className="gap-2">
      <Eyebrow flush>
        {leave.status === 'pending' && canEdit && open.length > 0
          ? t('teacherLeave.staff.pickEach')
          : t('teacherLeave.staff.lectures')}
      </Eyebrow>
      <QueryView
        pending={lectures.isPending}
        error={lectures.isError}
        onRetry={() => void lectures.refetch()}
      >
        {rows.length === 0 ? (
          <Text tone="secondary">{t('teacherLeave.staff.noLectures')}</Text>
        ) : (
          <View className="gap-3">
            {rows.map((row) => (
              <LectureRow
                key={row.lectureId}
                row={row}
                onLeaveTeacher={leave.teacherId}
                canEdit={canEdit}
              />
            ))}
          </View>
        )}
      </QueryView>
    </View>
  );
}

function LectureRow({
  row,
  onLeaveTeacher,
  canEdit,
}: {
  row: LeaveLectureRow;
  onLeaveTeacher: string;
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const remove = useRemoveSubstitute();
  const [picking, setPicking] = useState(false);
  const hasSubstitute = row.teacherId !== onLeaveTeacher;
  const open = row.status === 'scheduled' && !row.started;
  const when = `${formatDayShort(istDate(row.startsAt))} · ${formatIstTime(row.startsAt)}`;

  return (
    <Card className="gap-2.5">
      <View className="flex-row flex-wrap items-center gap-3">
        <SubjectSquare name={row.subjectName} />
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong">{`${when} · ${row.subjectName}`}</Text>
          <Text variant="caption" tone="muted">
            {[row.batchName, row.roomName ?? t('timetable.online')].join(' · ')}
          </Text>
        </View>
        {row.status === 'cancelled' ? (
          <StatusLabel status="cancelled" />
        ) : hasSubstitute ? (
          <StatusLabel
            status="approved"
            label={t('teacherLeave.staff.substitute', { name: row.teacherName })}
          />
        ) : row.started ? (
          <StatusLabel status="cancelled" label={t('teacherLeave.staff.over')} />
        ) : (
          <StatusLabel status="needsSubstitute" label={t('teacherLeave.staff.needs')} />
        )}
      </View>
      {canEdit && open ? (
        picking ? (
          <SubstitutePicker lectureId={row.lectureId} onDone={() => setPicking(false)} />
        ) : (
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={hasSubstitute ? t('teacherLeave.staff.change') : t('teacherLeave.staff.pick')}
              icon={UserRoundCheck}
              variant="secondary"
              onPress={() => setPicking(true)}
            />
            {hasSubstitute ? (
              <Button
                label={t('teacherLeave.staff.remove')}
                variant="ghost"
                loading={remove.isPending}
                onPress={() =>
                  remove.mutate(row.lectureId, {
                    onSuccess: () => toast.show(t('teacherLeave.staff.removed'), 'success'),
                    onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
                  })
                }
              />
            ) : null}
          </View>
        )
      ) : null}
    </Card>
  );
}

function SubstitutePicker({ lectureId, onDone }: { lectureId: string; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const options = useSubstituteOptions(lectureId);
  const set = useSetSubstitute();
  const rows = options.data ?? [];

  return (
    <View className="gap-2">
      <Text variant="small" tone="secondary">
        {t('teacherLeave.staff.pickHint')}
      </Text>
      <QueryView
        pending={options.isPending}
        error={options.isError}
        onRetry={() => void options.refetch()}
      >
        {rows.length === 0 ? (
          <Text tone="secondary">{t('teacherLeave.staff.noTeachers')}</Text>
        ) : (
          <Card padded={false} className="gap-0">
            {rows.map((option, index) => {
              const unavailable = option.busy || option.onLeave;
              return (
                <ListItem
                  key={option.teacherId}
                  title={option.fullName}
                  subtitle={
                    option.onLeave
                      ? t('teacherLeave.staff.onLeave')
                      : option.busy
                        ? t('teacherLeave.staff.busy')
                        : option.teachesSubject
                          ? t('teacherLeave.staff.teaches')
                          : t('teacherLeave.staff.free')
                  }
                  onPress={
                    unavailable || set.isPending
                      ? undefined
                      : () =>
                          set.mutate(
                            { lectureId, teacherId: option.teacherId },
                            {
                              onSuccess: () => {
                                toast.show(
                                  t('teacherLeave.staff.set', { name: option.fullName }),
                                  'success',
                                );
                                onDone();
                              },
                              onError: (error) =>
                                toast.show(t(toAppError(error).messageKey), 'error'),
                            },
                          )
                  }
                  className={index < rows.length - 1 ? 'border-b border-default' : undefined}
                />
              );
            })}
          </Card>
        )}
      </QueryView>
      <View className="flex-row">
        <Button label={t('setup.cancel')} variant="ghost" onPress={onDone} />
      </View>
    </View>
  );
}

/** The leave's lectures that still need a substitute: scheduled, not started. */
export function needingCover(rows: LeaveLectureRow[]): LeaveLectureRow[] {
  return rows.filter((row) => row.status === 'scheduled' && !row.started);
}
