import { router } from 'expo-router';
import { CircleCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Card, EmptyState, ListItem, StatusLabel, Text } from '@/components/ui';
import { useBoard } from '@/features/attendance/queries';
import {
  DataTable,
  LinkButton,
  PanelCard,
  SectionRow,
  SubjectSquare,
  type TableColumn,
} from '@/features/office';
import { formatIstTime, todayIst } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { BoardRow } from '@/services/attendanceApi';

const SHOWN = 8;

/** Whether attendance is in: "30 of 32", "Not marked" (ended) or "Upcoming". */
function LectureStatus({ row, now }: { row: BoardRow; now: number }) {
  const { t } = useTranslation();
  if (row.marked) {
    return (
      <StatusLabel
        status="marked"
        label={t('dashboard.present', { present: row.present + row.late, total: row.students })}
      />
    );
  }
  if (new Date(row.endsAt).getTime() < now) {
    return <StatusLabel status="notYet" label={t('dashboard.notMarked')} />;
  }
  return <StatusLabel status="upcoming" label={t('dashboard.upcoming')} />;
}

/**
 * Today's lectures with whether attendance is in: rows with the subject's
 * square on phones (canvas A-Dashboard), a table in a panel on wide
 * screens (W-A-Dashboard).
 */
export function TodayLectures({ branchId }: { branchId: string | null }) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const board = useBoard(todayIst(), { branchId: branchId ?? undefined });
  const rows = (board.data ?? []).filter((row) => row.status === 'scheduled' && !row.onHoliday);
  // When the board was fetched (it refreshes every minute).
  const now = board.dataUpdatedAt;
  const openAll = () => router.push('/staff/attendance' as never);
  const allLink =
    rows.length > 0
      ? {
          label: t('dashboard.allCount', { count: rows.length }),
          accessibilityLabel: t('dashboard.allLectures', { count: rows.length }),
          onPress: openAll,
        }
      : undefined;

  const columns: TableColumn[] = [
    { key: 'time', label: t('dashboard.col.time') },
    { key: 'batch', label: t('dashboard.col.batch') },
    { key: 'subject', label: t('dashboard.col.subject'), grow: 1.4 },
    { key: 'teacher', label: t('dashboard.col.teacher'), grow: 1.2 },
    { key: 'room', label: t('dashboard.col.room') },
    { key: 'attendance', label: t('dashboard.col.marked'), grow: 1.3 },
  ];

  const body = (
    <QueryView pending={board.isPending} error={board.isError} onRetry={() => void board.refetch()}>
      {rows.length === 0 ? (
        <EmptyState icon={CircleCheck} message={t('dashboard.noLectures')} />
      ) : wide ? (
        <DataTable
          columns={columns}
          rows={rows.slice(0, SHOWN)}
          rowKey={(row) => row.lectureId}
          minWidth={560}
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
                return row.roomName ?? '–';
              default:
                return <LectureStatus row={row} now={now} />;
            }
          }}
        />
      ) : (
        <Card padded={false}>
          {rows.slice(0, SHOWN).map((row, index) => (
            <ListItem
              key={row.lectureId}
              left={<SubjectSquare name={row.subjectName} />}
              title={`${formatIstTime(row.startsAt)} · ${row.batchName} · ${row.subjectName}`}
              subtitle={[row.teacherName, row.roomName].filter(Boolean).join(' · ')}
              divider={index > 0}
              right={<LectureStatus row={row} now={now} />}
            />
          ))}
        </Card>
      )}
    </QueryView>
  );

  if (wide) {
    return (
      <PanelCard
        title={t('dashboard.lecturesTitle')}
        right={allLink ? <LinkButton {...allLink} /> : undefined}
      >
        {body}
      </PanelCard>
    );
  }
  return (
    <View className="gap-3">
      <SectionRow title={t('dashboard.lecturesTitle')} link={allLink} />
      {body}
    </View>
  );
}
