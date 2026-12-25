import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, ClipboardCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import {
  Banner,
  Button,
  Card,
  DateField,
  EmptyState,
  Icon,
  IconButton,
  ListItem,
  StatusLabel,
  Text,
} from '@/components/ui';
import {
  DataTable,
  Eyebrow,
  OfficePage,
  PanelCard,
  SubjectSquare,
  type TableColumn,
} from '@/features/office';
import { useWorkingBranch } from '@/features/setup/parts';
import { addDays, formatIstTime, todayIst } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { BoardRow } from '@/services/attendanceApi';

import { useBoard } from './queries';

type View_ = 'all' | 'live' | 'earlier' | 'later';

const openSheet = (row: BoardRow) =>
  router.push({ pathname: '/staff/attendance/[id]', params: { id: row.lectureId } });

/**
 * Office staff attendance (canvas A-Attendance, W-A-Attendance): one day's
 * lectures of the working branch, refreshed every minute. Today: chips
 * for Live now, Earlier today and Later today; lectures running now are
 * cards on wide screens, the others a table. Tapping one opens its sheet.
 */
export function StaffAttendanceScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const { branchId, loading } = useWorkingBranch();
  const [day, setDay] = useState(todayIst());
  const [now] = useState(() => Date.now());
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'notMarked'>('all');
  const [view, setView] = useState<View_>('all');
  const board = useBoard(day, { branchId: branchId ?? undefined }, branchId !== null);
  const isToday = day === todayIst();

  const rows = board.data ?? [];
  const live = rows.filter((row) => row.status === 'scheduled' && !row.onHoliday);
  const started = live.filter((row) => Date.parse(row.startsAt) <= now);
  const marked = live.filter((row) => row.marked);
  const attended = marked.reduce((sum, row) => sum + row.present + row.late, 0);
  const counted = marked.reduce((sum, row) => sum + row.present + row.late + row.absent, 0);
  const when = (row: BoardRow): View_ =>
    Date.parse(row.endsAt) <= now ? 'earlier' : Date.parse(row.startsAt) <= now ? 'live' : 'later';
  const count = (v: View_) => rows.filter((row) => when(row) === v).length;
  const current: View_ = isToday ? view : 'all';
  const shown = rows.filter(
    (row) =>
      (current === 'all' || when(row) === current) &&
      (show === 'all' || (started.includes(row) && !row.marked)) &&
      matchesText(query, [row.subjectName, row.batchName, row.teacherName, row.roomName]),
  );

  return (
    <OfficePage>
      <View className="w-full max-w-reading flex-row items-end gap-2">
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('attendance.board.previous')}
          onPress={() => setDay(addDays(day, -1))}
        />
        <View className="min-w-0 flex-1">
          <DateField
            label={t('attendance.board.day')}
            value={day}
            onChange={(value) => value && setDay(value)}
          />
        </View>
        <IconButton
          icon={ChevronRight}
          accessibilityLabel={t('attendance.board.next')}
          onPress={() => setDay(addDays(day, 1))}
        />
        {isToday ? null : (
          <Button
            label={t('attendance.board.today')}
            variant="ghost"
            size="sm"
            onPress={() => setDay(todayIst())}
          />
        )}
      </View>
      {!loading && branchId === null ? (
        <Banner tone="info" message={t('attendance.board.pickBranch')} />
      ) : (
        <QueryView
          pending={loading || board.isPending}
          error={board.isError}
          onRetry={() => void board.refetch()}
        >
          {rows.length === 0 ? (
            <EmptyState icon={ClipboardCheck} message={t('attendance.board.none')} />
          ) : (
            <>
              {isToday ? (
                <ChoiceChips
                  label={t('attendance.board.show')}
                  oneLine
                  options={[
                    {
                      value: 'all' as const,
                      label: t('attendance.board.allDay', { count: rows.length }),
                    },
                    {
                      value: 'live' as const,
                      label: t('attendance.board.live', { count: count('live') }),
                    },
                    {
                      value: 'earlier' as const,
                      label: t('attendance.board.earlier', { count: count('earlier') }),
                    },
                    {
                      value: 'later' as const,
                      label: t('attendance.board.later', { count: count('later') }),
                    },
                  ]}
                  value={view}
                  onChange={setView}
                />
              ) : null}
              <View className="flex-row flex-wrap gap-x-3">
                <Text variant="small" className="font-semibold">
                  {t('attendance.board.markedCount', {
                    marked: marked.length,
                    count: started.length,
                  })}
                </Text>
                <Text variant="small" tone="muted">
                  {counted > 0
                    ? t('attendance.board.attended', {
                        percent: Math.round((attended / counted) * 100),
                        attended,
                        count: counted,
                      })
                    : t('attendance.board.noneMarked')}
                </Text>
              </View>
              <ListSearch
                value={query}
                onChangeText={setQuery}
                hint={t('attendance.board.searchHint')}
                filter={
                  <FilterButton
                    title={t('attendance.board.show')}
                    value={show}
                    onChange={setShow}
                    options={[
                      { value: 'all' as const, label: t('common.all') },
                      { value: 'notMarked' as const, label: t('attendance.board.stillToMark') },
                    ]}
                  />
                }
              />
              {shown.length === 0 ? (
                <EmptyState icon={ClipboardCheck} message={t('common.noMatch')} />
              ) : wide ? (
                <WideBoard rows={shown} now={now} running={current === 'live'} />
              ) : (
                <PhoneBoard
                  rows={shown}
                  now={now}
                  when={when}
                  grouped={isToday && current === 'all'}
                />
              )}
            </>
          )}
        </QueryView>
      )}
    </OfficePage>
  );
}

const span = (row: BoardRow) => `${formatIstTime(row.startsAt)} – ${formatIstTime(row.endsAt)}`;

/** Phone rows (A-Attendance): running ones "9A · Maths", the rest with their time first. */
function PhoneBoard({
  rows,
  now,
  when,
  grouped,
}: {
  rows: BoardRow[];
  now: number;
  when: (row: BoardRow) => View_;
  grouped: boolean;
}) {
  const { t } = useTranslation();
  const list = (items: BoardRow[]) => (
    <Card padded={false}>
      {items.map((row, index) => {
        const running = when(row) === 'live';
        return (
          <ListItem
            key={row.lectureId}
            left={<SubjectSquare name={row.subjectName} />}
            title={
              running
                ? `${row.batchName} · ${row.subjectName}`
                : `${formatIstTime(row.startsAt)} · ${row.batchName} · ${row.subjectName}`
            }
            subtitle={[
              row.teacherName,
              running ? span(row) : (row.roomName ?? t('timetable.online')),
            ].join(' · ')}
            divider={index > 0}
            right={<BoardStatus row={row} now={now} />}
            onPress={() => openSheet(row)}
          />
        );
      })}
    </Card>
  );
  if (!grouped) return list(rows);
  const groups: [View_, string][] = [
    ['live', t('attendance.board.runningNow')],
    ['later', t('attendance.board.laterToday')],
    ['earlier', t('attendance.board.finishedToday')],
  ];
  return (
    <>
      {groups.map(([key, title]) => {
        const items = rows.filter((row) => when(row) === key);
        if (items.length === 0) return null;
        return (
          <View key={key} className="gap-3">
            <Eyebrow>{title}</Eyebrow>
            {list(items)}
          </View>
        );
      })}
    </>
  );
}

/** Wide (W-A-Attendance): running lectures as cards (three to a row), else a table. */
function WideBoard({ rows, now, running }: { rows: BoardRow[]; now: number; running: boolean }) {
  const { t } = useTranslation();
  if (running) {
    const lines: BoardRow[][] = [];
    for (let i = 0; i < rows.length; i += 3) lines.push(rows.slice(i, i + 3));
    return (
      <View className="gap-4">
        {lines.map((line, index) => (
          <View key={index} className="flex-row gap-4">
            {line.map((row) => (
              <Card
                key={row.lectureId}
                padded={false}
                onPress={() => openSheet(row)}
                accessibilityLabel={`${row.batchName} · ${row.subjectName}`}
                className="min-w-0 flex-1 gap-3 p-4"
              >
                <View className="flex-row items-center gap-3">
                  <SubjectSquare name={row.subjectName} />
                  <View className="min-w-0 flex-1">
                    <Text numberOfLines={1} className="font-extrabold text-lead">
                      {`${row.batchName} · ${row.subjectName}`}
                    </Text>
                    <Text variant="small" tone="muted">
                      {span(row)}
                    </Text>
                  </View>
                  <Icon icon={ChevronRight} size={20} tone="muted" />
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text variant="small" tone="muted" numberOfLines={1} className="flex-1">
                    {[row.teacherName, row.roomName].filter(Boolean).join(' · ')}
                  </Text>
                  <BoardStatus row={row} now={now} />
                </View>
              </Card>
            ))}
            {Array.from({ length: 3 - line.length }, (_, i) => (
              <View key={`gap${i}`} className="flex-1" />
            ))}
          </View>
        ))}
      </View>
    );
  }
  const columns: TableColumn[] = [
    { key: 'time', label: t('dashboard.col.time') },
    { key: 'batch', label: t('dashboard.col.batch') },
    { key: 'subject', label: t('dashboard.col.subject'), grow: 1.4 },
    { key: 'teacher', label: t('dashboard.col.teacher'), grow: 1.2 },
    { key: 'room', label: t('dashboard.col.room') },
    { key: 'present', label: t('attendance.board.present'), grow: 1.3 },
  ];
  return (
    <PanelCard title={t('attendance.board.lectures')}>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.lectureId}
        rowLabel={(row) => `${row.batchName} · ${row.subjectName}`}
        onRowPress={openSheet}
        renderCell={(row, column) => {
          switch (column.key) {
            case 'time':
              return formatIstTime(row.startsAt);
            case 'batch':
              return row.batchName;
            case 'subject':
              return (
                <View className="flex-row items-center gap-2">
                  <SubjectSquare name={row.subjectName} size="sm" />
                  <Text numberOfLines={1} className="flex-1">
                    {row.subjectName}
                  </Text>
                </View>
              );
            case 'teacher':
              return row.teacherName;
            case 'room':
              return row.roomName ?? t('timetable.online');
            default:
              return <BoardStatus row={row} now={now} />;
          }
        }}
      />
    </PanelCard>
  );
}

function BoardStatus({ row, now }: { row: BoardRow; now: number }) {
  const { t } = useTranslation();
  if (row.status === 'cancelled') return <StatusLabel status="cancelled" />;
  if (row.onHoliday) return <StatusLabel status="cancelled" label={t('today.holiday')} />;
  if (row.marked) {
    return (
      <StatusLabel
        status="marked"
        label={
          t('attendance.board.ofStudents', {
            attended: row.present + row.late,
            count: row.students,
          }) + (row.onLeave > 0 ? ` · ${t('attendance.onLeaveCount', { count: row.onLeave })}` : '')
        }
      />
    );
  }
  if (Date.parse(row.startsAt) > now) return <StatusLabel status="upcoming" />;
  return <StatusLabel status="notYet" label={t('attendance.board.notMarked')} />;
}
