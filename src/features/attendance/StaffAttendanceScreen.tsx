import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, ClipboardCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import {
  Banner,
  Button,
  Card,
  DateField,
  EmptyState,
  IconButton,
  ListItem,
  StatusLabel,
  Text,
} from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import { addDays, formatIstTime, todayIst } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import type { BoardRow } from '@/services/attendanceApi';

import { useBoard } from './queries';

/**
 * Admin attendance: one day's lectures of the working branch with their
 * attendance, refreshed every minute. Tapping a lecture opens its sheet.
 */
export function StaffAttendanceScreen() {
  const { t } = useTranslation();
  const { branchId, loading } = useWorkingBranch();
  const [day, setDay] = useState(todayIst());
  const [now] = useState(() => Date.now());
  const [query, setQuery] = useState('');
  const [show, setShow] = useState<'all' | 'notMarked'>('all');
  const board = useBoard(day, { branchId: branchId ?? undefined }, branchId !== null);

  const rows = board.data ?? [];
  const live = rows.filter((row) => row.status === 'scheduled' && !row.onHoliday);
  const started = live.filter((row) => Date.parse(row.startsAt) <= now);
  const marked = live.filter((row) => row.marked);
  const attended = marked.reduce((sum, row) => sum + row.present + row.late, 0);
  const counted = marked.reduce((sum, row) => sum + row.present + row.late + row.absent, 0);
  const shown = rows.filter(
    (row) =>
      (show === 'all' || (started.includes(row) && !row.marked)) &&
      matchesText(query, [row.subjectName, row.batchName, row.teacherName, row.roomName]),
  );

  return (
    <PageBody>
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
      </View>
      {day !== todayIst() ? (
        <View className="flex-row">
          <Button
            label={t('attendance.board.today')}
            variant="ghost"
            onPress={() => setDay(todayIst())}
          />
        </View>
      ) : null}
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
            <View className="w-full gap-4">
              <Card className="w-full max-w-reading gap-1">
                <Text variant="bodyStrong">
                  {t('attendance.board.markedCount', {
                    marked: marked.length,
                    count: started.length,
                  })}
                </Text>
                <Text tone="secondary">
                  {counted > 0
                    ? t('attendance.board.attended', {
                        percent: Math.round((attended / counted) * 100),
                        attended,
                        count: counted,
                      })
                    : t('attendance.board.noneMarked')}
                </Text>
              </Card>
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
              ) : (
                <Card padded={false} className="w-full gap-0">
                  {shown.map((row, index) => (
                    <ListItem
                      key={row.lectureId}
                      title={`${formatIstTime(row.startsAt)} · ${row.subjectName} · ${row.batchName}`}
                      subtitle={`${row.teacherName} · ${row.roomName ?? t('timetable.online')}`}
                      right={<BoardStatus row={row} now={now} />}
                      onPress={() =>
                        router.push({
                          pathname: '/staff/attendance/[id]',
                          params: { id: row.lectureId },
                        })
                      }
                      className={index < shown.length - 1 ? 'border-b border-default' : undefined}
                    />
                  ))}
                </Card>
              )}
            </View>
          )}
        </QueryView>
      )}
    </PageBody>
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
