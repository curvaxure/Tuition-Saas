// Teacher Exams (canvas T-Exams, W-T-Marks): the exams of the batches the
// teacher teaches → one exam's subjects → the marks sheet of a subject
// drawn to the canvas (entered count and average with a yellow bar, a row
// per student with roll number, a compact marks box and Absent, Save at
// the foot on phones and in the side column on the web).
import { FileCheck2 } from 'lucide-react-native';
import { memo, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  EmptyState,
  ListItem,
  ProgressBar,
  Select,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { formatMarks } from '@/features/assignments/schema';
import {
  BackRow,
  PanelCard,
  StickyBar,
  TeacherPage,
  TwoColumns,
  useWide,
} from '@/features/teacher/parts';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import type { ExamDetail, ExamRow, ExamSubject, SheetRow } from '@/services/examsApi';
import { useTheme } from '@/theme/ThemeProvider';

import { useExam, useExams, useMarksSheet, useSaveMarks } from './queries';
import { marksOk } from './schema';

type Screen =
  | { kind: 'list' }
  | { kind: 'exam'; id: string }
  | { kind: 'sheet'; exam: ExamDetail; subject: ExamSubject };

const range = (from: string, to: string) =>
  from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;

function ResultsStatus({ publishedAt }: { publishedAt: string | null }) {
  const { t } = useTranslation();
  return publishedAt ? (
    <StatusLabel status="approved" label={t('exams.published')} />
  ) : (
    <StatusLabel status="pending" label={t('exams.notPublished')} />
  );
}

export function TeacherExamsScreen() {
  const [screen, setScreen] = useState<Screen>({ kind: 'list' });
  if (screen.kind === 'sheet') {
    return (
      <Sheet
        exam={screen.exam}
        subject={screen.subject}
        onBack={() => setScreen({ kind: 'exam', id: screen.exam.id })}
      />
    );
  }
  return (
    <TeacherPage narrow>
      {screen.kind === 'list' ? (
        <ExamList onOpen={(id) => setScreen({ kind: 'exam', id })} />
      ) : (
        <Exam
          id={screen.id}
          onBack={() => setScreen({ kind: 'list' })}
          onSheet={(exam, subject) => setScreen({ kind: 'sheet', exam, subject })}
        />
      )}
    </TeacherPage>
  );
}

function ExamList({ onOpen }: { onOpen: (id: string) => void }) {
  const { t } = useTranslation();
  const exams = useExams(null, undefined, true);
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
    <>
      <Text variant="small" tone="muted" className="font-medium">
        {t('exams.teacher.sub')}
      </Text>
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
          <Card padded={false}>
            {rows.map((row, index) => (
              <ExamItem key={row.id} row={row} divider={index > 0} onOpen={onOpen} />
            ))}
          </Card>
        )}
      </QueryView>
    </>
  );
}

const ExamItem = memo(function ExamItem({
  row,
  divider,
  onOpen,
}: {
  row: ExamRow;
  divider: boolean;
  onOpen: (id: string) => void;
}) {
  return (
    <ListItem
      divider={divider}
      icon={FileCheck2}
      iconTone="p"
      title={row.name}
      subtitle={`${row.batchName} · ${range(row.startsOn, row.endsOn)}`}
      right={<ResultsStatus publishedAt={row.resultsPublishedAt} />}
      onPress={() => onOpen(row.id)}
    />
  );
});

function Exam({
  id,
  onBack,
  onSheet,
}: {
  id: string;
  onBack: () => void;
  onSheet: (exam: ExamDetail, subject: ExamSubject) => void;
}) {
  const { t } = useTranslation();
  const exam = useExam(id);
  const data = exam.data;
  return (
    <>
      <BackRow
        title={data?.name ?? t('exams.title')}
        sub={data ? `${data.batchName} · ${range(data.startsOn, data.endsOn)}` : undefined}
        onBack={onBack}
        right={data ? <ResultsStatus publishedAt={data.resultsPublishedAt} /> : undefined}
      />
      <QueryView pending={exam.isPending} error={exam.isError} onRetry={() => void exam.refetch()}>
        {data ? (
          <PanelCard title={t('exams.teacher.yourSubjects')}>
            {data.subjects.filter((s) => s.canView).length === 0 ? (
              <Text variant="small" tone="muted" className="px-4 pb-4">
                {t('exams.teacher.noSubjects')}
              </Text>
            ) : (
              data.subjects
                .filter((s) => s.canView)
                .map((s) => (
                  <ListItem
                    key={s.id}
                    divider
                    title={s.subjectName}
                    subtitle={[
                      t('exams.teacher.outOf', { max: s.maxMarks }),
                      s.examDate ? formatDate(s.examDate) : null,
                      t('exams.entered', { entered: s.entered, students: data.students }),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    right={
                      s.entered >= data.students && data.students > 0 ? (
                        <StatusLabel status="marked" label={t('exams.complete')} />
                      ) : (
                        <StatusLabel status="notYet" label={t('exams.incomplete')} />
                      )
                    }
                    onPress={() => onSheet(data, s)}
                  />
                ))
            )}
          </PanelCard>
        ) : (
          <EmptyState icon={FileCheck2} message={t('exams.notFound')} />
        )}
      </QueryView>
    </>
  );
}

interface Entry {
  text: string;
  absent: boolean;
}

const entryOf = (row: SheetRow): Entry => ({
  text: row.marks === null ? '' : formatMarks(row.marks),
  absent: row.absent,
});

function Sheet({
  exam,
  subject,
  onBack,
}: {
  exam: ExamDetail;
  subject: ExamSubject;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const sheet = useMarksSheet(subject.id);
  const head = (
    <BackRow
      title={`${exam.name} · ${subject.subjectName}`}
      sub={t('exams.teacher.sheetSub', { batch: exam.batchName, max: subject.maxMarks })}
      onBack={onBack}
    />
  );
  return sheet.data ? (
    <SheetForm
      key={subject.id}
      head={head}
      batchName={exam.batchName}
      subject={subject}
      rows={sheet.data}
    />
  ) : (
    <TeacherPage>
      {head}
      <QueryView
        pending={sheet.isPending}
        error={sheet.isError}
        onRetry={() => void sheet.refetch()}
      >
        {null}
      </QueryView>
    </TeacherPage>
  );
}

function SheetForm({
  head,
  batchName,
  subject,
  rows,
}: {
  head: ReactNode;
  batchName: string;
  subject: ExamSubject;
  rows: SheetRow[];
}) {
  const { t } = useTranslation();
  const wide = useWide();
  const toast = useToast();
  const save = useSaveMarks();
  const saveError = useSaveError(save.error);
  const readOnly = !subject.canEnter;
  const [entries, setEntries] = useState<Record<string, Entry>>(() =>
    Object.fromEntries(rows.map((row) => [row.studentId, entryOf(row)])),
  );
  const [tried, setTried] = useState(false);
  const entry = (id: string) => entries[id] ?? { text: '', absent: false };
  const bad = (id: string) => {
    const e = entry(id);
    return !e.absent && e.text.trim() !== '' && !marksOk(e.text, subject.maxMarks);
  };
  const changed = rows.filter((row) => {
    const now = entry(row.studentId);
    const was = entryOf(row);
    return now.absent !== was.absent || (!now.absent && now.text.trim() !== was.text);
  });
  const filled = rows.filter((row) => {
    const e = entry(row.studentId);
    return e.absent || e.text.trim() !== '';
  }).length;
  const scored = rows
    .map((row) => entry(row.studentId))
    .filter((e) => !e.absent && marksOk(e.text, subject.maxMarks));
  const average =
    scored.length > 0
      ? formatMarks(
          Math.round((scored.reduce((sum, e) => sum + Number(e.text), 0) / scored.length) * 10) /
            10,
        )
      : '–';

  const onSave = () => {
    setTried(true);
    if (rows.some((row) => bad(row.studentId)) || changed.length === 0) return;
    save.mutate(
      {
        examSubjectId: subject.id,
        rows: changed.map((row) => {
          const e = entry(row.studentId);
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

  const enteredText = t('exams.teacher.enteredOf', { filled, students: rows.length });
  const progress = (
    <Card className="gap-2">
      <View className="flex-row items-center justify-between gap-2">
        <Text variant={wide ? 'caption' : 'small'} tone="muted">
          {wide ? t('exams.teacher.averageSoFar') : enteredText}
        </Text>
        <Text variant="caption" tone="muted">
          {wide ? '' : `${t('exams.teacher.average')} `}
          <Text variant="caption" numeric className="font-bold text-primary">
            {average}
          </Text>
        </Text>
      </View>
      <ProgressBar
        tone="accent"
        value={rows.length ? filled / rows.length : 0}
        label={enteredText}
      />
    </Card>
  );
  const list =
    rows.length === 0 ? (
      <EmptyState icon={FileCheck2} message={t('exams.noStudents')} />
    ) : (
      <PanelCard
        title={wide ? t('exams.teacher.enterFor', { batch: batchName }) : undefined}
        right={
          wide ? (
            <StatusLabel status={filled >= rows.length ? 'marked' : 'notYet'} label={enteredText} />
          ) : undefined
        }
      >
        {rows.map((row, index) => {
          const e = entry(row.studentId);
          return (
            <View
              key={row.studentId}
              className={cn(
                'min-h-14 flex-row items-center gap-3 px-4 py-2',
                (index > 0 || wide) && 'border-t border-default',
              )}
            >
              <Text variant="caption" tone="muted" numeric className="w-5">
                {String(index + 1)}
              </Text>
              <View className="min-w-0 flex-1">
                <Text variant="bodyStrong" numberOfLines={1}>
                  {row.fullName}
                </Text>
                {tried && bad(row.studentId) ? (
                  <Text variant="small" tone="error" accessibilityRole="alert">
                    {t('exams.errors.marks', { max: subject.maxMarks })}
                  </Text>
                ) : null}
              </View>
              {readOnly ? (
                <Text numeric className="font-bold">
                  {e.absent ? t('exams.absent') : e.text ? `${e.text} / ${subject.maxMarks}` : '—'}
                </Text>
              ) : (
                <>
                  <MarksBox
                    label={t('exams.marksFor', { name: row.fullName })}
                    value={e.absent ? '' : e.text}
                    disabled={e.absent}
                    error={tried && bad(row.studentId)}
                    onChange={(text) =>
                      setEntries((all) => ({ ...all, [row.studentId]: { text, absent: false } }))
                    }
                  />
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
      </PanelCard>
    );
  const error = saveError ? (
    <Text tone="error" accessibilityRole="alert">
      {saveError}
    </Text>
  ) : null;
  const note = (
    <Text variant="small" tone="muted">
      {changed.length ? t('exams.unsaved', { count: changed.length }) : t('exams.allSaved')}
    </Text>
  );
  const saveButton = (
    <Button
      label={t('exams.saveMarks')}
      size={wide ? 'lg' : 'md'}
      loading={save.isPending}
      disabled={changed.length === 0}
      fullWidth={wide}
      className={wide ? undefined : 'flex-1'}
      onPress={onSave}
    />
  );

  if (wide) {
    return (
      <TeacherPage>
        {head}
        {readOnly ? <Banner tone="info" message={t('exams.readOnly')} /> : null}
        <TwoColumns
          main={list}
          side={
            <>
              {progress}
              {readOnly ? null : (
                <>
                  {error}
                  {saveButton}
                  {note}
                </>
              )}
            </>
          }
        />
      </TeacherPage>
    );
  }
  return (
    <View className="flex-1">
      <TeacherPage>
        {head}
        {readOnly ? <Banner tone="info" message={t('exams.readOnly')} /> : null}
        {progress}
        {list}
        {readOnly ? null : (
          <>
            {error}
            {note}
          </>
        )}
      </TeacherPage>
      {readOnly ? null : <StickyBar>{saveButton}</StickyBar>}
    </View>
  );
}

/** Canvas compact marks box (.input 84 × 44, the number right-aligned, bold). */
function MarksBox({
  label,
  value,
  disabled,
  error,
  onChange,
}: {
  label: string;
  value: string;
  disabled: boolean;
  error: boolean;
  onChange: (text: string) => void;
}) {
  const { colors } = useTheme();
  return (
    <TextInput
      accessibilityLabel={label}
      aria-disabled={disabled}
      editable={!disabled}
      value={value}
      onChangeText={onChange}
      keyboardType="decimal-pad"
      maxLength={6}
      placeholder="–"
      placeholderTextColor={colors['--text-muted']}
      style={{ borderWidth: 1.5 }}
      className={cn(
        'h-11 w-24 rounded-xl bg-surface px-2.5 text-right font-bold text-body text-primary web:outline-none',
        error ? 'border-error' : 'border-strong',
        disabled && 'bg-subtle opacity-50',
      )}
    />
  );
}
