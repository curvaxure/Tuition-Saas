// Office exams (canvas A-Exams, A-ExamNew, A-Results and their W- boards).
// The list, an exam's details and delete use the shared manage template:
// phones list -> details (fields, its papers, Results) with sticky Edit /
// Delete; wide a table beside the details panel. Adding or changing an
// exam opens the New exam page; a paper opens its marks sheet; Results
// opens the results page (stats, the marks table, publish, report cards).
import {
  BarChart3,
  Building2,
  ChevronLeft,
  CircleSlash,
  FileCheck2,
  Percent,
  Send,
  Users,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Dialog } from '@/components/Dialog';
import { SubjectBadge } from '@/components/SubjectArt';
import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Heading,
  IconTile,
  ListItem,
  SkeletonList,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { formatMarks } from '@/features/assignments/schema';
import { ManagePage, SubHeader, type ManageDanger } from '@/features/setup/manage';
import { StatRow, type Stat } from '@/features/setup/stats';
import { TableCard, type TableColumn } from '@/features/setup/tableCard';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useWorkingBranch } from '@/features/setup/parts';
import { useActiveYear } from '@/features/shell/useActiveYear';
import type { ExamDetail, ExamRow, ExamSubject, SheetRow } from '@/services/examsApi';

import { ExamEditor } from './ExamEditor';
import { MarksSheet, ReportCards } from './ExamsScreen';
import {
  useCanManageExams,
  useDeleteExam,
  useExam,
  useExams,
  useMarksSheets,
  usePublishResults,
} from './queries';

/** The office Exams page: pick a branch first (Centre head with all branches). */
export function StaffExamsScreen() {
  const { t } = useTranslation();
  const working = useWorkingBranch();
  const { year, isPastYear } = useActiveYear();
  if (!working.loading && working.branchId === null) {
    return (
      <View className="w-full max-w-content self-center px-4 pt-2 tablet:px-8">
        <EmptyState icon={Building2} message={t('exams.pickBranch')} />
      </View>
    );
  }
  return <StaffExams branchId={working.branchId} yearId={year?.id} readOnly={isPastYear} />;
}

type Page =
  | { kind: 'list'; key?: string }
  | { kind: 'edit'; id: string | null }
  | { kind: 'sheet'; examId: string; subject: ExamSubject }
  | { kind: 'results'; examId: string };

const range = (from: string, to: string) =>
  from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;

export function StaffExams({
  branchId,
  yearId,
  readOnly,
}: {
  branchId: string | null;
  yearId: string | undefined;
  readOnly: boolean;
}) {
  const { t } = useTranslation();
  const canManage = useCanManageExams();
  const manage = canManage && !readOnly;
  const exams = useExams(branchId, yearId, yearId !== undefined);
  const remove = useDeleteExam();
  const [page, setPage] = useState<Page>({ kind: 'list' });
  const all = exams.data ?? [];
  const byId = (id: string) => all.find((row) => row.id === id);

  if (page.kind === 'edit') {
    return (
      <EditPage
        id={page.id}
        branchId={page.id ? (byId(page.id)?.branchId ?? branchId) : branchId}
        yearId={yearId}
        onDone={(id) =>
          setPage(id ? { kind: 'list', key: id } : { kind: 'list', key: page.id ?? undefined })
        }
      />
    );
  }
  if (page.kind === 'sheet') {
    return (
      <MarksSheet
        subject={page.subject}
        readOnly={!page.subject.canEnter || readOnly}
        onBack={() => setPage({ kind: 'list', key: page.examId })}
      />
    );
  }
  if (page.kind === 'results') {
    return (
      <ResultsPage
        id={page.examId}
        readOnly={readOnly}
        onBack={() => setPage({ kind: 'list', key: page.examId })}
      />
    );
  }

  const status = (row: ExamRow) =>
    row.resultsPublishedAt ? t('exams.published') : t('exams.notPublished');

  return (
    <ManagePage
      labels={{
        add: t('exams.addExam'),
        search: t('exams.search'),
        count: t('exams.count', { count: all.length }),
        name: t('exams.name'),
        pickTitle: t('exams.pickTitle'),
        pickBody: t('exams.pickBody'),
        empty: t('exams.none'),
        noMatch: t('exams.noMatch'),
      }}
      icon={FileCheck2}
      iconTone="a"
      columns={[t('exams.batch'), t('exams.startsOn'), t('exams.results')]}
      rows={all.map((row) => ({
        key: row.id,
        title: row.name,
        subtitle: `${row.batchName} · ${range(row.startsOn, row.endsOn)}`,
        cells: [row.batchName, formatDate(row.startsOn), status(row)],
      }))}
      pending={exams.isPending}
      error={exams.isError}
      onRetry={() => void exams.refetch()}
      canAdd={manage}
      canEdit={manage}
      initialKey={page.key}
      onAdd={() => setPage({ kind: 'edit', id: null })}
      onEdit={(key) => setPage({ kind: 'edit', id: key })}
      detail={(key) => {
        const row = byId(key);
        if (!row) return null;
        return {
          title: row.name,
          subtitle: `${row.batchName} · ${range(row.startsOn, row.endsOn)}`,
          fields: [
            { label: t('exams.batch'), value: row.batchName },
            { label: t('exams.dates'), value: range(row.startsOn, row.endsOn) },
            ...(row.marksExpected
              ? [
                  {
                    label: t('exams.marksIn'),
                    value: t('exams.progress', {
                      entered: row.marksEntered ?? 0,
                      expected: row.marksExpected,
                    }),
                  },
                ]
              : []),
            {
              label: t('exams.results'),
              value: row.resultsPublishedAt
                ? t('exams.publishedOn', { date: formatDate(row.resultsPublishedAt.slice(0, 10)) })
                : t('exams.notPublished'),
            },
          ],
          extra: (
            <ExamPapers
              id={row.id}
              onSheet={(subject) => setPage({ kind: 'sheet', examId: row.id, subject })}
              onResults={() => setPage({ kind: 'results', examId: row.id })}
            />
          ),
        };
      }}
      danger={(key): ManageDanger | null => {
        const row = byId(key);
        if (!row || !manage || !row.canManage) return null;
        return {
          label: t('content.delete'),
          confirmTitle: t('setup.manage.deleteTitle', { name: row.name }),
          body: t('exams.deleteBody'),
          confirmLabel: t('content.delete'),
          run: () => remove.mutateAsync(row.id).then(() => undefined),
        };
      }}
    />
  );
}

/** The New exam page; when changing, it loads the exam with its papers first. */
function EditPage({
  id,
  branchId,
  yearId,
  onDone,
}: {
  id: string | null;
  branchId: string | null;
  yearId: string | undefined;
  onDone: (id: string | null) => void;
}) {
  const exam = useExam(id);
  if (id === null)
    return <ExamEditor branchId={branchId} yearId={yearId} exam={null} onDone={onDone} />;
  if (exam.isPending)
    return (
      <View className="p-4">
        <SkeletonList />
      </View>
    );
  return (
    <ExamEditor
      branchId={exam.data?.branchId ?? branchId}
      yearId={yearId}
      exam={exam.data ?? null}
      onDone={onDone}
    />
  );
}

/** An exam's papers in its details (canvas child list) and the way to its results. */
function ExamPapers({
  id,
  onSheet,
  onResults,
}: {
  id: string;
  onSheet: (subject: ExamSubject) => void;
  onResults: () => void;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const exam = useExam(id);
  const data = exam.data;
  return (
    <View className="gap-2">
      <View className="mt-1.5 flex-row items-center justify-between gap-2">
        {wide ? (
          <Text variant="bodyStrong">{t('exams.papers')}</Text>
        ) : (
          <Heading variant="heading">{t('exams.papers')}</Heading>
        )}
      </View>
      <QueryView pending={exam.isPending} error={exam.isError} onRetry={() => void exam.refetch()}>
        {data ? (
          <>
            <Card padded={false}>
              {data.subjects.map((s, index) => (
                <ListItem
                  key={s.id}
                  left={<SubjectBadge name={s.subjectName} />}
                  title={s.subjectName}
                  subtitle={[
                    s.examDate ? formatDate(s.examDate) : null,
                    t('exams.outOfShort', { max: s.maxMarks }),
                    t('exams.entered', { entered: s.entered, students: data.students }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  subtitleLines={2}
                  right={
                    s.entered >= data.students && data.students > 0 ? (
                      <StatusLabel status="marked" label={t('exams.complete')} />
                    ) : (
                      <StatusLabel status="notYet" label={t('exams.incomplete')} />
                    )
                  }
                  divider={index > 0}
                  onPress={s.canView ? () => onSheet(s) : undefined}
                />
              ))}
            </Card>
            <Button
              label={t('exams.seeResults')}
              icon={FileCheck2}
              variant="outline"
              onPress={onResults}
            />
          </>
        ) : (
          <Text variant="small" tone="muted">
            {t('exams.notFound')}
          </Text>
        )}
      </QueryView>
    </View>
  );
}

// ---------------------------------------------------------------------
// Results (canvas A-Results, W-A-Results)
// ---------------------------------------------------------------------

interface ResultLine {
  studentId: string;
  name: string;
  marks: Record<string, SheetRow | undefined>;
}

function ResultsPage({
  id,
  readOnly,
  onBack,
}: {
  id: string;
  readOnly: boolean;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const exam = useExam(id);
  const data = exam.data;
  const papers = (data?.subjects ?? []).filter((s) => s.canView);
  const sheets = useMarksSheets(papers.map((s) => s.id));
  const loading = exam.isPending || sheets.some((q) => q.isPending);

  const title = data ? t('exams.resultsTitle', { name: data.name }) : t('exams.results');
  const maxes = [...new Set(papers.map((s) => s.maxMarks))];
  const subtitle = data
    ? maxes.length === 1
      ? t('exams.resultsSub', { batch: data.batchName, max: maxes[0] })
      : data.batchName
    : undefined;

  const body = loading ? (
    <SkeletonList />
  ) : exam.isError || !data ? (
    <EmptyState icon={FileCheck2} message={t('exams.notFound')} />
  ) : (
    <ResultsBody
      exam={data}
      papers={papers}
      sheets={sheets.map((q) => q.data ?? [])}
      readOnly={readOnly}
      wide={wide}
    />
  );

  if (wide) {
    return (
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-4.5 px-8 pb-10 pt-2">
        <View className="flex-row items-center gap-2.5">
          <Button
            label={t('exams.title')}
            icon={ChevronLeft}
            variant="ghost"
            size="sm"
            onPress={onBack}
          />
        </View>
        <View>
          <Heading variant="page">{title}</Heading>
          {data ? (
            <Text variant="small" tone="muted">
              {data.batchName}
            </Text>
          ) : null}
        </View>
        {body}
      </ScrollView>
    );
  }
  return (
    <View className="flex-1">
      <SubHeader
        title={title}
        subtitle={subtitle}
        icon={ChevronLeft}
        backLabel={t('setup.manage.back')}
        onBack={onBack}
      />
      <ScrollView contentContainerClassName="w-full gap-3 px-4 pb-7 pt-2">{body}</ScrollView>
    </View>
  );
}

function ResultsBody({
  exam,
  papers,
  sheets,
  readOnly,
  wide,
}: {
  exam: ExamDetail;
  papers: ExamSubject[];
  sheets: SheetRow[][];
  readOnly: boolean;
  wide: boolean;
}) {
  const { t } = useTranslation();
  const lines = new Map<string, ResultLine>();
  papers.forEach((paper, index) => {
    for (const row of sheets[index] ?? []) {
      const line = lines.get(row.studentId) ?? {
        studentId: row.studentId,
        name: row.fullName,
        marks: {},
      };
      line.marks[paper.id] = row;
      lines.set(row.studentId, line);
    }
  });
  const students = [...lines.values()].sort((a, b) => a.name.localeCompare(b.name));

  let scored = 0;
  let possible = 0;
  let sat = 0;
  let passed = 0;
  let absent = 0;
  for (const line of students) {
    let any = false;
    let ok = true;
    let away = false;
    for (const paper of papers) {
      const row = line.marks[paper.id];
      if (row?.absent) away = true;
      if (row && !row.absent && row.marks !== null) {
        any = true;
        scored += row.marks;
        possible += paper.maxMarks;
        if (row.marks < paper.passMarks) ok = false;
      }
    }
    if (any) {
      sat += 1;
      if (ok) passed += 1;
    }
    if (away) absent += 1;
  }
  const percent = (n: number, of: number) => (of > 0 ? `${Math.round((n / of) * 100)}%` : '—');
  const stats: Stat[] = [
    {
      key: 'avg',
      value: percent(scored, possible),
      label: t('exams.stats.average'),
      icon: BarChart3,
      tone: 'b',
    },
    {
      key: 'pass',
      value: percent(passed, sat),
      label: t('exams.stats.passRate'),
      icon: Percent,
      tone: 'g',
    },
    {
      key: 'students',
      value: String(exam.students),
      label: t('exams.stats.students'),
      icon: Users,
      tone: 'y',
    },
    ...(wide
      ? [
          {
            key: 'absent',
            value: String(absent),
            label: t('exams.stats.absent'),
            icon: CircleSlash,
            tone: 'a' as const,
          },
        ]
      : []),
  ];

  const cell = (row: SheetRow | undefined) =>
    row?.absent ? t('exams.absent') : row && row.marks !== null ? formatMarks(row.marks) : '—';
  const total = (line: ResultLine) =>
    papers.reduce((sum, p) => {
      const row = line.marks[p.id];
      return sum + (row && !row.absent && row.marks !== null ? row.marks : 0);
    }, 0);
  const columns: TableColumn[] = [
    { key: 'name', label: t('exams.student'), width: 'w-36' },
    ...papers.map((p) => ({
      key: p.id,
      label: p.subjectName,
      width: 'w-24',
      align: wide ? ('right' as const) : undefined,
    })),
    ...(wide
      ? [{ key: 'total', label: t('exams.total'), width: 'w-24', align: 'right' as const }]
      : []),
  ];
  const table = (
    <TableCard
      title={
        wide
          ? maxSame(papers)
            ? t('exams.resultsSub', { batch: exam.batchName, max: papers[0]?.maxMarks })
            : exam.batchName
          : undefined
      }
      columns={columns}
      rows={students.map((line) => ({
        key: line.studentId,
        cells: {
          name: (
            <Text variant="bodyStrong" numberOfLines={1}>
              {line.name}
            </Text>
          ),
          ...Object.fromEntries(
            papers.map((p) => [
              p.id,
              <Text key={p.id} numeric numberOfLines={1}>
                {cell(line.marks[p.id])}
              </Text>,
            ]),
          ),
          total: (
            <Text numeric numberOfLines={1}>
              {formatMarks(total(line))}
            </Text>
          ),
        },
      }))}
      empty={
        <Text variant="small" tone="muted" className="text-center">
          {t('exams.noStudents')}
        </Text>
      }
    />
  );
  const side = (
    <>
      <PublishCard exam={exam} readOnly={readOnly} />
      {exam.canManage && exam.resultsPublishedAt ? (
        <ReportCards examId={exam.id} readOnly={readOnly} />
      ) : null}
    </>
  );

  if (wide) {
    return (
      <>
        <StatRow stats={stats} wide />
        <View className="flex-row items-start gap-4.5">
          <View className="min-w-0 flex-1">{table}</View>
          <View className="w-aside gap-4">{side}</View>
        </View>
      </>
    );
  }
  return (
    <>
      <StatRow stats={stats} wide={false} />
      {table}
      {side}
    </>
  );
}

const maxSame = (papers: ExamSubject[]) => new Set(papers.map((p) => p.maxMarks)).size === 1;

/** Canvas Publish card: the Results row with its status, and Publish with a confirm. */
function PublishCard({ exam, readOnly }: { exam: ExamDetail; readOnly: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const publish = usePublishResults();
  const publishError = useSaveError(publish.error);
  const [confirming, setConfirming] = useState(false);
  const expected = exam.students * exam.subjects.length;
  const missing =
    expected - exam.subjects.reduce((sum, s) => sum + Math.min(s.entered, exam.students), 0);
  const manage = exam.canManage && !readOnly;
  return (
    <Card className="gap-3.5">
      <Heading variant="heading">{t('exams.publishCard')}</Heading>
      <View className={cn('flex-row items-center gap-3')}>
        <IconTile icon={Send} tone="y" />
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong">{t('exams.results')}</Text>
          <Text variant="small" tone="muted">
            {t('exams.publishHint')}
          </Text>
        </View>
        {exam.resultsPublishedAt ? (
          <StatusLabel status="approved" label={t('exams.publishedShort')} />
        ) : (
          <StatusLabel status="pending" label={t('exams.notYet')} />
        )}
      </View>
      {manage && !exam.resultsPublishedAt ? (
        <Button label={t('exams.publish')} icon={Send} onPress={() => setConfirming(true)} />
      ) : null}
      {publishError ? (
        <Text tone="error" accessibilityRole="alert">
          {publishError}
        </Text>
      ) : null}
      <Dialog
        visible={confirming}
        title={t('exams.publish')}
        onClose={() => setConfirming(false)}
        icon={<IconTile icon={Send} tone="y" />}
        actions={
          <>
            <Button
              label={t('setup.cancel')}
              variant="outline"
              disabled={publish.isPending}
              onPress={() => setConfirming(false)}
            />
            <Button
              label={t('exams.publishYes')}
              icon={Send}
              loading={publish.isPending}
              onPress={() =>
                publish.mutate(exam.id, {
                  onSuccess: () => {
                    setConfirming(false);
                    toast.show(t('exams.publishedToast'), 'success');
                  },
                  onError: () => setConfirming(false),
                })
              }
            />
          </>
        }
      >
        {missing > 0 ? (
          <Banner tone="warning" message={t('exams.missingWarning', { count: missing })} />
        ) : null}
        <Text variant="small" tone="secondary">
          {t('exams.publishConfirm', { name: exam.name, count: exam.students })}
        </Text>
      </Dialog>
    </Card>
  );
}
