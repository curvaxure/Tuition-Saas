import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams } from 'expo-router';
import { ArrowLeft, CalendarOff, Check, Phone, X } from 'lucide-react-native';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { FormTextField, useSaveError } from '@/components/formFields';
import { ListSearch } from '@/components/listSearch';
import { Button, Card, EmptyState, Heading, ListItem, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { useWorkingBranch } from '@/features/setup/parts';
import { StaffTeacherLeave } from '@/features/teacherLeave/StaffTeacherLeave';
import { formatDateRange, formatMoment } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { LeaveRequest } from '@/services/leaveApi';

import { useDecideLeave, useLeaveRealtime, useLeaveRequests } from './queries';
import { decisionSchema, type DecisionForm } from './schema';
import { LeaveStatusLabel } from './status';

type Tab = 'open' | 'decided';
type Who = 'students' | 'teachers';

/** Whether the signed-in person may approve or reject (Academics switch, or SuperAdmin). */
export function useCanDecideLeave(): boolean {
  const { state } = useSession();
  if (state.status !== 'signedIn') return false;
  const { role, permissions } = state.user.profile;
  return role === 'super_admin' || (role === 'admin' && permissions.includes('academics'));
}

/**
 * Admin leave requests: waiting (oldest first) or decided. List on the
 * left and the request on the right on wide screens; on phones the
 * request opens in place of the list. New requests arrive live.
 */
export function StaffLeaveScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ id?: string; who?: string }>();
  const { branchId, loading } = useWorkingBranch();
  const canDecide = useCanDecideLeave();
  const [who, setWho] = useState<Who>(params.who === 'teachers' ? 'teachers' : 'students');

  return (
    <PageBody>
      <Heading variant="title">{t('leaveRequests.title')}</Heading>
      <ChoiceChips
        label={t('teacherLeave.staff.who')}
        oneLine
        options={[
          { value: 'students' as const, label: t('teacherLeave.staff.students') },
          { value: 'teachers' as const, label: t('teacherLeave.staff.teachers') },
        ]}
        value={who}
        onChange={setWho}
      />
      {who === 'teachers' ? (
        loading ? null : (
          <StaffTeacherLeave
            branchId={branchId}
            canDecide={canDecide}
            initialId={params.who === 'teachers' ? params.id : undefined}
          />
        )
      ) : (
        <StudentLeave
          branchId={branchId}
          loading={loading}
          canDecide={canDecide}
          initialId={params.who === 'teachers' ? undefined : params.id}
        />
      )}
    </PageBody>
  );
}

function StudentLeave({
  branchId,
  loading,
  canDecide,
  initialId,
}: {
  branchId: string | null;
  loading: boolean;
  canDecide: boolean;
  initialId?: string;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const [tab, setTab] = useState<Tab>('open');
  const [selected, setSelected] = useState<string | null>(initialId ?? null);
  const [query, setQuery] = useState('');
  const list = useLeaveRequests(branchId, tab === 'open', !loading);
  useLeaveRealtime(branchId, !loading);

  const all = list.data ?? [];
  const rows = all.filter((row) =>
    matchesText(query, [row.fullName, row.admissionNo, row.batchName, row.parentPhone]),
  );
  const current = all.find((row) => row.id === selected) ?? null;
  const shownOnPhone = !wide && current !== null;

  const listView = (
    <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
      {rows.length === 0 ? (
        <EmptyState
          icon={CalendarOff}
          message={
            all.length
              ? t('common.noMatch')
              : tab === 'open'
                ? t('leaveRequests.noneOpen')
                : t('leaveRequests.noneDecided')
          }
        />
      ) : (
        <Card padded={false} className="gap-0">
          {rows.map((row, index) => (
            <ListItem
              key={row.id}
              title={row.fullName}
              subtitle={`${formatDateRange(row.fromDate, row.toDate)} · ${row.batchName}`}
              right={<LeaveStatusLabel status={row.status} />}
              onPress={() => setSelected(row.id)}
              className={[
                index < rows.length - 1 ? 'border-b border-default' : '',
                row.id === selected && wide ? 'bg-accent-soft' : '',
              ].join(' ')}
            />
          ))}
        </Card>
      )}
    </QueryView>
  );

  return (
    <View className="w-full gap-4">
      {shownOnPhone ? (
        <View className="flex-row">
          <Button
            label={t('leaveRequests.backToList')}
            icon={ArrowLeft}
            variant="ghost"
            onPress={() => setSelected(null)}
          />
        </View>
      ) : (
        <>
          <ChoiceChips
            label={t('leaveRequests.show')}
            oneLine
            options={[
              { value: 'open' as const, label: t('leaveRequests.open') },
              { value: 'decided' as const, label: t('leaveRequests.decided') },
            ]}
            value={tab}
            onChange={(value) => {
              setTab(value);
              setSelected(null);
            }}
          />
          <ListSearch value={query} onChangeText={setQuery} hint={t('leaveRequests.searchHint')} />
        </>
      )}
      {wide ? (
        <View className="w-full flex-row items-start gap-4">
          <View className="min-w-0 flex-1">{listView}</View>
          <View className="min-w-0 flex-1">
            {current ? (
              <RequestDetail key={current.id} request={current} canDecide={canDecide} />
            ) : rows.length > 0 ? (
              <Text tone="secondary">{t('leaveRequests.pick')}</Text>
            ) : null}
          </View>
        </View>
      ) : current ? (
        <RequestDetail
          key={current.id}
          request={current}
          canDecide={canDecide}
          onDecided={() => setSelected(null)}
        />
      ) : (
        <View className="w-full">{listView}</View>
      )}
    </View>
  );
}

function RequestDetail({
  request,
  canDecide,
  onDecided,
}: {
  request: LeaveRequest;
  canDecide: boolean;
  onDecided?: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const decide = useDecideLeave();
  const error = useSaveError(decide.error);
  const { control, handleSubmit } = useForm<DecisionForm>({
    resolver: zodResolver(decisionSchema),
    defaultValues: { callNote: '' },
  });
  const phone = request.parentPhone ?? request.studentPhone;
  const send = (approve: boolean) =>
    void handleSubmit((values) =>
      decide.mutate(
        { id: request.id, approve, callNote: values.callNote },
        {
          onSuccess: () => {
            toast.show(
              approve ? t('leaveRequests.approvedToast') : t('leaveRequests.rejectedToast'),
              'success',
            );
            onDecided?.();
          },
        },
      ),
    )();

  return (
    <Card className="w-full max-w-reading gap-4">
      <View className="gap-1">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text variant="bodyStrong">{request.fullName}</Text>
          <LeaveStatusLabel status={request.status} />
        </View>
        <Text tone="secondary">{`${request.admissionNo} · ${request.batchName}`}</Text>
      </View>
      <View className="gap-1">
        <Text variant="bodyStrong">{formatDateRange(request.fromDate, request.toDate)}</Text>
        <Text tone="secondary">
          {t('leaveRequests.lectures', { count: request.lectures })}
          {` · ${t('leaveRequests.asked', { when: formatMoment(request.createdAt) })}`}
        </Text>
      </View>
      <View className="gap-1">
        <Text variant="small" tone="secondary">
          {t('leaveRequests.reason')}
        </Text>
        <Text>{request.reason}</Text>
      </View>
      {request.status === 'pending' ? (
        <>
          <View className="gap-2">
            <Text variant="small" tone="secondary">
              {request.parentPhone
                ? t('leaveRequests.parent', { name: request.parentName ?? '' })
                : t('leaveRequests.studentPhone')}
            </Text>
            {phone ? (
              <View className="flex-row flex-wrap items-center gap-3">
                <Text>{phone}</Text>
                <Button
                  label={t('leaveRequests.call')}
                  icon={Phone}
                  variant="secondary"
                  onPress={() => void Linking.openURL(`tel:${phone.replace(/\s/g, '')}`)}
                />
              </View>
            ) : (
              <Text tone="secondary">{t('leaveRequests.noPhone')}</Text>
            )}
          </View>
          {canDecide ? (
            <>
              <FormTextField
                control={control}
                name="callNote"
                label={t('leaveRequests.callNote')}
                hint={t('leaveRequests.callNoteHint')}
                multiline
                maxLength={300}
              />
              {error ? (
                <Text tone="error" accessibilityRole="alert">
                  {error}
                </Text>
              ) : null}
              <View className="flex-row flex-wrap gap-2">
                <Button
                  label={t('leaveRequests.approve')}
                  icon={Check}
                  loading={decide.isPending && decide.variables?.approve === true}
                  disabled={decide.isPending}
                  onPress={() => send(true)}
                />
                <Button
                  label={t('leaveRequests.reject')}
                  icon={X}
                  variant="danger"
                  loading={decide.isPending && decide.variables?.approve === false}
                  disabled={decide.isPending}
                  onPress={() => send(false)}
                />
              </View>
            </>
          ) : (
            <Text tone="secondary">{t('leaveRequests.readOnly')}</Text>
          )}
        </>
      ) : request.status === 'withdrawn' ? (
        <Text tone="secondary">{t('leaveRequests.withdrawnHint')}</Text>
      ) : (
        <View className="gap-1">
          <Text variant="small" tone="secondary">
            {t('leaveRequests.callNote')}
          </Text>
          <Text>{request.callNote ?? ''}</Text>
          {request.decidedAt ? (
            <Text tone="secondary">
              {t('leaveRequests.decidedBy', {
                name: request.decidedByName ?? t('leaveRequests.someone'),
                when: formatMoment(request.decidedAt),
              })}
            </Text>
          ) : null}
        </View>
      )}
    </Card>
  );
}
