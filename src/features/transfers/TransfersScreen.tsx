import { ArrowRight, Repeat } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Avatar,
  Button,
  Card,
  DateField,
  EmptyState,
  Icon,
  ListItem,
  Heading,
  Select,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { StudentSearch } from '@/features/accounts/StudentSearch';
import { useBatches } from '@/features/setup/queries';
import { useBranches } from '@/features/shell/queries';
import { formatDate, todayIst } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { StudentAccount } from '@/services/accountsApi';
import type { Transfer } from '@/services/transfersApi';

import { useTransferPreview, useTransfers, useTransferStudent } from './queries';

/**
 * Centre head Transfers (canvas SA-Transfers, W-SA-Transfers): the "Move a
 * student" card (pick the branch and the student, then where to), and the
 * recent transfers. Wide: the card beside the Recent list. The unpaid fee
 * of the year moves with the student.
 */
export function TransfersScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const transfers = useTransfers();
  // A new key resets the card after a transfer.
  const [round, setRound] = useState(0);
  const rows = transfers.data ?? [];

  const recent = (
    <QueryView
      pending={transfers.isPending}
      error={transfers.isError}
      onRetry={() => void transfers.refetch()}
    >
      {rows.length === 0 ? (
        <EmptyState icon={Repeat} message={t('transfers.none')} />
      ) : (
        <Card padded={false}>
          {wide ? (
            <View className="px-4 pb-2 pt-4">
              <Heading variant="heading">{t('transfers.recent')}</Heading>
            </View>
          ) : null}
          {rows.map((row, index) => (
            <TransferItem key={row.id} row={row} divider={wide || index > 0} />
          ))}
        </Card>
      )}
    </QueryView>
  );
  const form = <TransferForm key={round} onDone={() => setRound((n) => n + 1)} />;

  if (wide) {
    return (
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-4.5 px-8 pb-10 pt-2">
        <View className="flex-row items-start gap-4.5">
          <View className="min-w-0 flex-1">{form}</View>
          <View className="w-aside">{recent}</View>
        </View>
      </ScrollView>
    );
  }
  return (
    <ScrollView contentContainerClassName="w-full gap-3 px-4 pb-7 pt-2">
      {form}
      <Text variant="eyebrow" tone="muted" className="mx-0.5 mt-2.5">
        {t('transfers.recent')}
      </Text>
      {recent}
    </ScrollView>
  );
}

function TransferItem({ row, divider }: { row: Transfer; divider: boolean }) {
  const { t } = useTranslation();
  const parts = [
    `${row.fromBranch} → ${row.toBranch} (${row.toBatch})`,
    formatDate(row.transferredOn),
    row.carriedPaise > 0
      ? t('transfers.feeMoved', { amount: formatRupees(row.carriedPaise) })
      : null,
    row.reason,
  ].filter(Boolean);
  return (
    <ListItem
      left={<Avatar name={row.studentName} size="sm" tone="soft" />}
      title={row.studentName}
      subtitle={parts.join(' · ')}
      subtitleLines={3}
      divider={divider}
      right={<StatusLabel status="approved" label={t('transfers.doneLabel')} />}
      accessibilityLabel={`${row.studentName}, ${row.admissionNo}`}
    />
  );
}

function TransferForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const branches = useBranches();
  const [fromBranch, setFromBranch] = useState('');
  const [student, setStudent] = useState<StudentAccount | null>(null);

  const branchOptions = (branches.data ?? []).map((b) => ({ value: b.id, label: b.name }));

  return (
    <Card className="gap-3.5">
      <Heading variant="heading">{t('transfers.move')}</Heading>
      {student ? (
        <Destination
          student={student}
          fromName={branchOptions.find((b) => b.value === fromBranch)?.label ?? ''}
          branchOptions={branchOptions}
          onChangeStudent={() => setStudent(null)}
          onDone={onDone}
        />
      ) : (
        <>
          <Select
            variant="field"
            label={t('transfers.fromBranch')}
            placeholder={t('transfers.choose')}
            options={branchOptions}
            value={fromBranch}
            onChange={setFromBranch}
          />
          {fromBranch ? <StudentSearch branchId={fromBranch} onPick={setStudent} /> : null}
        </>
      )}
    </Card>
  );
}

function Destination({
  student,
  fromName,
  branchOptions,
  onChangeStudent,
  onDone,
}: {
  student: StudentAccount;
  fromName: string;
  branchOptions: { value: string; label: string }[];
  onChangeStudent: () => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';
  const preview = useTransferPreview(student.id);
  const transfer = useTransferStudent();
  const error = useSaveError(transfer.error);
  const [toBranch, setToBranch] = useState('');
  const [toBatch, setToBatch] = useState('');
  const [on, setOn] = useState(todayIst());
  const [reason, setReason] = useState('');
  const batches = useBatches(toBranch || null, preview.data?.yearId);

  const targets = branchOptions.filter((b) => b.value !== preview.data?.branchId);
  const batchOptions = (batches.data ?? [])
    .filter((b) => b.isActive)
    .map((b) => ({ value: b.id, label: b.name }));
  const toName = branchOptions.find((b) => b.value === toBranch)?.label ?? '';

  const submit = () =>
    transfer.mutate(
      { studentId: student.id, batchId: toBatch, on, reason },
      {
        onSuccess: () => {
          toast.show(t('transfers.done', { name: student.fullName, branch: toName }), 'success');
          onDone();
        },
      },
    );

  return (
    <View className="gap-3.5">
      <View className="flex-row items-center gap-2.5">
        <Avatar name={student.fullName} />
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong">{student.fullName}</Text>
          <Text variant="small" tone="muted">
            {[student.batch?.name, fromName, student.admissionNo].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Button
          label={t('transfers.changeStudent')}
          variant="ghost"
          size="sm"
          onPress={onChangeStudent}
        />
      </View>
      <QueryView
        pending={preview.isPending}
        error={preview.isError}
        onRetry={() => void preview.refetch()}
      >
        {preview.data ? (
          <View className="gap-3.5">
            {/* Canvas: the student's branch, an arrow, then the new branch. */}
            <View className="flex-row items-center gap-2.5">
              <View className="h-9 justify-center rounded-full border border-ink bg-ink px-3.5">
                <Text tone="onInk" className="font-semibold text-label" numberOfLines={1}>
                  {fromName}
                </Text>
              </View>
              <Icon icon={ArrowRight} size={20} tone="accent" />
              <View className="min-w-0 flex-1">
                <Select
                  variant="field"
                  label={t('transfers.toBranch')}
                  placeholder={t('transfers.choose')}
                  options={targets}
                  value={toBranch}
                  onChange={(value) => {
                    setToBranch(value);
                    setToBatch('');
                  }}
                />
              </View>
            </View>
            {toBranch ? (
              <Select
                variant="field"
                label={t('transfers.toBatch')}
                placeholder={
                  batches.isPending
                    ? t('transfers.loading')
                    : batchOptions.length === 0
                      ? t('transfers.noBatch')
                      : t('transfers.choose')
                }
                options={batchOptions}
                value={toBatch}
                onChange={setToBatch}
                disabled={batchOptions.length === 0}
              />
            ) : null}
            <DateField
              label={t('transfers.on')}
              value={on}
              onChange={setOn}
              min={preview.data.startsOn}
              max={todayIst()}
              doneLabel={t('setup.save')}
            />
            <TextField
              label={t('transfers.reason')}
              value={reason}
              onChangeText={setReason}
              maxLength={300}
            />
            <View>
              <Text variant="small" tone="muted">
                {!preview.data.hasPlan
                  ? t('transfers.noPlan')
                  : preview.data.carriedPaise > 0
                    ? t('transfers.feeWillMove', {
                        amount: formatRupees(preview.data.carriedPaise),
                        now: formatRupees(preview.data.dueNowPaise),
                      })
                    : t('transfers.feePaid')}
              </Text>
            </View>
          </View>
        ) : null}
      </QueryView>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button
        label={toName ? t('transfers.confirm', { branch: toName }) : t('transfers.submit')}
        icon={Repeat}
        size={wide ? 'lg' : 'md'}
        className={wide ? 'self-start' : undefined}
        disabled={!toBatch || !on}
        loading={transfer.isPending}
        onPress={submit}
      />
    </View>
  );
}
