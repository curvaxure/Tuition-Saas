import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  Info,
  X,
} from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import type { z } from 'zod';

import {
  Button,
  Card,
  Checkbox,
  Heading,
  Icon,
  ListItem,
  Select,
  Stepper,
  Text,
  useToast,
} from '@/components/ui';
import { Dialog } from '@/components/Dialog';
import { useCopyYearSetup } from '@/features/promotion/queries';
import { useAcademicYears, useBranches } from '@/features/shell/queries';
import { formatDate, todayIst } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { AcademicYear } from '@/services/api';
import type { CopyResult } from '@/services/rolloverApi';

import { FormDateField, FormTextField, useSaveError } from '@/components/formFields';
import { ManageForm, ManagePage, StickyBar, SubHeader } from './manage';
import { useSaveYear, useSetCurrentYear } from './queries';
import { yearSchema, type YearForm } from './schema';

/**
 * Centre head: academic years (June to May, shared by every branch),
 * canvas SA-Years. One is current; staff screens open on it, and past
 * years are read-only. Years are never deleted, so the current one shows
 * the canvas lock note and others offer "Make current".
 */
export function YearsScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const years = useAcademicYears();
  const makeCurrent = useSetCurrentYear();
  const makeCurrentError = useSaveError(makeCurrent.error);
  const all = years.data ?? [];
  const byId = new Map(all.map((year) => [year.id, year]));
  const today = todayIst();
  const status = (year: AcademicYear) =>
    t(
      year.isCurrent
        ? 'setup.years.current'
        : year.startsOn > today
          ? 'setup.years.upcoming'
          : 'setup.years.closed',
    );

  const [adding, setAdding] = useState(false);
  // Changing the current year moves every screen in the centre, so it is
  // confirmed first, saying what changes (E2E test, 2026-12-30).
  const [asking, setAsking] = useState<AcademicYear | null>(null);
  if (adding) return <NewYearWizard years={all} onDone={() => setAdding(false)} />;

  const onMakeCurrent = async (year: AcademicYear) => {
    try {
      await makeCurrent.mutateAsync(year.id);
    } catch {
      setAsking(null);
      return;
    }
    setAsking(null);
    toast.show(t('setup.years.madeCurrent', { label: year.label }));
  };

  return (
    <>
      <ManagePage
        icon={CalendarDays}
        iconTone="y"
        labels={{
          add: t('setup.years.add'),
          search: t('setup.years.search'),
          count: t('setup.years.count', { count: all.length }),
          name: t('setup.years.label'),
          pickTitle: t('setup.years.pickTitle'),
          pickBody: t('setup.years.pickBody'),
          empty: t('setup.years.empty'),
          noMatch: t('setup.years.noMatch'),
        }}
        columns={[t('setup.years.startsOn'), t('setup.years.endsOn'), t('setup.manage.status')]}
        rows={all.map((year) => ({
          key: year.id,
          title: year.label,
          subtitle: `${formatDate(year.startsOn)} · ${status(year)}`,
          cells: [formatDate(year.startsOn), formatDate(year.endsOn), status(year)],
        }))}
        pending={years.isPending}
        error={years.isError}
        onRetry={() => void years.refetch()}
        detail={(key) => {
          const year = byId.get(key);
          if (!year) return null;
          return {
            title: year.label,
            subtitle: `${formatDate(year.startsOn)} – ${formatDate(year.endsOn)}`,
            fields: [
              { label: t('setup.years.label'), value: year.label },
              { label: t('setup.years.startsOn'), value: formatDate(year.startsOn) },
              { label: t('setup.years.endsOn'), value: formatDate(year.endsOn) },
              { label: t('setup.manage.status'), value: status(year) },
            ],
            lock: year.isCurrent ? t('setup.years.currentLock', { label: year.label }) : undefined,
            extra: year.isCurrent ? undefined : (
              <View className="gap-2">
                {makeCurrentError ? (
                  <Text tone="error" accessibilityRole="alert">
                    {makeCurrentError}
                  </Text>
                ) : null}
                <Button
                  label={t('setup.years.makeCurrent')}
                  icon={CalendarCheck}
                  variant="secondary"
                  loading={makeCurrent.isPending && makeCurrent.variables === year.id}
                  onPress={() => setAsking(year)}
                />
              </View>
            ),
          };
        }}
        onAdd={() => setAdding(true)}
        form={(key, done) => (
          <YearEditor
            key={key ?? 'new'}
            year={key ? (byId.get(key) ?? null) : null}
            onDone={done}
          />
        )}
        footer={all.length > 1 ? <CopySetupCard years={all} /> : null}
      />
      {asking ? (
        <MakeCurrentDialog
          year={asking}
          current={all.find((entry) => entry.isCurrent) ?? null}
          busy={makeCurrent.isPending}
          onConfirm={() => onMakeCurrent(asking)}
          onClose={() => setAsking(null)}
        />
      ) : null}
    </>
  );
}

/** "Make 2027-28 the current year?" with what changes for everyone. */
function MakeCurrentDialog({
  year,
  current,
  busy,
  onConfirm,
  onClose,
}: {
  year: AcademicYear;
  current: AcademicYear | null;
  busy: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  return (
    <Dialog
      visible
      alert
      title={t('setup.years.confirmTitle', { label: year.label })}
      onClose={busy ? () => undefined : onClose}
      actions={
        <>
          <Button
            label={t('setup.years.confirmKeep')}
            variant="outline"
            className={wide ? undefined : 'flex-1'}
            disabled={busy}
            onPress={onClose}
          />
          <Button
            label={t('setup.years.makeCurrent')}
            icon={CalendarCheck}
            className={wide ? undefined : 'flex-1'}
            loading={busy}
            onPress={onConfirm}
          />
        </>
      }
    >
      <Text variant="small" tone="secondary">
        {current
          ? t('setup.years.confirmBody', { label: year.label, from: current.label })
          : t('setup.years.confirmBodyFirst', { label: year.label })}
      </Text>
      <Text variant="small" tone="muted">
        {t('setup.years.confirmNote')}
      </Text>
    </Dialog>
  );
}

function YearEditor({ year, onDone }: { year: AcademicYear | null; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const save = useSaveYear();
  const saveError = useSaveError(save.error);
  const { control, handleSubmit } = useForm<YearForm, unknown, z.output<typeof yearSchema>>({
    resolver: zodResolver(yearSchema),
    defaultValues: {
      label: year?.label ?? '',
      startsOn: year?.startsOn ?? '',
      endsOn: year?.endsOn ?? '',
    },
  });

  const onSave = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({ id: year?.id ?? null, input: values });
    } catch {
      return;
    }
    toast.show(t('setup.saved'));
    onDone();
  });

  return (
    <ManageForm
      title={t(year ? 'setup.years.edit' : 'setup.years.add')}
      saveLabel={t(year ? 'setup.manage.saveChanges' : 'setup.years.add')}
      onSave={() => void onSave()}
      onCancel={onDone}
      saving={save.isPending}
      errorMessage={saveError}
    >
      <FormTextField
        control={control}
        name="label"
        label={t('setup.years.label')}
        hint={t('setup.years.labelHint')}
        maxLength={7}
      />
      <View className="gap-3.5">
        <FormDateField control={control} name="startsOn" label={t('setup.years.startsOn')} />
        <FormDateField control={control} name="endsOn" label={t('setup.years.endsOn')} />
      </View>
    </ManageForm>
  );
}

/**
 * Canvas SA-YearNew: start a new academic year in three steps. Dates (name,
 * start and end, with a note that the current year stays open until
 * promotion); Copy (the current year's batches with their subjects and
 * fees, ticked by default); Check (what happens, then Promotion next).
 */
function NewYearWizard({ years, onDone }: { years: AcademicYear[]; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';
  const save = useSaveYear();
  const copy = useCopyYearSetup();
  const list = useAcademicYears();
  const saveError = useSaveError(save.error ?? copy.error);
  const current = years.find((y) => y.isCurrent);
  const [step, setStep] = useState(0);
  const [copyOn, setCopyOn] = useState(current !== undefined);
  const { control, handleSubmit, trigger, getValues } = useForm<
    YearForm,
    unknown,
    z.output<typeof yearSchema>
  >({
    resolver: zodResolver(yearSchema),
    defaultValues: { label: '', startsOn: '', endsOn: '' },
  });
  const steps = [t('setup.years.new.dates'), t('setup.years.new.copy'), t('setup.years.new.check')];
  const values = getValues();
  const title = values.label
    ? t('setup.years.new.titleNamed', { label: values.label })
    : t('setup.years.new.title');

  const finish = handleSubmit(async (input) => {
    try {
      await save.mutateAsync({ id: null, input });
      if (copyOn && current) {
        const fresh = await list.refetch();
        const made = (fresh.data ?? []).find((y) => y.label === input.label);
        if (made) await copy.mutateAsync({ fromYearId: current.id, toYearId: made.id });
      }
    } catch {
      return;
    }
    toast.show(t('setup.years.new.done', { label: input.label }), 'success');
    onDone();
  });
  const next = async () => {
    if (step === 0) {
      if (await trigger()) setStep(1);
    } else if (step === 1) setStep(2);
    else void finish();
  };
  const back = () => (step === 0 ? onDone() : setStep(step - 1));

  const body = (
    <>
      <Stepper
        steps={steps}
        current={step}
        progressLabel={t('setup.years.new.progress', { step: step + 1, count: steps.length })}
      />
      {step === 0 ? (
        <>
          <FormTextField
            control={control}
            name="label"
            label={t('setup.years.label')}
            hint={t('setup.years.labelHint')}
            maxLength={7}
          />
          <View className="flex-row gap-3">
            <View className="min-w-0 flex-1">
              <FormDateField
                control={control}
                name="startsOn"
                label={t('setup.years.new.starts')}
              />
            </View>
            <View className="min-w-0 flex-1">
              <FormDateField control={control} name="endsOn" label={t('setup.years.new.ends')} />
            </View>
          </View>
          {current ? (
            <Card tone="accentSoft" className="flex-row items-center gap-2.5">
              <Icon icon={Info} size={18} tone="warning" />
              <Text variant="small" tone="secondary" className="flex-1">
                {t('setup.years.new.stillOpen', { label: current.label })}
              </Text>
            </Card>
          ) : null}
        </>
      ) : step === 1 ? (
        current ? (
          <>
            <Text variant="eyebrow" tone="muted" className="mx-0.5 mt-2.5">
              {t('setup.years.new.copyFrom', { label: current.label })}
            </Text>
            <Card padded={false} className="px-4 py-1">
              <Checkbox
                label={t('setup.years.new.copyBatches')}
                checked={copyOn}
                onChange={setCopyOn}
              />
            </Card>
            <Text variant="small" tone="muted">
              {t('setup.years.new.copyHint')}
            </Text>
          </>
        ) : (
          <Text tone="secondary">{t('setup.years.new.nothingToCopy')}</Text>
        )
      ) : (
        <Card padded={false}>
          <ListItem
            icon={CalendarDays}
            iconTone="y"
            title={t('setup.years.new.dates')}
            subtitle={
              values.startsOn && values.endsOn
                ? t('setup.years.new.range', {
                    from: formatDate(values.startsOn),
                    to: formatDate(values.endsOn),
                  })
                : undefined
            }
          />
          <ListItem
            icon={Check}
            iconTone="g"
            divider
            title={t('setup.years.new.copied')}
            subtitle={
              copyOn && current ? t('setup.years.new.copiedList') : t('setup.years.new.none')
            }
          />
          <ListItem
            icon={X}
            iconTone="n"
            divider
            title={t('setup.years.new.notCopied')}
            subtitle={t('setup.years.new.notCopiedList')}
          />
          <ListItem
            icon={ArrowRight}
            iconTone="b"
            divider
            title={t('setup.years.new.next')}
            subtitle={t('setup.years.new.nextHint', { label: current?.label ?? '' })}
          />
        </Card>
      )}
      {saveError ? (
        <Text tone="error" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
    </>
  );
  const buttons = (
    <>
      <Button
        label={step === 0 ? t('setup.cancel') : t('setup.years.new.back')}
        variant="outline"
        disabled={save.isPending || copy.isPending}
        onPress={back}
      />
      <Button
        label={step === 2 ? t('setup.years.new.start') : t('setup.years.new.nextStep')}
        className={wide ? undefined : 'flex-1'}
        loading={save.isPending || copy.isPending}
        onPress={() => void next()}
      />
    </>
  );

  if (wide) {
    return (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full max-w-reading self-center gap-4 px-8 pb-10 pt-2"
      >
        <View>
          <Heading variant="page">{title}</Heading>
          <Text variant="small" tone="muted">
            {t('setup.years.new.sub')}
          </Text>
        </View>
        <Card className="gap-3.5">{body}</Card>
        <View className="flex-row justify-end gap-2.5">{buttons}</View>
      </ScrollView>
    );
  }
  return (
    <View className="flex-1">
      <SubHeader
        title={title}
        subtitle={t('setup.years.new.sub')}
        icon={ChevronLeft}
        backLabel={t('setup.manage.back')}
        onBack={onDone}
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="w-full gap-3.5 px-4 pb-7 pt-2"
      >
        {body}
      </ScrollView>
      <StickyBar>{buttons}</StickyBar>
    </View>
  );
}

/**
 * Copies every branch's batches (with subjects and fees) from one year
 * into a later one, ready for promotion. Batches already there by name
 * are left alone, so it can be run again.
 */
function CopySetupCard({ years }: { years: AcademicYear[] }) {
  const { t } = useTranslation();
  const copy = useCopyYearSetup();
  const error = useSaveError(copy.error);
  const byStart = [...years].sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const current = years.find((y) => y.isCurrent) ?? byStart[0];
  const [fromId, setFromId] = useState(current?.id ?? '');
  const from = years.find((y) => y.id === fromId);
  const later = byStart.filter((y) => from && y.startsOn > from.startsOn);
  const [toId, setToId] = useState('');
  const to = later.find((y) => y.id === toId) ?? later[0];
  const [result, setResult] = useState<CopyResult[] | null>(null);
  // It writes batches into every branch that can only be made inactive
  // afterwards, so it asks first (R3STAFF-5).
  const [asking, setAsking] = useState(false);
  const branches = useBranches(asking);
  const wide = useBreakpoint() !== 'phone';
  const branchNames = (branches.data ?? []).map((b) => b.name).join(', ');

  return (
    <Card className="gap-3">
      {asking && from && to ? (
        <Dialog
          visible
          alert
          title={t('setup.years.copyConfirmTitle', { from: from.label, to: to.label })}
          body={
            branchNames
              ? t('setup.years.copyConfirmBody', { to: to.label, branches: branchNames })
              : t('setup.years.copyConfirmBodyAll', { to: to.label })
          }
          onClose={copy.isPending ? () => undefined : () => setAsking(false)}
          actions={
            <>
              <Button
                label={t('setup.years.confirmKeep')}
                variant="outline"
                className={wide ? undefined : 'flex-1'}
                disabled={copy.isPending}
                onPress={() => setAsking(false)}
              />
              <Button
                label={t('setup.years.copyConfirmYes')}
                className={wide ? undefined : 'flex-1'}
                loading={copy.isPending}
                onPress={() =>
                  copy.mutate(
                    { fromYearId: from.id, toYearId: to.id },
                    {
                      onSuccess: (rows) => {
                        setResult(rows);
                        setAsking(false);
                      },
                      onError: () => setAsking(false),
                    },
                  )
                }
              />
            </>
          }
        >
          <Text variant="small" tone="muted">
            {t('setup.years.copyConfirmNote', { to: to.label })}
          </Text>
        </Dialog>
      ) : null}
      <Text variant="heading">{t('setup.years.copyTitle')}</Text>
      <Text tone="secondary">{t('setup.years.copyHelp')}</Text>
      <View className="gap-4 tablet:flex-row">
        <View className="tablet:flex-1">
          <Select
            variant="field"
            label={t('setup.years.copyFrom')}
            options={byStart.map((y) => ({ value: y.id, label: y.label }))}
            value={fromId}
            onChange={(v) => {
              setFromId(v);
              setResult(null);
            }}
          />
        </View>
        <View className="tablet:flex-1">
          <Select
            variant="field"
            label={t('setup.years.copyTo')}
            placeholder={t('setup.years.copyNoLater')}
            options={later.map((y) => ({ value: y.id, label: y.label }))}
            value={to?.id ?? ''}
            onChange={(v) => {
              setToId(v);
              setResult(null);
            }}
          />
        </View>
      </View>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row">
        <Button
          label={t('setup.years.copy')}
          disabled={!from || !to}
          loading={copy.isPending}
          onPress={() => {
            setResult(null);
            setAsking(true);
          }}
        />
      </View>
      {result ? (
        result.length === 0 ? (
          <Text>{t('setup.years.copyNothing')}</Text>
        ) : (
          <View className="gap-1" accessibilityLiveRegion="polite">
            {result.map((row) => (
              <Text key={row.branchId}>
                {t('setup.years.copyResult', {
                  branch: row.branchName,
                  copied: row.batchesCopied,
                  skipped: row.batchesSkipped,
                  fees: row.feesCopied,
                })}
              </Text>
            ))}
          </View>
        )
      ) : null}
    </Card>
  );
}
