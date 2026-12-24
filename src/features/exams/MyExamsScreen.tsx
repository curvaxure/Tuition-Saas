import { router } from 'expo-router';
import { ArrowLeft, FileCheck2, FileText } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TrendBarChart } from '@/components/charts/TrendBarChart';
import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { Button, Card, EmptyState, Heading, Text, useToast } from '@/components/ui';
import { formatMarks } from '@/features/assignments/schema';
import { useAcademicYears } from '@/features/shell/queries';
import { formatDate, todayIst } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import type { ExamResult } from '@/services/examsApi';
import { openFile } from '@/services/openFile';

import { useExamResults } from './queries';
import { examTotal } from './schema';

/**
 * Me → Exams and results: the student's published exams of a year (this
 * one by default; past years can be picked) with
 * marks per subject, total and percentage, and a progress chart of the
 * percentage per exam. Marks only, no grades; calm, no pass/fail.
 */
export function MyExamsScreen() {
  const { t } = useTranslation();
  const years = useAcademicYears();
  const today = todayIst();
  // Years that have started, newest first; the current one is the default.
  const started = [...(years.data ?? [])]
    .filter((year) => year.startsOn <= today)
    .sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  const current =
    started.find((year) => year.startsOn <= today && today <= year.endsOn) ??
    started.find((year) => year.isCurrent);
  const [picked, setPicked] = useState<string | null>(null);
  const yearId = picked ?? current?.id;
  const results = useExamResults(null, yearId);
  const exams = results.data ?? [];
  const points = exams
    .map((exam) => ({ exam, total: examTotal(exam) }))
    .filter((row) => row.total !== null);

  return (
    <PageBody>
      <View className="flex-row">
        <Button
          label={t('nav.me')}
          icon={ArrowLeft}
          variant="ghost"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/student/me'))}
        />
      </View>
      <Heading variant="title">{t('myExams.title')}</Heading>
      {started.length > 1 && yearId ? (
        <ChoiceChips
          label={t('myExams.year')}
          oneLine
          options={started.map((year) => ({ value: year.id, label: year.label }))}
          value={yearId}
          onChange={setPicked}
        />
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
          <View className="w-full max-w-reading gap-4">
            {points.length > 1 ? (
              <Card className="gap-2">
                <TrendBarChart
                  title={t('myExams.chartTitle')}
                  points={points.map(({ exam, total }) => ({
                    label: exam.name,
                    short: exam.name.length > 10 ? `${exam.name.slice(0, 9)}…` : exam.name,
                    value: total?.percent ?? null,
                  }))}
                  format={(value) => `${formatMarks(value)}%`}
                  tableLabel={{ show: t('myExams.showTable'), hide: t('myExams.showChart') }}
                  chartLabel={t('myExams.chartLabel', {
                    list: points
                      .map(({ exam, total }) => `${exam.name} ${formatMarks(total?.percent ?? 0)}%`)
                      .join(', '),
                  })}
                />
              </Card>
            ) : null}
            {[...exams].reverse().map((exam) => (
              <ExamCard key={exam.examId} exam={exam} />
            ))}
          </View>
        )}
      </QueryView>
    </PageBody>
  );
}

function ExamCard({ exam }: { exam: ExamResult }) {
  const { t } = useTranslation();
  const toast = useToast();
  const total = examTotal(exam);
  const reportCard = exam.reportCardFileId;
  return (
    <Card className="gap-3">
      <View className="gap-1">
        <Text variant="heading">{exam.name}</Text>
        <Text tone="secondary">
          {exam.startsOn === exam.endsOn
            ? formatDate(exam.startsOn)
            : `${formatDate(exam.startsOn)} – ${formatDate(exam.endsOn)}`}
        </Text>
      </View>
      {exam.subjects.map((s) => (
        <View key={s.subjectName} className="flex-row items-center justify-between gap-3">
          <Text className="flex-1">{s.subjectName}</Text>
          <Text numeric tone={s.entered && !s.absent ? 'primary' : 'secondary'}>
            {s.absent
              ? t('exams.absent')
              : s.marks !== null
                ? `${formatMarks(s.marks)} / ${s.maxMarks}`
                : t('myExams.notYet')}
          </Text>
        </View>
      ))}
      {total ? (
        <View className="flex-row items-center justify-between gap-3 border-t border-default pt-3">
          <Text variant="bodyStrong" className="flex-1">
            {t('myExams.total')}
          </Text>
          <Text variant="bodyStrong" numeric>
            {`${formatMarks(total.marks)} / ${total.max} · ${formatMarks(total.percent)}%`}
          </Text>
        </View>
      ) : null}
      {reportCard ? (
        <Button
          label={t('myExams.reportCard')}
          accessibilityLabel={t('myExams.reportCardFor', { name: exam.name })}
          icon={FileText}
          variant="secondary"
          onPress={() =>
            openFile(reportCard).catch((error: unknown) =>
              toast.show(t(toAppError(error).messageKey), 'error'),
            )
          }
        />
      ) : null}
      {reportCard && exam.reportCardOutdated ? (
        <Text variant="small" tone="secondary">
          {t('myExams.reportCardOutdated')}
        </Text>
      ) : null}
    </Card>
  );
}
