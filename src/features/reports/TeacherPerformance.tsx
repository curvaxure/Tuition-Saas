// Canvas A-TeacherPerf / W-A-TeacherPerf: the Teachers report as people,
// not a spreadsheet. A yellow note says who sees it; phones show a card per
// teacher (avatar, name, three figures with coloured bars); wide screens a
// table card with a bar beside each figure.
import { Lock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Avatar, Card, Icon, Text } from '@/components/ui';
import { TableCard } from '@/features/setup/tableCard';
import { cn } from '@/lib/cn';
import type { ReportRows } from '@/services/reportsApi';

type Row = ReportRows['teacher_performance'][number];
type Fill = 'bg-accent2' | 'bg-accent3' | 'bg-success' | 'bg-warning' | 'bg-error';

/** Attendance on time: green from 90%, amber from 75%, else red (canvas rows). */
const onTimeFill = (percent: number): Fill =>
  percent >= 90 ? 'bg-success' : percent >= 75 ? 'bg-warning' : 'bg-error';

const shown = (value: number | null) =>
  value === null || Number.isNaN(Number(value)) ? null : Math.round(Number(value));

/** Canvas .bar with a coloured fill (the kit's ProgressBar has ink or yellow only). */
function Bar({ percent, fill, label }: { percent: number; fill: Fill; label: string }) {
  const width = Math.min(100, Math.max(0, percent));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: width }}
      className="h-2 overflow-hidden rounded-full bg-subtle"
    >
      <View className={cn('h-full rounded-full', fill)} style={{ width: `${width}%` }} />
    </View>
  );
}

function useMetrics() {
  const { t } = useTranslation();
  return (row: Row) =>
    [
      {
        key: 'average',
        label: t('reports.teachers.average'),
        value: shown(row.average_percent),
        fill: 'bg-accent2' as Fill,
      },
      {
        key: 'homework',
        label: t('reports.teachers.homework'),
        value: shown(row.completion_percent),
        fill: 'bg-accent3' as Fill,
      },
      {
        key: 'onTime',
        label: t('reports.teachers.onTime'),
        value: shown(row.on_time_percent),
        fill: onTimeFill(Number(row.on_time_percent ?? 0)),
      },
    ] as const;
}

export function TeacherPerformance({
  rows,
  wide,
  title,
  allBranches,
}: {
  rows: readonly Row[];
  wide: boolean;
  /** "Andheri · 1 Dec – 25 Dec" over the wide table. */
  title: string;
  allBranches: boolean;
}) {
  const { t } = useTranslation();
  const metrics = useMetrics();
  const caption = (row: Row) =>
    [allBranches ? row.branch_name : null, t('reports.teachers.lectures', { count: row.lectures })]
      .filter(Boolean)
      .join(' · ');
  const note = (
    <Card tone="accentSoft" className="flex-row items-center gap-2.5">
      <Icon icon={Lock} size={18} tone="warning" />
      <Text variant="small" tone="secondary" className="flex-1">
        {t('reports.teachers.privacy')}
      </Text>
    </Card>
  );

  if (wide) {
    return (
      <>
        {note}
        <TableCard
          title={title}
          columns={[
            { key: 'name', label: t('reports.teachers.teacher'), width: 'w-60' },
            { key: 'lectures', label: t('reports.teachers.lecturesHead'), width: 'w-28' },
            ...metrics(rows[0] as Row).map((m) => ({ key: m.key, label: m.label })),
          ]}
          rows={rows.map((row, index) => ({
            key: `${row.teacher_name}-${row.branch_name}-${index}`,
            cells: {
              name: (
                <View className="flex-row items-center gap-2.5">
                  <Avatar name={row.teacher_name} size="sm" tone="soft" />
                  <View className="min-w-0 flex-1">
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {row.teacher_name}
                    </Text>
                    {allBranches ? (
                      <Text variant="caption" tone="muted" numberOfLines={1}>
                        {row.branch_name}
                      </Text>
                    ) : null}
                  </View>
                </View>
              ),
              lectures: (
                <Text numeric numberOfLines={1}>
                  {String(row.lectures)}
                </Text>
              ),
              ...Object.fromEntries(
                metrics(row).map((m) => [
                  m.key,
                  m.value === null ? (
                    <Text tone="muted">–</Text>
                  ) : (
                    <View className="flex-row items-center gap-2">
                      <View className="w-28">
                        <Bar
                          percent={m.value}
                          fill={m.fill}
                          label={`${m.label}, ${row.teacher_name}`}
                        />
                      </View>
                      <Text numeric>{`${m.value}%`}</Text>
                    </View>
                  ),
                ]),
              ),
            },
          }))}
        />
      </>
    );
  }

  return (
    <>
      {note}
      {rows.map((row, index) => (
        <Card key={`${row.teacher_name}-${row.branch_name}-${index}`} className="gap-2.5">
          <View className="flex-row items-center gap-2.5">
            <Avatar name={row.teacher_name} size="sm" />
            <View className="min-w-0 flex-1">
              <Text variant="bodyStrong" numberOfLines={1}>
                {row.teacher_name}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {caption(row)}
              </Text>
            </View>
          </View>
          <View className="flex-row gap-2">
            {metrics(row).map((m) => (
              <View key={m.key} className="min-w-0 flex-1">
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {m.label}
                </Text>
                <Text variant="bodyStrong" numeric>
                  {m.value === null ? '–' : `${m.value}%`}
                </Text>
                <View className="mt-1">
                  <Bar
                    percent={m.value ?? 0}
                    fill={m.fill}
                    label={`${m.label}, ${row.teacher_name}`}
                  />
                </View>
              </View>
            ))}
          </View>
        </Card>
      ))}
    </>
  );
}
