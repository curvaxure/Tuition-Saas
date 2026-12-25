import { FileCheck2, FileDown } from 'lucide-react-native';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  ListItem,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { formatMarks } from '@/features/assignments/schema';
import { useAcademicYears } from '@/features/shell/queries';
import { PageHeader, SectionHead, StudentBody, SubjectTile } from '@/features/student/parts';
import { cn } from '@/lib/cn';
import { todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { ExamResult } from '@/services/examsApi';
import { openFile } from '@/services/openFile';

import { MarksTable } from './MarksTable';
import { useExamResults } from './queries';
import { examTotal } from './schema';

/** "Unit test 1" → "UT1", "Mid-term" → "Mid" (bar labels, canvas S-Exams). */
export function shortName(name: string): string {
  const words = name.split(/[\s-]+/).filter(Boolean);
  if (words.length > 1 && /\d/.test(words[words.length - 1] ?? '')) {
    return words.map((word) => (/\d/.test(word) ? word : word[0]?.toUpperCase())).join('');
  }
  return name.length > 5 ? name.slice(0, 3) : name;
}

/**
 * Me → Exams and results (canvas S-Exams, W-S-Exams): the progress chart
 * of the percentage per exam, then each published exam with marks per
 * subject, the total and its report card; on wide screens a table of all
 * marks first. Marks only, no grades; calm, no pass/fail. Past years can
 * be picked.
 */
export function MyExamsScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const years = useAcademicYears();
  const today = todayIst();
  const started = [...(years.data ?? [])]
    .filter((year) => year.startsOn <= today)
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  const current =
    started.find((year) => year.startsOn <= today && today <= year.endsOn) ??
    started.find((year) => year.isCurrent);
  const [picked, setPicked] = useState<string | null>(null);
  const yearId = picked ?? current?.id;
  const year = started.find((entry) => entry.id === yearId);
  const results = useExamResults(null, yearId);
  const exams = results.data ?? [];
  const points = exams
    .map((exam) => ({ exam, total: examTotal(exam) }))
    .filter((row) => row.total !== null);

  return (
    <StudentBody reading={!wide}>
      <PageHeader
        title={t('myExams.title')}
        sub={wide ? t('myExams.marksOnly') : undefined}
        fallback={wide ? undefined : '/student/me'}
      />
      {started.length > 1 && yearId ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View
            className="flex-row gap-2 py-0.5"
            accessibilityRole="radiogroup"
            accessibilityLabel={t('myExams.year')}
          >
            {started.map((entry) => (
              <Chip
                key={entry.id}
                label={entry.label}
                selected={entry.id === yearId}
                onPress={() => setPicked(entry.id)}
              />
            ))}
          </View>
        </ScrollView>
      ) : null}
      <QueryView
        pending={results.isPending}
        error={results.isError}
        onRetry={() => void results.refetch()}
      >
        {exams.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            message={
              picked && picked !== current?.id ? t('myExams.noneThatYear') : t('myExams.none')
            }
          />
        ) : (
          <>
            {wide ? <MarksTable exams={exams} /> : null}
            {points.length > 1 ? (
              <ProgressCard points={points} yearLabel={year?.label} wide={wide} />
            ) : null}
            {wide
              ? null
              : [...exams].reverse().map((exam) => <ExamResults key={exam.examId} exam={exam} />)}
          </>
        )}
      </QueryView>
    </StudentBody>
  );
}

type Point = { exam: ExamResult; total: ReturnType<typeof examTotal> };

/**
 * Canvas "Your progress" card: a bar per exam, 170 high. Phone (S-Exams):
 * the percent over each bar, the latest in ink; web (W-S-Exams): a line
 * under the title, pale bars with the latest in full yellow.
 */
function ProgressCard({
  points,
  yearLabel,
  wide,
}: {
  points: Point[];
  yearLabel?: string;
  wide: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      {wide ? (
        <View>
          <Text accessibilityRole="header" variant="heading">
            {t('myExams.progressTitle')}
          </Text>
          <Text variant="small" tone="secondary">
            {t('myExams.progressSub')}
          </Text>
        </View>
      ) : (
        <View className="flex-row items-center justify-between gap-2">
          <Text accessibilityRole="header" variant="heading">
            {t('myExams.progressTitle')}
          </Text>
          {yearLabel ? (
            <Text variant="caption" tone="muted">
              {yearLabel}
            </Text>
          ) : null}
        </View>
      )}
      <View
        accessible
        accessibilityLabel={t('myExams.chartLabel', {
          list: points
            .map(({ exam, total }) => `${exam.name} ${formatMarks(total?.percent ?? 0)}%`)
            .join(', '),
        })}
        className="h-preview max-w-dialog flex-row items-end gap-2.5 pt-2"
      >
        {points.map(({ exam, total }, index) => {
          const latest = index === points.length - 1;
          return (
            <View key={exam.examId} className="h-full flex-1 items-center justify-end gap-1.5">
              {wide ? null : (
                <Text variant="caption" numeric className="font-bold text-primary">
                  {`${Math.round(total?.percent ?? 0)}%`}
                </Text>
              )}
              <View
                className={cn(
                  'w-full rounded-t-lg',
                  wide ? 'bg-accent' : 'max-w-11',
                  wide && !latest && 'opacity-60',
                  !wide && (latest ? 'bg-ink' : 'bg-accent'),
                )}
                style={{ height: `${Math.max(4, (total?.percent ?? 0) * 0.8)}%` }}
              />
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {shortName(exam.name)}
              </Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

/** One exam (canvas S-Exams): name and percent, a row per subject, the total, the report card. */
export const ExamResults = memo(function ExamResults({ exam }: { exam: ExamResult }) {
  const { t } = useTranslation();
  const toast = useToast();
  const total = examTotal(exam);
  const reportCard = exam.reportCardFileId;
  return (
    <View className="gap-3">
      <SectionHead
        title={total ? `${exam.name} · ${formatMarks(total.percent)}%` : exam.name}
        aside={<StatusLabel status="approved" label={t('myExams.publishedShort')} />}
      />
      <Card padded={false}>
        {exam.subjects.map((s, index) => (
          <ListItem
            key={s.subjectName}
            left={<SubjectTile name={s.subjectName} size={36} />}
            title={s.subjectName}
            subtitle={
              s.absent
                ? t('exams.absent')
                : s.marks !== null
                  ? `${formatMarks(s.marks)} / ${s.maxMarks}`
                  : t('myExams.notYet')
            }
            divider={index > 0}
            right={
              s.marks !== null && !s.absent ? (
                <Text numeric className="font-bold">
                  {`${Math.round((s.marks / s.maxMarks) * 100)}%`}
                </Text>
              ) : (
                <View />
              )
            }
          />
        ))}
        {total ? (
          <View className="min-h-14 flex-row items-center gap-3 border-t border-default bg-accent-soft px-4 py-3">
            <Text variant="bodyStrong" className="flex-1">
              {t('myExams.total')}
            </Text>
            <Text numeric className="font-extrabold">
              {`${formatMarks(total.marks)} / ${total.max}`}
            </Text>
          </View>
        ) : null}
      </Card>
      {reportCard ? (
        <Button
          label={t('myExams.reportCard')}
          accessibilityLabel={t('myExams.reportCardFor', { name: exam.name })}
          icon={FileDown}
          variant="outline"
          fullWidth
          onPress={() =>
            openFile(reportCard).catch((error: unknown) =>
              toast.show(t(toAppError(error).messageKey), 'error'),
            )
          }
        />
      ) : null}
      {reportCard && exam.reportCardOutdated ? (
        <Text variant="small" tone="muted">
          {t('myExams.reportCardOutdated')}
        </Text>
      ) : null}
    </View>
  );
});
