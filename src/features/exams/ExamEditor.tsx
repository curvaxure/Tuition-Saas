// Canvas A-ExamNew / W-A-ExamNew: a page of its own to set up or change an
// exam. Phones: close button and title, the name, the batch as chips, the
// dates side by side, then "Papers" (one row per subject of the batch with
// a switch; a switched-on paper opens its Out of, Pass marks and Date) and
// a sticky Cancel + Create exam bar. Wide: an "Exam" card and a "Papers"
// card in the main column, the buttons at the foot on the right.
import { Check, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { cleanText } from '@/lib/text';
import { SubjectBadge } from '@/components/SubjectArt';
import { useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  ChipGroup,
  DateField,
  Heading,
  Switch,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { StickyBar, SubHeader } from '@/features/setup/manage';
import { useBatches, useSubjects } from '@/features/setup/queries';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { ExamDetail } from '@/services/examsApi';

import { useSaveExam } from './queries';
import { defaultPass, maxOk } from './schema';

interface SubjectDraft {
  on: boolean;
  max: string;
  pass: string;
  date: string;
}

/** Set up or change an exam: batch, name, dates and papers. */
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
  const wide = useBreakpoint() !== 'phone';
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
    name:
      cleanText(name).length >= 1 && cleanText(name).length <= 80 ? null : t('exams.errors.name'),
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
        name: cleanText(name),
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

  const title = exam ? t('exams.editTitle') : t('exams.newTitle');
  const saveLabel = exam ? t('setup.manage.saveChanges') : t('exams.create');

  const examFields = (
    <>
      <TextField
        label={t('exams.name')}
        placeholder={t('exams.nameHint')}
        value={name}
        onChangeText={setName}
        maxLength={80}
        error={tried ? (errors.name ?? undefined) : undefined}
      />
      {exam ? (
        <View className="gap-1.5">
          <Text tone="secondary" className="font-semibold text-label">
            {t('exams.batch')}
          </Text>
          <Text variant="bodyStrong">{exam.batchName}</Text>
        </View>
      ) : (
        <View className="gap-1">
          <ChipGroup
            label={t('exams.batch')}
            value={batchId}
            onChange={(value) => {
              setBatchId(value);
              setDrafts({});
            }}
            options={(batches.data ?? [])
              .filter((b) => b.isActive)
              .map((b) => ({ value: b.id, label: b.name }))}
          />
          {tried && errors.batch ? (
            <Text variant="caption" tone="error" accessibilityRole="alert">
              {errors.batch}
            </Text>
          ) : null}
        </View>
      )}
      <View className="gap-1">
        <View className="flex-row gap-3">
          <DateField
            label={t('exams.startsOn')}
            value={startsOn}
            onChange={setStartsOn}
            className="min-w-0 flex-1"
          />
          <DateField
            label={t('exams.endsOn')}
            value={endsOn}
            onChange={setEndsOn}
            min={startsOn || undefined}
            className="min-w-0 flex-1"
          />
        </View>
        {tried && errors.dates ? (
          <Text variant="caption" tone="error" accessibilityRole="alert">
            {errors.dates}
          </Text>
        ) : null}
      </View>
    </>
  );

  const paperRows =
    batch === undefined ? (
      <View className="px-4 py-4">
        <Text variant="small" tone="muted">
          {t('exams.pickBatchFirst')}
        </Text>
      </View>
    ) : (
      batchSubjects.map((s, index) => {
        const d = draft(s.id);
        const error = tried && d.on ? subjectError(s.id) : null;
        const line = d.on
          ? [d.date ? formatDate(d.date) : null, t('exams.outOfShort', { max: d.max || '0' })]
              .filter(Boolean)
              .join(' · ')
          : t('exams.notInExam');
        return (
          <View
            key={s.id}
            className={cn('gap-3 px-4 py-3', index > 0 && 'border-t border-default')}
          >
            <View className="min-h-8 flex-row items-center gap-3">
              <SubjectBadge name={s.name} muted={!d.on} />
              <View className="min-w-0 flex-1">
                <Text variant="bodyStrong" numberOfLines={1}>
                  {s.name}
                </Text>
                <Text variant="small" tone="muted" numberOfLines={1}>
                  {line}
                </Text>
              </View>
              <Switch
                label={s.name}
                labelHidden
                value={d.on}
                onValueChange={(on) => setDraft(s.id, { on })}
              />
            </View>
            {d.on ? (
              <View className="gap-3 tablet:flex-row">
                <View className="flex-row gap-3 tablet:flex-1">
                  <View className="min-w-0 flex-1">
                    <TextField
                      label={t('exams.maxMarksShort')}
                      accessibilityLabel={t('exams.maxMarks', { subject: s.name })}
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
                  <View className="min-w-0 flex-1">
                    <TextField
                      label={t('exams.passMarksShort')}
                      accessibilityLabel={t('exams.passMarks', { subject: s.name })}
                      value={d.pass}
                      onChangeText={(pass) => setDraft(s.id, { pass })}
                      keyboardType="number-pad"
                      maxLength={4}
                    />
                  </View>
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
              <Text variant="caption" tone="error" accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
          </View>
        );
      })
    );

  const papersError =
    tried && errors.subjects && batch ? (
      <Text variant="caption" tone="error" accessibilityRole="alert">
        {errors.subjects}
      </Text>
    ) : null;
  const saveErrorLine = saveError ? (
    <Text tone="error" accessibilityRole="alert">
      {saveError}
    </Text>
  ) : null;
  const cancel = (
    <Button
      label={t('setup.cancel')}
      variant={wide ? 'outline' : 'ghost'}
      disabled={save.isPending}
      onPress={() => onDone(null)}
    />
  );
  const create = (
    <Button
      label={saveLabel}
      icon={Check}
      loading={save.isPending}
      className={wide ? undefined : 'flex-1'}
      onPress={onSave}
    />
  );

  if (wide) {
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full max-w-content self-center gap-4 px-8 pb-10 pt-2"
      >
        <Heading variant="page">{title}</Heading>
        <Card className="gap-3.5">
          <Heading variant="heading">{t('exams.examCard')}</Heading>
          {examFields}
        </Card>
        <Card padded={false}>
          <View className="px-4 pb-2 pt-4">
            <Heading variant="heading">{t('exams.papers')}</Heading>
          </View>
          <View className="border-t border-default">{paperRows}</View>
        </Card>
        {papersError}
        {saveErrorLine}
        <View className="flex-row justify-end gap-2.5">
          {cancel}
          {create}
        </View>
      </ScrollView>
    );
  }

  return (
    <View className="flex-1">
      <SubHeader
        title={title}
        icon={X}
        backLabel={t('setup.manage.closeForm')}
        onBack={() => onDone(null)}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full gap-4 px-4 pb-7 pt-2"
      >
        {examFields}
        <Text variant="eyebrow" tone="muted" className="mx-0.5 mt-2.5">
          {t('exams.papers')}
        </Text>
        <Card padded={false}>{paperRows}</Card>
        {papersError}
        {saveErrorLine}
      </ScrollView>
      <StickyBar>
        {cancel}
        {create}
      </StickyBar>
    </View>
  );
}
