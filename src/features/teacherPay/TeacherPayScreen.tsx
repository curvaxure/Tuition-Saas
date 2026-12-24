import { zodResolver } from '@hookform/resolvers/zod';
import { Redirect } from 'expo-router';
import { ArrowLeft, Building2, Calculator, Lock, LockOpen, Wallet } from 'lucide-react-native';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { FormDateField, FormSelect, FormTextField, useSaveError } from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  EmptyState,
  Heading,
  ListItem,
  Select,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { paymentSchema, type PaymentForm as PaymentValues } from '@/features/fees/schema';
import { useWorkingBranch } from '@/features/setup/parts';
import { addDays, formatMonth, recentMonths, todayIst } from '@/lib/dates';
import { formatRupees, paiseToRupeesText, RUPEES_PATTERN, rupeesToPaise } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useFeature } from '@/lib/useFeature';
import type { PayLine, PayPeriod } from '@/services/teacherPayApi';

import { PayLectures, PayoutList, PayStatusLabel, PayTotals, payBasis } from './parts';
import {
  useAdjustPayLine,
  useClosePayPeriod,
  useOpenPayPeriod,
  usePayLines,
  usePayPeriods,
  useRecordPayout,
  useRefreshPayPeriod,
  useReopenPayPeriod,
} from './queries';

/**
 * Admin (Teacher pay switch): months of the branch, newest first. A
 * month opens its teachers; a teacher opens how the pay was worked out,
 * the adjustment, payouts and the lectures counted.
 */
export function TeacherPayScreen() {
  const { t } = useTranslation();
  const enabled = useFeature('teacherPay');
  const { branchId, loading } = useWorkingBranch();
  const [periodId, setPeriodId] = useState<string | null>(null);
  const periods = usePayPeriods(branchId, enabled && !loading);
  const period = (periods.data ?? []).find((row) => row.id === periodId) ?? null;

  if (!enabled) return <Redirect href="/staff" />;

  return (
    <PageBody>
      <Heading variant="title">{t('teacherPay.title')}</Heading>
      {loading ? null : !branchId ? (
        <EmptyState icon={Building2} message={t('teacherPay.pickBranch')} />
      ) : period ? (
        <PeriodView key={period.id} period={period} onBack={() => setPeriodId(null)} />
      ) : (
        <PeriodList
          branchId={branchId}
          periods={periods.data ?? []}
          pending={periods.isPending}
          error={periods.isError}
          onRetry={() => void periods.refetch()}
          onOpen={setPeriodId}
        />
      )}
    </PageBody>
  );
}

function PeriodList({
  branchId,
  periods,
  pending,
  error,
  onRetry,
  onOpen,
}: {
  branchId: string;
  periods: PayPeriod[];
  pending: boolean;
  error: boolean;
  onRetry: () => void;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const free = recentMonths(12).filter((month) => !periods.some((row) => row.month === month));

  return (
    <View className="w-full gap-4">
      <Text tone="secondary">{t('teacherPay.intro')}</Text>
      {adding ? (
        <OpenMonth
          branchId={branchId}
          months={free}
          onDone={(id) => {
            setAdding(false);
            if (id) onOpen(id);
          }}
        />
      ) : free.length > 0 ? (
        <View className="flex-row">
          <Button
            label={t('teacherPay.workOut')}
            icon={Calculator}
            onPress={() => setAdding(true)}
          />
        </View>
      ) : null}
      <QueryView pending={pending} error={error} onRetry={onRetry}>
        {periods.length === 0 ? (
          <EmptyState icon={Wallet} message={t('teacherPay.none')} />
        ) : (
          <Card padded={false} className="gap-0">
            {periods.map((row, index) => (
              <ListItem
                key={row.id}
                title={formatMonth(row.month)}
                subtitle={[
                  t('teacherPay.teacherCount', { count: row.teachers }),
                  formatRupees(row.totalPaise),
                  t('teacherPay.paidAmount', { amount: formatRupees(row.paidPaise) }),
                ].join(' · ')}
                right={<PayStatusLabel status={row.status} />}
                onPress={() => onOpen(row.id)}
                className={index < periods.length - 1 ? 'border-b border-default' : undefined}
              />
            ))}
          </Card>
        )}
      </QueryView>
    </View>
  );
}

function OpenMonth({
  branchId,
  months,
  onDone,
}: {
  branchId: string;
  months: string[];
  onDone: (id: string | null) => void;
}) {
  const { t } = useTranslation();
  const open = useOpenPayPeriod();
  const error = useSaveError(open.error);
  // Last month is the usual one to pay; this month while it runs.
  const [month, setMonth] = useState(months[1] ?? months[0] ?? '');

  return (
    <Card className="w-full max-w-reading gap-3">
      <Text variant="heading">{t('teacherPay.workOut')}</Text>
      <Select
        variant="field"
        label={t('teacherPay.month')}
        options={months.map((value) => ({ value, label: formatMonth(value) }))}
        value={month}
        onChange={setMonth}
      />
      <Text tone="secondary">{t('teacherPay.workOutHint')}</Text>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('teacherPay.workOutButton')}
          loading={open.isPending}
          onPress={() => open.mutate({ branchId, month }, { onSuccess: (id) => onDone(id) })}
        />
        <Button
          label={t('setup.cancel')}
          variant="ghost"
          disabled={open.isPending}
          onPress={() => onDone(null)}
        />
      </View>
    </Card>
  );
}

function PeriodView({ period, onBack }: { period: PayPeriod; onBack: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';
  const lines = usePayLines(period.id);
  const refresh = useRefreshPayPeriod();
  const close = useClosePayPeriod();
  const reopen = useReopenPayPeriod();
  const [lineId, setLineId] = useState<string | null>(null);
  const rows = lines.data ?? [];
  const line = rows.find((row) => row.id === lineId) ?? null;
  const isOpen = period.status === 'open';
  const busy = refresh.isPending || close.isPending || reopen.isPending;
  const actionError = useSaveError(refresh.error ?? close.error ?? reopen.error);
  const unmarked = rows.reduce((sum, row) => sum + row.unmarked, 0);
  const shownOnPhone = !wide && line !== null;

  const list = (
    <QueryView pending={lines.isPending} error={lines.isError} onRetry={() => void lines.refetch()}>
      {rows.length === 0 ? (
        <EmptyState icon={Wallet} message={t('teacherPay.noLines')} />
      ) : (
        <Card padded={false} className="gap-0">
          {rows.map((row, index) => (
            <ListItem
              key={row.id}
              title={row.fullName}
              subtitle={payBasis(t, row, row.basePaise)}
              right={
                <View className="items-end">
                  <Text variant="bodyStrong">{formatRupees(row.totalPaise)}</Text>
                  <Text variant="small" tone="secondary">
                    {row.totalPaise - row.paidPaise > 0
                      ? t('teacherPay.leftAmount', {
                          amount: formatRupees(row.totalPaise - row.paidPaise),
                        })
                      : t('teacherPay.allPaid')}
                  </Text>
                </View>
              }
              onPress={() => setLineId(row.id)}
              className={[
                index < rows.length - 1 ? 'border-b border-default' : '',
                row.id === lineId && wide ? 'bg-accent-soft' : '',
              ].join(' ')}
            />
          ))}
        </Card>
      )}
    </QueryView>
  );

  const detail = line ? (
    <LineDetail key={line.id} line={line} isOpen={isOpen} />
  ) : rows.length > 0 ? (
    <Text tone="secondary">{t('teacherPay.pickTeacher')}</Text>
  ) : null;

  return (
    <View className="w-full gap-4">
      <View className="flex-row">
        <Button
          label={shownOnPhone ? t('teacherPay.backToMonth') : t('teacherPay.backToMonths')}
          icon={ArrowLeft}
          variant="ghost"
          onPress={shownOnPhone ? () => setLineId(null) : onBack}
        />
      </View>
      {shownOnPhone ? null : (
        <>
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Heading variant="heading">{formatMonth(period.month)}</Heading>
            <PayStatusLabel status={period.status} />
          </View>
          <Text tone="secondary">
            {[
              t('teacherPay.totalAmount', { amount: formatRupees(period.totalPaise) }),
              t('teacherPay.paidAmount', { amount: formatRupees(period.paidPaise) }),
            ].join(' · ')}
          </Text>
          {isOpen && unmarked > 0 ? (
            <Banner tone="warning" message={t('teacherPay.unmarkedWarning', { count: unmarked })} />
          ) : null}
          {actionError ? (
            <Text tone="error" accessibilityRole="alert">
              {actionError}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            {isOpen ? (
              <>
                <Button
                  label={t('teacherPay.recalculate')}
                  icon={Calculator}
                  variant="secondary"
                  loading={refresh.isPending}
                  disabled={busy}
                  onPress={() =>
                    refresh.mutate(period.id, {
                      onSuccess: () => toast.show(t('teacherPay.recalculated'), 'success'),
                    })
                  }
                />
                <Button
                  label={t('teacherPay.close')}
                  icon={Lock}
                  loading={close.isPending}
                  disabled={busy}
                  onPress={() =>
                    close.mutate(period.id, {
                      onSuccess: () => toast.show(t('teacherPay.closed'), 'success'),
                    })
                  }
                />
              </>
            ) : (
              <Button
                label={t('teacherPay.reopen')}
                icon={LockOpen}
                variant="secondary"
                loading={reopen.isPending}
                disabled={busy}
                onPress={() =>
                  reopen.mutate(period.id, {
                    onSuccess: () => toast.show(t('teacherPay.reopened'), 'success'),
                  })
                }
              />
            )}
          </View>
          <Text variant="small" tone="secondary">
            {isOpen ? t('teacherPay.openHint') : t('teacherPay.closedHint')}
          </Text>
        </>
      )}
      {wide ? (
        <View className="w-full flex-row items-start gap-4">
          <View className="min-w-0 flex-1">{list}</View>
          <View className="min-w-0 flex-1">{detail}</View>
        </View>
      ) : line ? (
        detail
      ) : (
        list
      )}
    </View>
  );
}

function LineDetail({ line, isOpen }: { line: PayLine; isOpen: boolean }) {
  const { t } = useTranslation();
  const [paying, setPaying] = useState(false);
  const balance = line.totalPaise - line.paidPaise;

  return (
    <View className="gap-4">
      <Card className="gap-3">
        <Heading variant="heading">{line.fullName}</Heading>
        <Text tone="secondary">{payBasis(t, line, line.basePaise)}</Text>
        <View className="flex-row items-center justify-between gap-4">
          <Text tone="secondary">{t('teacherPay.worked')}</Text>
          <Text>{formatRupees(line.basePaise)}</Text>
        </View>
        {line.adjustmentPaise !== 0 ? (
          <View className="flex-row items-center justify-between gap-4">
            <Text tone="secondary" className="min-w-0 flex-1">
              {t(line.adjustmentPaise > 0 ? 'teacherPay.bonusNote' : 'teacherPay.deductionNote', {
                note: line.adjustmentNote ?? '',
              })}
            </Text>
            <Text>
              {`${line.adjustmentPaise > 0 ? '+' : '−'}${formatRupees(Math.abs(line.adjustmentPaise))}`}
            </Text>
          </View>
        ) : null}
        <PayTotals totalPaise={line.totalPaise} paidPaise={line.paidPaise} />
        {line.unmarked > 0 ? (
          <Text variant="small" tone="secondary">
            {t('teacherPay.unmarkedLine', { count: line.unmarked })}
          </Text>
        ) : null}
      </Card>
      {isOpen ? <AdjustForm line={line} /> : null}
      {!isOpen && balance > 0 ? (
        paying ? (
          <PayoutForm line={line} onDone={() => setPaying(false)} />
        ) : (
          <View className="flex-row">
            <Button
              label={t('teacherPay.recordPayout')}
              icon={Wallet}
              onPress={() => setPaying(true)}
            />
          </View>
        )
      ) : null}
      <PayoutList lineId={line.id} canCancel />
      <PayLectures lineId={line.id} />
    </View>
  );
}

type AdjustKind = 'none' | 'bonus' | 'deduction';

function AdjustForm({ line }: { line: PayLine }) {
  const { t } = useTranslation();
  const toast = useToast();
  const adjust = useAdjustPayLine();
  const saveError = useSaveError(adjust.error);
  const [kind, setKind] = useState<AdjustKind>(
    line.adjustmentPaise > 0 ? 'bonus' : line.adjustmentPaise < 0 ? 'deduction' : 'none',
  );
  const [amount, setAmount] = useState(
    line.adjustmentPaise ? paiseToRupeesText(Math.abs(line.adjustmentPaise)) : '',
  );
  const [note, setNote] = useState(line.adjustmentNote ?? '');
  const [errors, setErrors] = useState<{ amount?: string; note?: string }>({});

  const save = () => {
    const next: typeof errors = {};
    let paise = 0;
    if (kind !== 'none') {
      if (!RUPEES_PATTERN.test(amount.trim()) || rupeesToPaise(amount) <= 0)
        next.amount = t('fees.errors.amount');
      else paise = rupeesToPaise(amount) * (kind === 'deduction' ? -1 : 1);
      if (note.trim().length < 3) next.note = t('teacherPay.errors.reason');
    }
    setErrors(next);
    if (next.amount || next.note) return;
    adjust.mutate(
      { lineId: line.id, amountPaise: paise, note: kind === 'none' ? '' : note.trim() },
      { onSuccess: () => toast.show(t('teacherPay.adjusted'), 'success') },
    );
  };

  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">{t('teacherPay.adjustment')}</Text>
      <ChoiceChips
        label={t('teacherPay.adjustmentKind')}
        options={[
          { value: 'none' as const, label: t('teacherPay.kind.none') },
          { value: 'bonus' as const, label: t('teacherPay.kind.bonus') },
          { value: 'deduction' as const, label: t('teacherPay.kind.deduction') },
        ]}
        value={kind}
        onChange={setKind}
      />
      {kind !== 'none' ? (
        <>
          <TextField
            label={t('teacherPay.adjustmentAmount')}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            maxLength={12}
            error={errors.amount}
          />
          <TextField
            label={t('teacherPay.adjustmentNote')}
            hint={t('teacherPay.adjustmentNoteHint')}
            value={note}
            onChangeText={setNote}
            maxLength={300}
            error={errors.note}
          />
        </>
      ) : null}
      {saveError ? (
        <Text tone="error" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
      <View className="flex-row">
        <Button
          label={t('teacherPay.saveAdjustment')}
          variant="secondary"
          loading={adjust.isPending}
          onPress={save}
        />
      </View>
    </Card>
  );
}

function PayoutForm({ line, onDone }: { line: PayLine; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const record = useRecordPayout();
  const saveError = useSaveError(record.error);
  const balance = line.totalPaise - line.paidPaise;
  const [note, setNote] = useState('');
  const { control, handleSubmit } = useForm<PaymentValues, unknown, z.output<typeof paymentSchema>>(
    {
      resolver: zodResolver(paymentSchema),
      defaultValues: {
        amount: paiseToRupeesText(balance),
        mode: 'bank',
        reference: '',
        paidOn: todayIst(),
      },
    },
  );
  const [amount, mode] = useWatch({ control, name: ['amount', 'mode'] });
  const amountPaise = RUPEES_PATTERN.test(amount.trim()) ? rupeesToPaise(amount) : 0;

  const onSave = handleSubmit((values) =>
    record.mutate(
      {
        lineId: line.id,
        amountPaise: rupeesToPaise(values.amount),
        mode: values.mode,
        reference: values.reference || undefined,
        paidOn: values.paidOn,
        note: note.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.show(t('teacherPay.payoutSaved'), 'success');
          onDone();
        },
      },
    ),
  );

  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">{t('teacherPay.recordPayout')}</Text>
      <Text tone="secondary">{t('teacherPay.leftAmount', { amount: formatRupees(balance) })}</Text>
      <FormTextField
        control={control}
        name="amount"
        label={t('fees.form.amount')}
        keyboardType="decimal-pad"
        maxLength={12}
      />
      <FormSelect
        control={control}
        name="mode"
        label={t('fees.form.mode')}
        options={(['cash', 'upi', 'bank', 'cheque'] as const).map((value) => ({
          value,
          label: t(`fees.mode.${value}`),
        }))}
      />
      <FormTextField
        control={control}
        name="reference"
        label={mode === 'cheque' ? t('fees.form.chequeNumber') : t('fees.form.reference')}
        hint={mode === 'cheque' ? undefined : t('fees.form.referenceHint')}
        maxLength={60}
      />
      <FormDateField
        control={control}
        name="paidOn"
        label={t('fees.form.paidOn')}
        min={addDays(todayIst(), -365)}
        max={todayIst()}
      />
      <TextField
        label={t('teacherPay.payoutNote')}
        value={note}
        onChangeText={setNote}
        maxLength={300}
      />
      <Text variant="small" tone="secondary">
        {t('teacherPay.payoutTold')}
      </Text>
      {saveError ? (
        <Text tone="error" accessibilityRole="alert">
          {saveError}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={
            amountPaise > 0
              ? t('teacherPay.payAmount', { amount: formatRupees(amountPaise) })
              : t('teacherPay.recordPayout')
          }
          loading={record.isPending}
          onPress={() => void onSave()}
        />
        <Button
          label={t('setup.cancel')}
          variant="ghost"
          disabled={record.isPending}
          onPress={onDone}
        />
      </View>
    </Card>
  );
}
