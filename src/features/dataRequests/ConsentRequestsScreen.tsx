import { Download, FileCheck2, ShieldOff, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView, SectionHeader } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  EmptyState,
  Segmented,
  Select,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { StudentSearch } from '@/features/accounts/StudentSearch';
import { useBranches } from '@/features/shell/queries';
import { formatDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import type { StudentAccount } from '@/services/accountsApi';
import type { DataRequest, DataRequestKind } from '@/services/dataRequestsApi';

import {
  useDataRequests,
  useExportStudentData,
  useHandleDataRequest,
  useLogDataRequest,
  useStudentConsents,
} from './queries';

const KINDS: DataRequestKind[] = ['export', 'delete', 'withdraw_consent'];
const STATUS = { open: 'pending', done: 'approved', rejected: 'rejected' } as const;

/**
 * Consent and data requests (SuperAdmin, or an Admin with the Accounts
 * switch for their branch): parents' requests for a copy of the data,
 * deletion, or consent withdrawal. Open ones first; each shows the
 * student's consent records and the action that does what was asked.
 */
export function ConsentRequestsScreen() {
  const { t } = useTranslation();
  const requests = useDataRequests();
  const [show, setShow] = useState<'open' | 'handled'>('open');
  const [logging, setLogging] = useState(false);
  const rows = (requests.data ?? []).filter((row) =>
    show === 'open' ? row.status === 'open' : row.status !== 'open',
  );

  return (
    <PageBody>
      <SectionHeader
        title={t('dataRequests.title')}
        pageTitle
        actionLabel={logging ? undefined : t('dataRequests.log')}
        onAction={logging ? undefined : () => setLogging(true)}
      />
      {logging ? <LogRequest onDone={() => setLogging(false)} /> : null}
      {/* Canvas SA-Consent: "Waiting · n" and "Done" as a segmented control. */}
      <Segmented
        label={t('dataRequests.show')}
        className="tablet:w-seg"
        options={[
          {
            value: 'open' as const,
            label: t('dataRequests.openCount', {
              count: (requests.data ?? []).filter((row) => row.status === 'open').length,
            }),
          },
          { value: 'handled' as const, label: t('dataRequests.handled') },
        ]}
        value={show}
        onChange={setShow}
      />
      <QueryView
        pending={requests.isPending}
        error={requests.isError}
        onRetry={() => void requests.refetch()}
      >
        {rows.length === 0 ? (
          <EmptyState
            icon={FileCheck2}
            message={show === 'open' ? t('dataRequests.noneOpen') : t('dataRequests.noneHandled')}
          />
        ) : (
          <View className="w-full max-w-reading gap-3">
            {rows.map((row) => (
              <RequestCard key={row.id} row={row} />
            ))}
          </View>
        )}
      </QueryView>
    </PageBody>
  );
}

function RequestCard({ row }: { row: DataRequest }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Card className="gap-3">
      <View className="flex-row flex-wrap items-start justify-between gap-2">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text variant="bodyStrong">{t(`dataRequests.kinds.${row.kind}`)}</Text>
          <Text variant="small" tone="secondary">
            {[row.studentName, row.admissionNo, row.branchName].filter(Boolean).join(' · ')}
          </Text>
          <Text variant="small" tone="secondary">
            {t('dataRequests.askedBy', {
              name: row.requestedBy,
              date: formatDate(row.receivedOn),
            })}
          </Text>
        </View>
        <StatusLabel status={STATUS[row.status]} label={t(`dataRequests.status.${row.status}`)} />
      </View>
      {row.note ? <Text tone="secondary">{row.note}</Text> : null}
      {row.status !== 'open' && row.handledBy ? (
        <Text variant="small" tone="muted">
          {t('dataRequests.handledBy', { name: row.handledBy })}
        </Text>
      ) : null}
      {row.status === 'open' ? (
        open ? (
          <Handle row={row} onClose={() => setOpen(false)} />
        ) : (
          <Button
            label={t('dataRequests.handle')}
            variant="secondary"
            align="start"
            onPress={() => setOpen(true)}
          />
        )
      ) : null}
    </Card>
  );
}

function Handle({ row, onClose }: { row: DataRequest; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const consents = useStudentConsents(row.studentId);
  const handle = useHandleDataRequest();
  const exporter = useExportStudentData();
  const error = useSaveError(handle.error);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState('');

  const finish = (status: 'done' | 'rejected') =>
    handle.mutate(
      { id: row.id, status, note },
      {
        onSuccess: () => {
          toast.show(
            status === 'done' ? t('dataRequests.doneToast') : t('dataRequests.declinedToast'),
            'success',
          );
          onClose();
        },
      },
    );

  return (
    <View className="gap-3 border-t border-default pt-3">
      <Text variant="caption" tone="muted">
        {t('dataRequests.consents')}
      </Text>
      <QueryView
        pending={consents.isPending}
        error={consents.isError}
        onRetry={() => void consents.refetch()}
      >
        {(consents.data ?? []).length === 0 ? (
          <Text tone="secondary">{t('dataRequests.noConsent')}</Text>
        ) : (
          <View className="gap-1">
            {(consents.data ?? []).map((c) => (
              <Text key={c.id} variant="small" tone={c.withdrawnAt ? 'muted' : 'primary'}>
                {t(c.method === 'paper' ? 'dataRequests.consentPaper' : 'dataRequests.consentApp', {
                  name: c.givenBy,
                  relation: t(`dataRequests.relations.${c.relation}`),
                  date: formatDate(c.givenAt.slice(0, 10)),
                  version: c.policyVersion,
                  form: c.paperFormNo ?? '',
                })}
                {c.withdrawnAt
                  ? ` · ${t('dataRequests.withdrawnOn', { date: formatDate(c.withdrawnAt.slice(0, 10)) })}`
                  : ''}
              </Text>
            ))}
          </View>
        )}
      </QueryView>
      <Text tone="secondary">{t(`dataRequests.what.${row.kind}`)}</Text>
      {declining ? (
        <TextField
          label={t('dataRequests.declineReason')}
          value={note}
          onChangeText={setNote}
          maxLength={500}
          multiline
        />
      ) : null}
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {exporter.error ? (
        <Text tone="error" accessibilityRole="alert">
          {t(toAppError(exporter.error).messageKey)}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {declining ? (
          <Button
            label={t('dataRequests.decline')}
            icon={X}
            variant="danger"
            loading={handle.isPending}
            onPress={() => finish('rejected')}
          />
        ) : (
          <>
            {row.kind === 'export' ? (
              <Button
                label={t('dataRequests.download')}
                icon={Download}
                variant="secondary"
                loading={exporter.isPending}
                onPress={() => exporter.mutate(row.studentId)}
              />
            ) : null}
            <Button
              label={t(`dataRequests.doIt.${row.kind}`)}
              icon={
                row.kind === 'delete'
                  ? Trash2
                  : row.kind === 'withdraw_consent'
                    ? ShieldOff
                    : FileCheck2
              }
              variant={row.kind === 'export' ? 'primary' : 'danger'}
              loading={handle.isPending}
              onPress={() => finish('done')}
            />
            <Button
              label={t('dataRequests.declineStart')}
              variant="ghost"
              disabled={handle.isPending}
              onPress={() => setDeclining(true)}
            />
          </>
        )}
        <Button
          label={t('setup.cancel')}
          variant="ghost"
          disabled={handle.isPending}
          onPress={onClose}
        />
      </View>
    </View>
  );
}

/** A request the office received on paper or by phone. */
function LogRequest({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const branches = useBranches();
  const log = useLogDataRequest();
  const error = useSaveError(log.error);
  const [branch, setBranch] = useState('');
  const [student, setStudent] = useState<StudentAccount | null>(null);
  const [kind, setKind] = useState<DataRequestKind>('export');
  const [requestedBy, setRequestedBy] = useState('');
  const [note, setNote] = useState('');
  const branchOptions = (branches.data ?? []).map((b) => ({ value: b.id, label: b.name }));

  return (
    <Card className="w-full max-w-reading gap-4">
      <Text variant="heading">{t('dataRequests.log')}</Text>
      {student ? (
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="bodyStrong" className="min-w-0 flex-1">
            {`${student.fullName} · ${student.admissionNo}`}
          </Text>
          <Button
            label={t('transfers.changeStudent')}
            variant="ghost"
            onPress={() => setStudent(null)}
          />
        </View>
      ) : (
        <>
          {branchOptions.length > 1 ? (
            <Select
              variant="field"
              label={t('transfers.fromBranch')}
              placeholder={t('transfers.choose')}
              options={branchOptions}
              value={branch}
              onChange={setBranch}
            />
          ) : null}
          {branch || branchOptions.length === 1 ? (
            <StudentSearch
              branchId={branch || (branchOptions[0]?.value ?? '')}
              onPick={setStudent}
            />
          ) : null}
        </>
      )}
      <ChoiceChips
        label={t('dataRequests.kind')}
        options={KINDS.map((value) => ({ value, label: t(`dataRequests.kinds.${value}`) }))}
        value={kind}
        onChange={setKind}
      />
      <TextField
        label={t('dataRequests.requestedBy')}
        value={requestedBy}
        onChangeText={setRequestedBy}
        maxLength={100}
      />
      <TextField
        label={t('dataRequests.note')}
        value={note}
        onChangeText={setNote}
        maxLength={500}
        multiline
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('dataRequests.save')}
          disabled={!student || requestedBy.trim().length < 2}
          loading={log.isPending}
          onPress={() =>
            student &&
            log.mutate(
              { studentId: student.id, kind, requestedBy, note },
              {
                onSuccess: () => {
                  toast.show(t('dataRequests.logged'), 'success');
                  onDone();
                },
              },
            )
          }
        />
        <Button label={t('setup.cancel')} variant="ghost" onPress={onDone} />
      </View>
    </Card>
  );
}
