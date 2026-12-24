import {
  ArrowLeft,
  Building2,
  FileCheck2,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  Send,
} from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  DateField,
  EmptyState,
  Heading,
  ListItem,
  Select,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { formatMarks } from '@/features/assignments/schema';
import { DeleteButton } from '@/features/content/parts';
import { useBatches, useSubjects } from '@/features/setup/queries';
import { useWorkingBranch } from '@/features/setup/parts';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { formatDate, formatMoment } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import type { ExamDetail, ExamRow, ExamSubject, SheetRow } from '@/services/examsApi';
import { openFile } from '@/services/openFile';

import {
  useCanManageExams,
  useDeleteExam,
  useExam,
  useExams,
  useMakeReportCards,
  useMarksSheet,
  usePublishResults,
  useReportCards,
  useSaveExam,
  useSaveMarks,
} from './queries';
import { defaultPass, marksOk, maxOk } from './schema';

type View_ =
  | { kind: 'list' }
  | { kind: 'exam'; id: string }
  | { kind: 'sheet'; examId: string; subject: ExamSubject }
  | { kind: 'edit'; exam: ExamDetail | null };

const range = (from: string, to: string) =>
  from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;

/**
 * Exams (staff: Admins of the branch, Academics switch to manage;
 * teachers: the batches they teach). List → exam (subjects, publish) →
 * marks sheet per subject.
 */
export function ExamsScreen({ section }: { section: 'staff' | 'teacher' }) {
  const { t } = useTranslation();
  const working = useWorkingBranch();
  const { year, isPastYear } = useActiveYear();
  const branchId = section === 'staff' ? working.branchId : null;
  const [view, setView] = useState<View_>({ kind: 'list' });
  const toList = () => setView({ kind: 'list' });

  return (
    <PageBody>
      {view.kind === 'list' ? (
        <>
          <Heading variant="title">{t('exams.title')}</Heading>
          {section === 'staff' && !working.loading && branchId === null ? (
            <EmptyState icon={Building2} message={t('exams.pickBranch')} />
          ) : (
            <ExamList
              section={section}
              branchId={branchId}
              yearId={section === 'staff' ? year?.id : undefined}
              readOnly={isPastYear && section === 'staff'}
              onOpen={(id) => setView({ kind: 'exam', id })}
              onAdd={() => setView({ kind: 'edit', exam: null })}
            />
          )}
        </>
      ) : view.kind === 'edit' ? (
        <ExamEditor
          branchId={view.exam?.branchId ?? branchId}
          yearId={year?.id}
          exam={view.exam}
          onDone={(id) =>
            id
              ? setView({ kind: 'exam', id })
              : view.exam
                ? setView({ kind: 'exam', id: view.exam.id })
                : toList()
          }
        />
      ) : view.kind === 'exam' ? (
        <ExamView
          id={view.id}
          readOnly={isPastYear && section === 'staff'}
          onBack={toList}
          onEdit={(exam) => setView({ kind: 'edit', exam })}
          onSheet={(subject) => setView({ kind: 'sheet', examId: view.id, subject })}
        />
      ) : (
        <MarksSheet
          subject={view.subject}
          readOnly={!view.subject.canEnter || (isPastYear && section === 'staff')}
          onBack={() => setView({ kind: 'exam', id: view.examId })}
        />
      )}
    </PageBody>
  );
}

function BackButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <View className="flex-row">
      <Button label={label} icon={ArrowLeft} variant="ghost" onPress={onPress} />
    </View>
  );
}

function ResultsStatus({ publishedAt }: { publishedAt: string | null }) {
  const { t } = useTranslation();
  return publishedAt ? (
    <StatusLabel status="approved" label={t('exams.published')} />
  ) : (
    <StatusLabel status="pending" label={t('exams.notPublished')} />
  );
}

// ---------------------------------------------------------------------
// List
// ---------------------------------------------------------------------

function ExamList({
  section,
  branchId,
  yearId,
  readOnly,
  onOpen,
  onAdd,
}: {
  section: 'staff' | 'teacher';
  branchId: string | null;
  yearId: string | undefined;
  readOnly: boolean;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const canManage = useCanManageExams();
  const exams = useExams(branchId, yearId, section === 'teacher' || yearId !== undefined);
  const [batch, setBatch] = useState('all');
  const all = useMemo(() => exams.data ?? [], [exams.data]);
  const batches = useMemo(
    () =>
      [...new Map(all.map((row) => [row.batchId, row.batchName])).entries()].sort((a, b) =>
        a[1].localeCompare(b[1]),
      ),
    [all],
  );
  const rows = all.filter((row) => batch === 'all' || row.batchId === batch);

  return (
    <View className="w-full max-w-reading gap-3">
      {section === 'staff' && canManage && !readOnly ? (
        <View className="flex-row">
          <Button label={t('exams.add')} icon={Plus} onPress={onAdd} />
        </View>
      ) : null}
      {batches.length > 1 ? (
        <View className="items-start">
          <Select
            label={t('exams.batch')}
            value={batch}
            onChange={setBatch}
            options={[
              { value: 'all', label: t('exams.allBatches') },
              ...batches.map(([value, label]) => ({ value, label })),
            ]}
          />
        </View>
      ) : null}
      <QueryView
        pending={exams.isPending}
        error={exams.isError}
        onRetry={() => void exams.refetch()}
      >
        {rows.length === 0 ? (
          <EmptyState icon={FileCheck2} message={t('exams.none')} />
        ) : (
          <Card padded={false} className="gap-0">
            {rows.map((row, index) => (
              <ExamItem key={row.id} row={row} last={index === rows.length - 1} onOpen={onOpen} />
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}

function ExamItem({
  row,
  last,
  onOpen,
}: {
  row: ExamRow;
  last: boolean;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <ListItem
      icon={FileCheck2}
      title={row.name}
      subtitle={[
        row.batchName,
        range(row.startsOn, row.endsOn),
        row.marksExpected
          ? t('exams.progress', { entered: row.marksEntered ?? 0, expected: row.marksExpected })
          : null,
      ]
        .filter(Boolean)
        .join(' · ')}
      subtitleLines={2}
      right={<ResultsStatus publishedAt={row.resultsPublishedAt} />}
      onPress={() => onOpen(row.id)}
      className={last ? undefined : 'border-b border-default'}
    />
  );
}

// ---------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------

interface SubjectDraft {
  on: boolean;
  max: string;
  pass: string;
  date: string;
}

/** Set up or change an exam: batch, name, dates and subjects. */
export function ExamEditor({
  branchId,
  yearId,
  exam,
  onDone,
}: {
  branchId: string | null;
  yearId: string | undefined;
  exam: ExamDetail | null;
  /** The saved exam's id, or null on cancel. */
  onDone: (id: string | null) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveExam();
  const saveError = useSaveError(save.error);
  const batches = useBatches(branchId, yearId);
  const subjects = useSubjects(branchId ? [branchId] : []);
  const [batchId, setBatchId] = useState(exam?.batchId ?? '');
  const [name, setName] = useState(exam?.name ?? '');
  const [startsOn, setStartsOn] = useState(exam?.startsOn ?? '');
  const [endsOn, setEndsOn] = useState(exam?.endsOn ?? '');
  const [drafts, setDrafts] = useState<Record<string, SubjectDraft>>(() =>
    Object.fromEntries(
      (exam?.subjects ?? []).map((s) => [
        s.subjectId,
        { on: true, max: String(s.maxMarks), pass: String(s.passMarks), date: s.examDate ?? '' },
      ]),
    ),
  );
  const [tried, setTried] = useState(false);

  const batch = (batches.data ?? []).find((b) => b.id === batchId);
  const subjectName = (id: string) => subjects.data?.find((s) => s.id === id)?.name ?? '';
  const batchSubjects = (batch?.subjectIds ?? [])
    .map((id) => ({ id, name: subjectName(id) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const chosen = batchSubjects.filter((s) => drafts[s.id]?.on);
  const draft = (id: string): SubjectDraft =>
    drafts[id] ?? { on: false, max: '100', pass: '35', date: '' };
  const setDraft = (id: string, patch: Partial<SubjectDraft>) =>
    setDrafts((all) => ({ ...all, [id]: { ...draft(id), ...patch } }));

  const errors = {
    batch: batchId ? null : t('exams.errors.batch'),
    name: name.trim().length >= 1 && name.trim().length <= 80 ? null : t('exams.errors.name'),
    dates: startsOn && endsOn && endsOn >= startsOn ? null : t('exams.errors.dates'),
    subjects: chosen.length > 0 ? null : t('exams.errors.subjects'),
  };
  const subjectError = (id: string) => {
    const d = draft(id);
    if (!maxOk(d.max)) return t('exams.errors.max');
    if (!/^\d{1,4}$/.test(d.pass.trim()) || Number(d.pass) > Number(d.max))
      return t('exams.errors.pass');
    if (d.date && (d.date < startsOn || d.date > endsOn)) return t('exams.errors.subjectDate');
    return null;
  };
  const valid =
    Object.values(errors).every((e) => e === null) &&
    chosen.every((s) => subjectError(s.id) === null);

  const onSave = () => {
    setTried(true);
    if (!valid) return;
    save.mutate(
      {
        id: exam?.id ?? null,
        batchId,
        name: name.trim(),
        startsOn,
        endsOn,
        subjects: chosen.map((s) => {
          const d = draft(s.id);
          return {
            subjectId: s.id,
            maxMarks: Number(d.max),
            passMarks: Number(d.pass),
            examDate: d.date || null,
          };
        }),
      },
      {
        onSuccess: (id) => {
          toast.show(exam ? t('exams.saved') : t('exams.created'), 'success');
          onDone(id);
        },
      },
    );
  };

  return (
    <View className="w-full max-w-reading gap-3">
      <BackButton label={t('exams.title')} onPress={() => onDone(null)} />
      <Card className="gap-4">
        <Text variant="heading">{exam ? t('exams.editTitle') : t('exams.newTitle')}</Text>
        {exam ? (
          <Text tone="secondary">{exam.batchName}</Text>
        ) : (
          <Select
            variant="field"
            label={t('exams.batch')}
            placeholder={t('exams.chooseBatch')}
            value={batchId}
            onChange={(value) => {
              setBatchId(value);
              setDrafts({});
            }}
            options={(batches.data ?? [])
              .filter((b) => b.isActive)
              .map((b) => ({ value: b.id, label: b.name }))}
            error={tried ? (errors.batch ?? undefined) : undefined}
          />
        )}
        <TextField
          label={t('exams.name')}
          hint={t('exams.nameHint')}
          value={name}
          onChangeText={setName}
          maxLength={80}
          error={tried ? (errors.name ?? undefined) : undefined}
        />
        <View className="gap-4 tablet:flex-row">
          <DateField
            label={t('exams.startsOn')}
            value={startsOn}
            onChange={setStartsOn}
            className="flex-1"
          />
          <DateField
            label={t('exams.endsOn')}
            value={endsOn}
            onChange={setEndsOn}
            min={startsOn || undefined}
            className="flex-1"
          />
        </View>
        {tried && errors.dates ? (
          <Text variant="small" tone="error">
            {errors.dates}
          </Text>
        ) : null}
        <View className="gap-2">
          <Text variant="bodyStrong">{t('exams.subjects')}</Text>
          {batch === undefined ? (
            <Text tone="secondary">{t('exams.pickBatchFirst')}</Text>
          ) : (
            batchSubjects.map((s) => {
              const d = draft(s.id);
              const error = tried && d.on ? subjectError(s.id) : null;
              return (
                <View key={s.id} className="gap-2 rounded-md border border-default p-3">
                  <Checkbox
                    label={s.name}
                    checked={d.on}
                    onChange={(on) => setDraft(s.id, { on })}
                  />
                  {d.on ? (
                    <View className="gap-3 tablet:flex-row">
                      <View className="tablet:flex-1">
                        <TextField
                          label={t('exams.maxMarks', { subject: s.name })}
                          value={d.max}
                          onChangeText={(max) =>
                            setDraft(
                              s.id,
                              maxOk(max) && d.pass === String(defaultPass(Number(d.max)))
                                ? { max, pass: String(defaultPass(Number(max))) }
                                : { max },
                            )
                          }
                          keyboardType="number-pad"
                          maxLength={4}
                        />
                      </View>
                      <View className="tablet:flex-1">
                        <TextField
                          label={t('exams.passMarks', { subject: s.name })}
                          value={d.pass}
                          onChangeText={(pass) => setDraft(s.id, { pass })}
                          keyboardType="number-pad"
                          maxLength={4}
                        />
                      </View>
                      <DateField
                        label={t('exams.subjectDate', { subject: s.name })}
                        value={d.date}
                        onChange={(date) => setDraft(s.id, { date })}
                        min={startsOn || undefined}
                        max={endsOn || undefined}
                        className="tablet:flex-1"
                      />
                    </View>
                  ) : null}
                  {error ? (
                    <Text variant="small" tone="error">
                      {error}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )}
          {tried && errors.subjects && batch ? (
            <Text variant="small" tone="error">
              {errors.subjects}
            </Text>
          ) : null}
        </View>
        {saveError ? (
          <Text tone="error" accessibilityRole="alert">
            {saveError}
          </Text>
        ) : null}
        <View className="flex-row flex-wrap gap-2">
          <Button label={t('setup.save')} loading={save.isPending} onPress={onSave} />
          <Button
            label={t('fees.form.cancel')}
            variant="ghost"
            disabled={save.isPending}
            onPress={() => onDone(null)}
          />
        </View>
      </Card>
    </View>
  );
}

// ---------------------------------------------------------------------
// One exam
// ---------------------------------------------------------------------

function ExamView({
  id,
  readOnly,
  onBack,
  onEdit,
  onSheet,
}: {
  id: string;
  readOnly: boolean;
  onBack: () => void;
  onEdit: (exam: ExamDetail) => void;
  onSheet: (subject: ExamSubject) => void;
}) {
  const { t } = useTranslation();
  const exam = useExam(id);
  const data = exam.data;
  return (
    <View className="w-full max-w-reading gap-3">
      <BackButton label={t('exams.title')} onPress={onBack} />
      <QueryView pending={exam.isPending} error={exam.isError} onRetry={() => void exam.refetch()}>
        {data ? (
          <>
            <ExamHeader
              exam={data}
              readOnly={readOnly}
              onEdit={() => onEdit(data)}
              onDeleted={onBack}
            />
            <Heading variant="heading">{t('exams.subjects')}</Heading>
            <Card padded={false} className="gap-0">
              {data.subjects.map((s, index) => (
                <ListItem
                  key={s.id}
                  title={s.subjectName}
                  subtitle={[
                    t('exams.outOf', { max: s.maxMarks, pass: s.passMarks }),
                    s.examDate ? formatDate(s.examDate) : null,
                    t('exams.entered', { entered: s.entered, students: data.students }),
                    s.average !== null
                      ? t('exams.average', { average: formatMarks(s.average) })
                      : null,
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
                  onPress={s.canView ? () => onSheet(s) : undefined}
                  className={
                    index < data.subjects.length - 1 ? 'border-b border-default' : undefined
                  }
                />
              ))}
            </Card>
            {data.canManage && data.resultsPublishedAt ? (
              <ReportCards examId={data.id} readOnly={readOnly} />
            ) : null}
          </>
        ) : (
          <EmptyState icon={FileCheck2} message={t('exams.notFound')} />
        )}
      </QueryView>
    </View>
  );
}

function ExamHeader({
  exam,
  readOnly,
  onEdit,
  onDeleted,
}: {
  exam: ExamDetail;
  readOnly: boolean;
  onEdit: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const publish = usePublishResults();
  const remove = useDeleteExam();
  const publishError = useSaveError(publish.error);
  const [confirming, setConfirming] = useState(false);
  const expected = exam.students * exam.subjects.length;
  const missing =
    expected - exam.subjects.reduce((sum, s) => sum + Math.min(s.entered, exam.students), 0);
  const manage = exam.canManage && !readOnly;

  return (
    <Card className="gap-3">
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="min-w-0 flex-1 gap-1">
          <Heading variant="title">{exam.name}</Heading>
          <Text tone="secondary">
            {exam.batchName} · {range(exam.startsOn, exam.endsOn)}
          </Text>
        </View>
        <ResultsStatus publishedAt={exam.resultsPublishedAt} />
      </View>
      {manage ? (
        <View className="gap-3">
          {publishError ? (
            <Text tone="error" accessibilityRole="alert">
              {publishError}
            </Text>
          ) : null}
          {confirming ? (
            <View className="gap-3">
              {missing > 0 ? (
                <Banner tone="warning" message={t('exams.missingWarning', { count: missing })} />
              ) : null}
              <Text>{t('exams.publishConfirm', { name: exam.name, count: exam.students })}</Text>
              <View className="flex-row flex-wrap gap-2">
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
                    })
                  }
                />
                <Button
                  label={t('fees.form.cancel')}
                  variant="ghost"
                  disabled={publish.isPending}
                  onPress={() => setConfirming(false)}
                />
              </View>
            </View>
          ) : (
            <View className="flex-row flex-wrap gap-2">
              {exam.resultsPublishedAt ? null : (
                <Button
                  label={t('exams.publish')}
                  icon={Send}
                  onPress={() => setConfirming(true)}
                />
              )}
              <Button label={t('exams.edit')} icon={Pencil} variant="secondary" onPress={onEdit} />
            </View>
          )}
          {confirming ? null : (
            <DeleteButton
              label={t('content.delete')}
              question={t('exams.deleteConfirm', { name: exam.name })}
              deleting={remove.isPending}
              onDelete={() =>
                remove.mutate(exam.id, {
                  onSuccess: () => {
                    toast.show(t('content.deleted'));
                    onDeleted();
                  },
                  onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
                })
              }
            />
          )}
        </View>
      ) : null}
    </Card>
  );
}

// ---------------------------------------------------------------------
// Report cards (Unit 32)
// ---------------------------------------------------------------------

/** Who has a report card, and making them (again). Academics staff only. */
export function ReportCards({ examId, readOnly }: { examId: string; readOnly: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const cards = useReportCards(examId);
  const make = useMakeReportCards();
  const makeError = useSaveError(make.error);
  const rows = cards.data ?? [];
  const made = rows.filter((row) => row.fileId !== null).length;
  const outdated = rows.filter((row) => row.fileId !== null && row.outdated);

  const open = (fileId: string) =>
    openFile(fileId).catch((error: unknown) =>
      toast.show(t(toAppError(error).messageKey), 'error'),
    );

  return (
    <View className="gap-3">
      <Heading variant="heading">{t('reportCards.title')}</Heading>
      <QueryView
        pending={cards.isPending}
        error={cards.isError}
        onRetry={() => void cards.refetch()}
      >
        <Card className="gap-3">
          <Text>{t('reportCards.made', { made, count: rows.length })}</Text>
          {outdated.length > 0 ? (
            <Text tone="warning">{t('reportCards.outdatedCount', { count: outdated.length })}</Text>
          ) : null}
          {readOnly ? null : (
            <View className="gap-2">
              {makeError ? (
                <Text tone="error" accessibilityRole="alert">
                  {makeError}
                </Text>
              ) : null}
              <View className="flex-row flex-wrap items-center gap-2">
                {outdated.length > 0 ? (
                  <Button
                    label={t('reportCards.makeOutdated')}
                    icon={RefreshCw}
                    loading={make.isPending}
                    onPress={() =>
                      make.mutate(
                        { examId, studentIds: outdated.map((row) => row.studentId) },
                        {
                          onSuccess: (answer) =>
                            answer.failed.length > 0
                              ? toast.show(
                                  t('reportCards.someFailed', { count: answer.failed.length }),
                                  'error',
                                )
                              : toast.show(
                                  t('reportCards.madeToast', { count: answer.made }),
                                  'success',
                                ),
                        },
                      )
                    }
                  />
                ) : null}
                <Button
                  label={made > 0 ? t('reportCards.makeAgain') : t('reportCards.make')}
                  icon={made > 0 ? RefreshCw : FileText}
                  variant={made > 0 ? 'secondary' : 'primary'}
                  loading={make.isPending}
                  disabled={rows.length === 0}
                  onPress={() =>
                    make.mutate(
                      { examId },
                      {
                        onSuccess: (answer) =>
                          answer.failed.length > 0
                            ? toast.show(
                                t('reportCards.someFailed', { count: answer.failed.length }),
                                'error',
                              )
                            : toast.show(
                                t('reportCards.madeToast', { count: answer.made }),
                                'success',
                              ),
                      },
                    )
                  }
                />
              </View>
              <Text variant="small" tone="secondary">
                {make.isPending ? t('reportCards.making') : t('reportCards.help')}
              </Text>
            </View>
          )}
        </Card>
        {rows.length > 0 ? (
          <Card padded={false} className="gap-0">
            {rows.map((row, index) => (
              <ListItem
                key={row.studentId}
                title={row.fullName}
                subtitle={[
                  row.admissionNo,
                  row.madeAt ? t('reportCards.madeAt', { when: formatMoment(row.madeAt) }) : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                right={
                  row.fileId ? (
                    <View className="flex-row items-center gap-2">
                      {row.outdated ? (
                        <StatusLabel status="late" label={t('reportCards.outdated')} />
                      ) : null}
                      <Button
                        label={t('reportCards.open')}
                        accessibilityLabel={t('reportCards.openFor', { name: row.fullName })}
                        icon={FileText}
                        variant="ghost"
                        onPress={() => void open(row.fileId ?? '')}
                      />
                    </View>
                  ) : (
                    <StatusLabel status="notYet" label={t('reportCards.notMade')} />
                  )
                }
                className={index < rows.length - 1 ? 'border-b border-default' : undefined}
              />
            ))}
          </Card>
        ) : null}
      </QueryView>
    </View>
  );
}

// ---------------------------------------------------------------------
// Marks sheet
// ---------------------------------------------------------------------

interface Entry {
  text: string;
  absent: boolean;
}

const entryOf = (row: SheetRow): Entry => ({
  text: row.marks === null ? '' : formatMarks(row.marks),
  absent: row.absent,
});

/** Every student of the batch with marks or Absent for one subject, saved together. */
export function MarksSheet({
  subject,
  readOnly,
  onBack,
}: {
  subject: ExamSubject;
  readOnly: boolean;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const sheet = useMarksSheet(subject.id);
  return (
    <View className="w-full max-w-reading gap-3">
      <BackButton label={t('exams.backToExam')} onPress={onBack} />
      <Heading variant="title">{subject.subjectName}</Heading>
      <Text tone="secondary">
        {t('exams.outOf', { max: subject.maxMarks, pass: subject.passMarks })}
      </Text>
      <QueryView
        pending={sheet.isPending}
        error={sheet.isError}
        onRetry={() => void sheet.refetch()}
      >
        {sheet.data ? (
          <SheetForm key={subject.id} subject={subject} rows={sheet.data} readOnly={readOnly} />
        ) : null}
      </QueryView>
    </View>
  );
}

function SheetForm({
  subject,
  rows,
  readOnly,
}: {
  subject: ExamSubject;
  rows: SheetRow[];
  readOnly: boolean;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveMarks();
  const saveError = useSaveError(save.error);
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(rows.map((row) => [row.studentId, entryOf(row)])),
  );
  const [tried, setTried] = useState(false);
  const bad = (id: string) => {
    const e = entries[id];
    return (
      e !== undefined && !e.absent && e.text.trim() !== '' && !marksOk(e.text, subject.maxMarks)
    );
  };
  const changed = rows.filter((row) => {
    const now = entries[row.studentId];
    const was = entryOf(row);
    return (
      now !== undefined &&
      (now.absent !== was.absent || (!now.absent && now.text.trim() !== was.text))
    );
  });
  const filled = rows.filter((row) => {
    const e = entries[row.studentId];
    return e !== undefined && (e.absent || e.text.trim() !== '');
  }).length;

  const onSave = () => {
    setTried(true);
    if (rows.some((row) => bad(row.studentId)) || changed.length === 0) return;
    save.mutate(
      {
        examSubjectId: subject.id,
        rows: changed.map((row) => {
          const e = entries[row.studentId] ?? { text: '', absent: false };
          return {
            studentId: row.studentId,
            absent: e.absent,
            marks: e.absent || e.text.trim() === '' ? null : Number(e.text),
          };
        }),
      },
      {
        onSuccess: () => {
          setTried(false);
          toast.show(t('exams.marksSaved', { count: changed.length }), 'success');
        },
      },
    );
  };

  if (rows.length === 0) return <EmptyState icon={FileCheck2} message={t('exams.noStudents')} />;

  return (
    <View className="gap-3">
      <Text tone="secondary">{t('exams.filled', { filled, students: rows.length })}</Text>
      {readOnly ? <Banner tone="info" message={t('exams.readOnly')} /> : null}
      <Card padded={false} className="gap-0">
        {rows.map((row, index) => {
          const e = entries[row.studentId] ?? { text: '', absent: false };
          return (
            <View
              key={row.studentId}
              className={`flex-row flex-wrap items-center gap-3 px-4 py-2 ${index < rows.length - 1 ? 'border-b border-default' : ''}`}
            >
              <View className="min-w-[140px] flex-1">
                <Text variant="bodyStrong">{row.fullName}</Text>
                <Text variant="small" tone="secondary">
                  {row.admissionNo}
                </Text>
              </View>
              {readOnly ? (
                <Text numeric>
                  {e.absent ? t('exams.absent') : e.text ? `${e.text} / ${subject.maxMarks}` : '—'}
                </Text>
              ) : (
                <>
                  <View className="w-28">
                    <TextField
                      label={t('exams.marks')}
                      accessibilityLabel={t('exams.marksFor', { name: row.fullName })}
                      value={e.absent ? '' : e.text}
                      onChangeText={(text) =>
                        setEntries((all) => ({ ...all, [row.studentId]: { text, absent: false } }))
                      }
                      keyboardType="decimal-pad"
                      maxLength={6}
                      disabled={e.absent}
                      error={
                        tried && bad(row.studentId)
                          ? t('exams.errors.marks', { max: subject.maxMarks })
                          : undefined
                      }
                    />
                  </View>
                  <Checkbox
                    label={t('exams.absent')}
                    accessibilityLabel={t('exams.absentFor', { name: row.fullName })}
                    checked={e.absent}
                    onChange={(absent) =>
                      setEntries((all) => ({
                        ...all,
                        [row.studentId]: { text: absent ? '' : e.text, absent },
                      }))
                    }
                  />
                </>
              )}
            </View>
          );
        })}
      </Card>
      {readOnly ? null : (
        <>
          {saveError ? (
            <Text tone="error" accessibilityRole="alert">
              {saveError}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap items-center gap-3">
            <Button
              label={t('exams.saveMarks')}
              loading={save.isPending}
              disabled={changed.length === 0}
              onPress={onSave}
            />
            <Text variant="small" tone="muted">
              {changed.length ? t('exams.unsaved', { count: changed.length }) : t('exams.allSaved')}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}
