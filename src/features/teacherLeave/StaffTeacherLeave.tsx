import { ArrowLeft, CalendarOff, Check, UserRoundCheck, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { ListSearch } from '@/components/listSearch';
import {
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
import { formatDateRange, formatDayShort, formatIstTime, formatMoment, istDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { matchesText } from '@/lib/search';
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

type Tab = 'open' | 'decided';

/**
 * Admin, Leave requests → Teachers: teachers' leaves of the branch,
 * waiting or decided. A leave opens its lectures in the branch; each can
 * get a substitute (free subject teachers listed first) or lose one.
 */
export function StaffTeacherLeave({
  branchId,
  canDecide,
  initialId,
}: {
  branchId: string | null;
  canDecide: boolean;
  initialId?: string;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const [tab, setTab] = useState<Tab>('open');
  const [selected, setSelected] = useState<string | null>(initialId ?? null);
  const [query, setQuery] = useState('');
  const list = useTeacherLeaves(branchId, tab === 'open');
  const all = list.data ?? [];
  const rows = all.filter((row) => matchesText(query, [row.fullName, row.username, row.reason]));
  const current = all.find((row) => row.id === selected) ?? null;
  const shownOnPhone = !wide && current !== null;

  const listView = (
    <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarOff}
          message={
            all.length
              ? t('common.noMatch')
              : tab === 'open'
                ? t('teacherLeave.staff.noneOpen')
                : t('teacherLeave.staff.noneDecided')
          }
        />
      ) : (
        <Card padded={false} className="gap-0">
          {rows.map((row, index) => (
            <ListItem
              key={row.id}
              title={row.fullName}
              subtitle={[
                formatDateRange(row.fromDate, row.toDate),
                row.needsSubstitute > 0
                  ? t('teacherLeave.staff.needCount', { count: row.needsSubstitute })
                  : t('teacherLeave.staff.lectureCount', { count: row.lectures }),
              ].join(' · ')}
              right={<LeaveStatusLabel status={row.status} />}
              onPress={() => setSelected(row.id)}
              className={[
                index < rows.length - 1 ? 'border-b border-default' : '',
                row.id === selected && wide ? 'bg-accent-soft' : '',
              ].join(' ')}
            />
          ))}
        </Card>
      )}
    </QueryView>
  );

  const detail = current ? (
    <LeaveDetail key={current.id} leave={current} branchId={branchId} canDecide={canDecide} />
  ) : null;

  return (
    <View className="w-full gap-4">
      {shownOnPhone ? (
        <View className="flex-row">
          <Button
            label={t('leaveRequests.backToList')}
            icon={ArrowLeft}
            variant="ghost"
            onPress={() => setSelected(null)}
          />
        </View>
      ) : (
        <>
          <ChoiceChips
            label={t('leaveRequests.show')}
            oneLine
            options={[
              { value: 'open' as const, label: t('leaveRequests.open') },
              { value: 'decided' as const, label: t('leaveRequests.decided') },
            ]}
            value={tab}
            onChange={(value) => {
              setTab(value);
              setSelected(null);
            }}
          />
          <ListSearch
            value={query}
            onChangeText={setQuery}
            hint={t('teacherLeave.staff.searchHint')}
          />
        </>
      )}
      {wide ? (
        <View className="w-full flex-row items-start gap-4">
          <View className="min-w-0 flex-1">{listView}</View>
          <View className="min-w-0 flex-1">
            {detail ??
              (rows.length > 0 ? <Text tone="secondary">{t('leaveRequests.pick')}</Text> : null)}
          </View>
        </View>
      ) : (
        (detail ?? listView)
      )}
    </View>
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
  const toast = useToast();
  const decide = useDecideTeacherLeave();
  const error = useSaveError(decide.error);
  const [note, setNote] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const showLectures = leave.status === 'pending' || leave.status === 'approved';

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

  return (
    <View className="gap-4">
      <Card className="gap-2">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Heading variant="heading">{leave.fullName}</Heading>
          <LeaveStatusLabel status={leave.status} />
        </View>
        <Text variant="bodyStrong">{formatDateRange(leave.fromDate, leave.toDate)}</Text>
        <Text tone="secondary">{leave.reason}</Text>
        {leave.decisionNote ? (
          <Text tone="secondary">{t('teacherLeave.note', { note: leave.decisionNote })}</Text>
        ) : null}
        {leave.decidedAt ? (
          <Text variant="small" tone="secondary">
            {t('leaveRequests.decidedBy', {
              name: leave.decidedByName ?? t('leaveRequests.someone'),
              when: formatMoment(leave.decidedAt),
            })}
          </Text>
        ) : null}
        {leave.status === 'pending' && canDecide ? (
          <View className="gap-3 pt-2">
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
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={t('leaveRequests.approve')}
                icon={Check}
                loading={decide.isPending && decide.variables?.approve === true}
                disabled={decide.isPending}
                onPress={() => send(true)}
              />
              <Button
                label={t('leaveRequests.reject')}
                icon={X}
                variant="danger"
                loading={decide.isPending && decide.variables?.approve === false}
                disabled={decide.isPending}
                onPress={() => send(false)}
              />
            </View>
          </View>
        ) : null}
        {leave.status === 'pending' && !canDecide ? (
          <Text tone="secondary">{t('leaveRequests.readOnly')}</Text>
        ) : null}
      </Card>
      {showLectures ? (
        <LeaveLectures leave={leave} branchId={branchId} canEdit={canDecide} />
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
  const rows = lectures.data ?? [];
  return (
    <View className="gap-2">
      <Heading variant="heading">{t('teacherLeave.staff.lectures')}</Heading>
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
    <Card className="gap-2">
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong">{`${when} · ${row.subjectName}`}</Text>
          <Text variant="small" tone="secondary">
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
        ) : row.started ? null : (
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
