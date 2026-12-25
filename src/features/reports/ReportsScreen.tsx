import Constants from 'expo-constants';
import { BarChart3, Download } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { Banner, Button, Card, DateField, EmptyState, Text, useToast } from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import { useAcademicYears } from '@/features/shell/queries';
import { formatDate, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import {
  MONEY_REPORTS,
  PERIOD_REPORTS,
  REPORTS,
  SCREEN_ROWS,
  type ReportName,
  type ReportParams,
  type ReportRows,
} from '@/services/reportsApi';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useScope } from '@/stores/scope';

import { useExportReport, useReport, useReportRights } from './queries';
import { TeacherPerformance } from './TeacherPerformance';
import {
  cellText,
  isNumeric,
  summarise,
  visibleColumns,
  type Figure,
  type ReportColumn,
} from './reportTable';

/** Rows shown on screen; the export has them all. */
export const SHOWN_ROWS = 200;

/** Days from `from` to `to` ("YYYY-MM-DD"). */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

/** null when the period is fine, else the i18n key of the problem. */
type PeriodProblem = 'reports.periodMissing' | 'reports.periodBackwards' | 'reports.periodTooLong';

export function periodProblem(from: string, to: string): PeriodProblem | null {
  if (!from || !to) return 'reports.periodMissing';
  const days = daysBetween(from, to);
  if (days < 0) return 'reports.periodBackwards';
  if (days > 366) return 'reports.periodTooLong';
  return null;
}

/** Staff → Reports: fee collection, dues, attendance and class performance. */
export function ReportsScreen() {
  const { t } = useTranslation();
  const rights = useReportRights();
  const { branchId, branches, isSuperAdmin } = useWorkingBranch();
  const yearId = useScope((scope) => scope.yearId);
  const years = useAcademicYears();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';

  const choices = REPORTS.filter((name) => rights.money || !MONEY_REPORTS.includes(name));
  const [picked, setPicked] = useState<ReportName | null>(null);
  const report: ReportName =
    picked && choices.includes(picked) ? picked : (choices[0] ?? 'attendance');
  const today = todayIst();
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);

  const period = PERIOD_REPORTS.includes(report);
  const problem = period ? periodProblem(from, to) : null;
  const params: ReportParams = { branchId, from, to, yearId };
  const allBranches = isSuperAdmin && branchId === null;
  // An Admin's branch is known once the branch list has loaded.
  const ready = rights.reports && problem === null && (isSuperAdmin || branchId !== null);
  const rows = useReport(report, params, ready);
  const exporter = useExportReport();
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);

  const branchName = allBranches
    ? t('reports.allBranches')
    : (branches.find((b) => b.id === branchId)?.name ?? '');
  const yearList = years.data ?? [];
  const yearLabel = (
    yearId ? yearList.find((y) => y.id === yearId) : yearList.find((y) => y.isCurrent)
  )?.label;
  const scopeText = period
    ? `${formatDate(from)} – ${formatDate(to)}`
    : t('reports.yearOf', { year: yearLabel ?? '' });
  const subtitle = [branchName, scopeText].filter(Boolean).join(' · ');

  const data = rows.data ?? [];
  const figures = summarise(report, data);
  const columns = visibleColumns(report, allBranches);

  if (!rights.reports) {
    return (
      <PageBody>
        <EmptyState icon={BarChart3} message={t('reports.notAllowed')} />
      </PageBody>
    );
  }

  const runExport = (format: 'xlsx' | 'pdf') => {
    setExporting(format);
    exporter.mutate(
      {
        report,
        params,
        format,
        orgName: Constants.expoConfig?.name ?? t('reports.title'),
        subtitle,
      },
      {
        onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
        onSettled: () => setExporting(null),
      },
    );
  };

  return (
    <PageBody>
      <Text variant="small" tone="muted">
        {subtitle}
      </Text>

      <ChoiceChips
        label={t('reports.which')}
        oneLine
        options={choices.map((name) => ({ value: name, label: t(`reports.names.${name}`) }))}
        value={report}
        onChange={setPicked}
      />

      {period ? (
        <View className="gap-2">
          {/* Canvas A-Reports: From and To side by side (.grid2). */}
          <View className="flex-row gap-3 tablet:max-w-reading">
            <View className="min-w-0 flex-1">
              <DateField label={t('reports.from')} value={from} onChange={setFrom} max={today} />
            </View>
            <View className="min-w-0 flex-1">
              <DateField label={t('reports.to')} value={to} onChange={setTo} max={today} />
            </View>
          </View>
          {problem ? <Text tone="error">{t(problem)}</Text> : null}
        </View>
      ) : (
        <Text tone="muted" variant="small">
          {t('reports.yearHint')}
        </Text>
      )}

      {problem ? null : (
        <QueryView
          pending={rows.isPending}
          error={rows.isError}
          onRetry={() => void rows.refetch()}
        >
          {(rows.data?.length ?? 0) >= SCREEN_ROWS ? (
            <Banner tone="warning" message={t('reports.partial', { max: SCREEN_ROWS })} />
          ) : null}
          {report === 'teacher_performance' ? null : <Figures figures={figures} />}
          {data.length === 0 ? (
            <EmptyState icon={BarChart3} message={t('reports.empty')} />
          ) : report === 'teacher_performance' ? (
            <TeacherPerformance
              rows={data as ReportRows['teacher_performance']}
              wide={wide}
              title={subtitle}
              allBranches={allBranches}
            />
          ) : (
            <Table rows={data} columns={columns} />
          )}
          <View className="flex-row gap-3 tablet:max-w-reading">
            <Button
              label={t('reports.excel')}
              icon={Download}
              variant="outline"
              className="flex-1"
              loading={exporting === 'xlsx'}
              disabled={exporting !== null}
              onPress={() => runExport('xlsx')}
            />
            <Button
              label={t('reports.pdf')}
              icon={Download}
              variant="outline"
              className="flex-1"
              loading={exporting === 'pdf'}
              disabled={exporting !== null}
              onPress={() => runExport('pdf')}
            />
          </View>
        </QueryView>
      )}
    </PageBody>
  );
}

function Figures({ figures }: { figures: Figure[] }) {
  const { t } = useTranslation();
  return (
    <View className="flex-row flex-wrap gap-3">
      {figures.map((figure) => (
        <View key={figure.key} className="min-w-48 flex-1">
          {/* Canvas A-Reports total: bold label, 20 px extra-bold figure. */}
          <Card className="flex-row items-center justify-between gap-2">
            <Text variant="bodyStrong" className="min-w-0 flex-1">
              {t(`reports.figures.${figure.key}`)}
            </Text>
            <Text numeric className="font-extrabold text-title">
              {figure.value}
            </Text>
          </Card>
        </View>
      ))}
    </View>
  );
}

function Table({ rows, columns }: { rows: readonly object[]; columns: ReportColumn[] }) {
  const { t } = useTranslation();
  const shown = rows.slice(0, SHOWN_ROWS) as Record<string, unknown>[];
  return (
    <View className="gap-2">
      <Card padded={false}>
        <ScrollView horizontal>
          <View accessibilityRole="list">
            <View className="flex-row border-b border-default">
              {columns.map((col) => (
                <Text
                  key={col.key}
                  variant="eyebrow"
                  tone="muted"
                  className={isNumeric(col) ? 'px-3.5 py-2.5 text-right' : 'px-3.5 py-2.5'}
                  style={{ width: col.width }}
                >
                  {t(`reports.columns.${col.key}`)}
                </Text>
              ))}
            </View>
            {shown.map((row, index) => (
              <View
                key={index}
                accessibilityRole="text"
                className="flex-row border-b border-default"
              >
                {columns.map((col) => (
                  <Text
                    key={col.key}
                    numberOfLines={1}
                    numeric={isNumeric(col)}
                    className={isNumeric(col) ? 'px-3.5 py-3 text-right' : 'px-3.5 py-3'}
                    style={{ width: col.width }}
                  >
                    {cellText(col, row[col.key])}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </Card>
      {rows.length > SHOWN_ROWS ? (
        <Text tone="muted" variant="small">
          {t('reports.moreRows', {
            shown: SHOWN_ROWS,
            count: rows.length,
            max: SCREEN_ROWS,
          })}
        </Text>
      ) : null}
    </View>
  );
}
