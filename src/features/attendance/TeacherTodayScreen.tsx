import { router } from 'expo-router';
import {
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  FileCheck,
  Upload,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Banner, Button, EmptyState, ListItem, Text } from '@/components/ui';
import { useToGrade } from '@/features/assignments/queries';
import { ToGradeCard } from '@/features/assignments/ToGradeCard';
import { useSession } from '@/features/auth/SessionProvider';
import { DoubtsWaitingPanel } from '@/features/doubts/TeacherDoubtsScreen';
import {
  Eyebrow,
  greetingPart,
  MiniStat,
  PanelCard,
  SubjectSquare,
  TeacherPage,
  TwoColumns,
  useWide,
  WideStat,
  LinkText,
} from '@/features/teacher/parts';
import { useLecturesWithoutNotes } from '@/features/teacher/queries';
import { addDays, formatDayLong, formatDayShort, formatIstTime, todayIst } from '@/lib/dates';
import { AppError } from '@/lib/errors';
import { firstName } from '@/lib/names';
import { useFeature } from '@/lib/useFeature';
import type { BoardRow } from '@/services/attendanceApi';

import { useAttendanceWindow } from '@/features/policies/useTeacherPolicies';

import { useBoard, useDismissFailed, useOfflineQueue } from './queries';
import {
  LecturePanelRow,
  LectureRowCard,
  lectureName,
  NowCard,
  openDetail,
  openSheet,
  useCanMark,
  useSinceLine,
} from './TodayLectures';
import { todaySections } from './todaySections';

/**
 * A teacher's day (canvas T-Today, W-T-Today): counts, the lecture that
 * needs them now (attendance, or class notes once it has ended), the rest
 * of today, lectures of the last two days still to mark (when the centre's
 * attendance policy lets teachers mark, and within its window), answers to
 * grade and, on wide screens, doubts waiting.
 */
export function TeacherTodayScreen() {
  const { t } = useTranslation();
  const wide = useWide();
  const { state } = useSession();
  const teacherId = state.status === 'signedIn' ? state.user.userId : '';
  const name = state.status === 'signedIn' ? firstName(state.user.profile.fullName ?? '') : '';
  const [now] = useState(() => Date.now());
  const today = todayIst();
  const filter = { teacherId };
  const todays = useBoard(today, filter, teacherId !== '');
  const yesterday = useBoard(addDays(today, -1), filter, teacherId !== '');
  const dayBefore = useBoard(addDays(today, -2), filter, teacherId !== '');
  const queue = useOfflineQueue(teacherId, useFeature('offlineAttendance'));
  const dismiss = useDismissFailed(teacherId);
  const toGrade = useToGrade(true);
  const window = useAttendanceWindow();
  const canMark = useCanMark();
  const since = useSinceLine();

  const rows = todays.data ?? [];
  const live = rows.filter((row) => row.status === 'scheduled' && !row.onHoliday);
  const ended = live.filter((row) => Date.parse(row.endsAt) <= now);
  const notes = useLecturesWithoutNotes(ended.map((row) => row.lectureId));
  const grading = (toGrade.data ?? []).reduce((sum, row) => sum + row.waiting, 0);
  const waiting = new Set(queue.data?.pending.map((sheet) => sheet.lectureId));
  const failed = queue.data?.failed ?? [];

  const toMark = [...(dayBefore.data ?? []), ...(yesterday.data ?? [])].filter(
    (row) =>
      row.status === 'scheduled' &&
      !row.onHoliday &&
      !row.marked &&
      !waiting.has(row.lectureId) &&
      row.students > 0 &&
      window.allowed &&
      Date.parse(row.endsAt) + window.closesAfterMs > now,
  );

  // The lecture that needs them now: the latest started one whose
  // attendance is open and unsaved, else the latest ended one with no
  // class note.
  const started = live.filter((row) => Date.parse(row.startsAt) <= now).reverse();
  const markNow = started.find(
    (row) => canMark(row, now) && !row.marked && !waiting.has(row.lectureId),
  );
  const notesNow = markNow
    ? undefined
    : [...ended].reverse().find((row) => notes.missing.has(row.lectureId));
  const focus = markNow ?? notesNow ?? null;
  // A lecture that has started but not ended is on now, never done.
  const { onNow, later, done } = todaySections(rows, now, focus?.lectureId);
  const next = later.find((row) => row.status === 'scheduled' && !row.onHoliday);

  const greeting = t(`today.greeting.${greetingPart()}`, { name });
  const stats = {
    lectures: todays.data ? String(live.length) : '–',
    second: window.allowed
      ? yesterday.data && dayBefore.data
        ? String(toMark.length + (markNow ? 1 : 0))
        : '–'
      : notes.ready
        ? String(notes.missing.size)
        : '–',
    grading: toGrade.data ? String(grading) : '–',
  };
  const secondLabel = window.allowed ? t('today.stats.toMark') : t('today.stats.notes');

  const banner =
    failed.length > 0 ? (
      <Banner
        tone="warning"
        message={failed
          .map((sheet) =>
            t('today.notSent', {
              lecture: sheet.label,
              reason: t(new AppError(sheet.code).messageKey),
            }),
          )
          .join('\n')}
        actionLabel={t('today.dismiss')}
        onAction={() => dismiss.mutate()}
      />
    ) : null;

  const focusTitle = markNow ? t('today.markNow') : t('today.notesNow');

  if (wide) {
    return (
      <TeacherPage>
        <View>
          <Text variant="page" accessibilityRole="header">
            {greeting}
          </Text>
          <Text variant="small" tone="muted" className="mt-0.5">
            {formatDayLong(today)}
          </Text>
        </View>
        <View className="flex-row gap-4">
          <WideStat
            icon={CalendarDays}
            tone="b"
            value={stats.lectures}
            label={t('today.stats.lectures')}
            sub={next ? t('today.nextAt', { time: formatIstTime(next.startsAt) }) : undefined}
          />
          <WideStat
            icon={ClipboardCheck}
            tone="a"
            value={stats.second}
            label={secondLabel}
            sub={focus ? `${lectureName(focus)} · ${since(focus, now)}` : undefined}
          />
          <WideStat
            icon={FileCheck}
            tone="p"
            value={stats.grading}
            label={t('today.stats.toGrade')}
            sub={
              toGrade.data && toGrade.data.length > 0
                ? toGrade.data
                    .slice(0, 2)
                    .map((row) => row.title)
                    .join(', ')
                : undefined
            }
          />
        </View>
        {banner}
        <QueryView
          pending={todays.isPending}
          error={todays.isError}
          onRetry={() => void todays.refetch()}
        >
          <TwoColumns
            main={
              <>
                {focus ? (
                  <PanelCard title={focusTitle}>
                    <ListItem
                      left={<SubjectSquare name={focus.subjectName} />}
                      title={`${formatIstTime(focus.startsAt)} · ${lectureName(focus)}`}
                      subtitle={since(focus, now)}
                      onPress={() => void openDetail(focus.lectureId)}
                      right={<FocusButton row={focus} mark={Boolean(markNow)} />}
                    />
                  </PanelCard>
                ) : null}
                {rows.length === 0 ? (
                  <EmptyState icon={CalendarCheck} message={t('today.none')} />
                ) : null}
                {onNow.length > 0 ? (
                  <PanelCard title={t('today.onNow')}>
                    {onNow.map((row, index) => (
                      <LecturePanelRow
                        key={row.lectureId}
                        row={row}
                        now={now}
                        divider={index > 0}
                        waiting={waiting.has(row.lectureId)}
                      />
                    ))}
                  </PanelCard>
                ) : null}
                {later.length > 0 ? (
                  <PanelCard
                    title={t('today.next')}
                    right={
                      <LinkText
                        label={t('today.week')}
                        onPress={() => router.push('/teacher/timetable')}
                      />
                    }
                  >
                    {later.map((row, index) => (
                      <LecturePanelRow
                        key={row.lectureId}
                        row={row}
                        now={now}
                        divider={index > 0}
                      />
                    ))}
                  </PanelCard>
                ) : null}
                {done.length > 0 ? (
                  <PanelCard title={t('today.done')}>
                    {done.map((row, index) => (
                      <LecturePanelRow
                        key={row.lectureId}
                        row={row}
                        now={now}
                        divider={index > 0}
                        waiting={waiting.has(row.lectureId)}
                      />
                    ))}
                  </PanelCard>
                ) : null}
                {toMark.length > 0 ? (
                  <PanelCard title={t('today.toMark')}>
                    {toMark.map((row, index) => (
                      <LecturePanelRow
                        key={row.lectureId}
                        row={row}
                        now={now}
                        divider={index > 0}
                      />
                    ))}
                  </PanelCard>
                ) : null}
              </>
            }
            side={
              <>
                <DoubtsWaitingPanel />
                <ToGradeCard />
              </>
            }
          />
        </QueryView>
      </TeacherPage>
    );
  }

  return (
    <TeacherPage>
      <Text variant="caption" tone="muted">
        {`${greeting} · ${formatDayShort(today)}`}
      </Text>
      <View className="flex-row gap-3">
        <MiniStat
          icon={CalendarDays}
          tone="b"
          value={stats.lectures}
          label={t('today.stats.lectures')}
        />
        <MiniStat icon={ClipboardCheck} tone="a" value={stats.second} label={secondLabel} />
        <MiniStat
          icon={FileCheck}
          tone="p"
          value={stats.grading}
          label={t('today.stats.toGrade')}
        />
      </View>
      {banner}
      <QueryView
        pending={todays.isPending}
        error={todays.isError}
        onRetry={() => void todays.refetch()}
      >
        {rows.length === 0 ? (
          <EmptyState icon={CalendarCheck} message={t('today.none')} />
        ) : (
          <>
            {focus ? (
              <>
                <Eyebrow title={focusTitle} />
                <NowCard row={focus} now={now} action={markNow ? 'mark' : 'notes'} />
              </>
            ) : null}
            {onNow.length > 0 ? <Eyebrow title={t('today.onNow')} /> : null}
            {onNow.map((row) => (
              <LectureRowCard
                key={row.lectureId}
                row={row}
                now={now}
                waiting={waiting.has(row.lectureId)}
              />
            ))}
            {later.length > 0 ? <Eyebrow title={t('today.later')} /> : null}
            {later.map((row) => (
              <LectureRowCard key={row.lectureId} row={row} now={now} />
            ))}
            {done.length > 0 ? <Eyebrow title={t('today.done')} /> : null}
            {done.map((row) => (
              <LectureRowCard
                key={row.lectureId}
                row={row}
                now={now}
                waiting={waiting.has(row.lectureId)}
              />
            ))}
          </>
        )}
      </QueryView>
      {toMark.length > 0 ? (
        <>
          <Eyebrow title={t('today.toMark')} />
          <Text variant="small" tone="muted" className="mx-0.5">
            {window.hours !== null
              ? t('today.toMarkHint', { count: window.hours })
              : t('today.toMarkHintAnyTime')}
          </Text>
          {toMark.map((row) => (
            <LectureRowCard key={row.lectureId} row={row} now={now} showDay />
          ))}
        </>
      ) : null}
      <ToGradeCard />
    </TeacherPage>
  );
}

/** The main action on the web "now" row: mark attendance or add class notes. */
function FocusButton({ row, mark }: { row: BoardRow; mark: boolean }) {
  const { t } = useTranslation();
  return mark ? (
    <Button
      label={t('today.mark')}
      size="sm"
      icon={ClipboardCheck}
      onPress={() => void openSheet(row.lectureId)}
    />
  ) : (
    <Button
      label={t('today.addNotesShort')}
      size="sm"
      icon={Upload}
      onPress={() => void openDetail(row.lectureId)}
    />
  );
}
