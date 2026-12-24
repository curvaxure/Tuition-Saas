import { ArrowRight, Repeat } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView, SectionHeader } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  DateField,
  EmptyState,
  Icon,
  ListItem,
  Select,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { StudentSearch } from '@/features/accounts/StudentSearch';
import { useBatches } from '@/features/setup/queries';
import { useBranches } from '@/features/shell/queries';
import { formatDate, todayIst } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { StudentAccount } from '@/services/accountsApi';
import type { Transfer } from '@/services/transfersApi';

import { useTransferPreview, useTransfers, useTransferStudent } from './queries';

/**
 * SuperAdmin: move a student to a batch in another branch, and the list of
 * past transfers. The unpaid fee of the year moves with the student.
 */
export function TransfersScreen() {
  const { t } = useTranslation();
  const transfers = useTransfers();
  const [open, setOpen] = useState(false);

  return (
    <PageBody>
      <SectionHeader
        title={t('transfers.title')}
        pageTitle
        actionLabel={open ? undefined : t('transfers.new')}
        onAction={open ? undefined : () => setOpen(true)}
      />
      {open ? <TransferForm onDone={() => setOpen(false)} /> : null}
      <QueryView
        pending={transfers.isPending}
        error={transfers.isError}
        onRetry={() => void transfers.refetch()}
      >
        {(transfers.data ?? []).length === 0 ? (
          <EmptyState icon={Repeat} message={t('transfers.none')} />
        ) : (
          <Card padded={false} className="gap-0">
            {(transfers.data ?? []).map((row) => (
              <TransferItem key={row.id} row={row} />
            ))}
          </Card>
        )}
      </QueryView>
    </PageBody>
  );
}

function TransferItem({ row }: { row: Transfer }) {
  const { t } = useTranslation();
  const parts = [
    `${row.fromBranch} (${row.fromBatch}) → ${row.toBranch} (${row.toBatch})`,
    formatDate(row.transferredOn),
    row.carriedPaise > 0
      ? t('transfers.feeMoved', { amount: formatRupees(row.carriedPaise) })
      : null,
    row.reason,
  ].filter(Boolean);
  return (
    <ListItem
      title={`${row.studentName} · ${row.admissionNo}`}
      subtitle={parts.join(' · ')}
      subtitleLines={3}
      icon={Repeat}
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
    <Card className="w-full max-w-reading gap-4">
      <Text variant="heading">{t('transfers.new')}</Text>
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
          <Button label={t('setup.cancel')} variant="ghost" align="start" onPress={onDone} />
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
    <View className="gap-4">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong">{student.fullName}</Text>
          <Text variant="small" tone="secondary">
            {[student.admissionNo, fromName, student.batch?.name].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Button label={t('transfers.changeStudent')} variant="ghost" onPress={onChangeStudent} />
      </View>
      <QueryView
        pending={preview.isPending}
        error={preview.isError}
        onRetry={() => void preview.refetch()}
      >
        {preview.data ? (
          <View className="gap-4">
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
            <View className="flex-row items-start gap-2 rounded-md bg-subtle p-3">
              <Icon icon={ArrowRight} size={16} tone="secondary" />
              <Text variant="small" tone="secondary" className="flex-1">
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
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={toName ? t('transfers.confirm', { branch: toName }) : t('transfers.submit')}
          icon={Repeat}
          disabled={!toBatch || !on}
          loading={transfer.isPending}
          onPress={submit}
        />
        <Button
          label={t('setup.cancel')}
          variant="ghost"
          disabled={transfer.isPending}
          onPress={onDone}
        />
      </View>
    </View>
  );
}
