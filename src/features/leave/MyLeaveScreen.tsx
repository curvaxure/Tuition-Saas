import { Redirect, router } from 'expo-router';
import { CalendarOff, CalendarPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, Card, EmptyState, Text, useToast } from '@/components/ui';
import { Fab, PageHeader, StudentBody } from '@/features/student/parts';
import { formatDayShortYear } from '@/lib/dates';
import { useSelfAbsence } from '@/features/policies/useSelfAbsence';
import type { MyLeave } from '@/services/leaveApi';

import { useMyLeave, useWithdrawLeave } from './queries';
import { LeaveStatusLabel } from './status';

/**
 * Me → Leave (canvas S-Leave): the intro, the student's requests newest
 * days first (date, status, reason, a calm hint, Withdraw while waiting)
 * and the yellow "I will be absent" button at the foot.
 */
export function MyLeaveScreen() {
  const { t } = useTranslation();
  const enabled = useSelfAbsence();
  const leave = useMyLeave();

  if (enabled === false) return <Redirect href="/student/me" />;
  if (enabled === undefined) return null;

  return (
    <View className="flex-1">
      <StudentBody reading>
        <PageHeader title={t('myLeave.title')} fallback="/student/me" />
        <Text tone="secondary">{t('myLeave.intro')}</Text>
        <QueryView
          pending={leave.isPending}
          error={leave.isError}
          onRetry={() => void leave.refetch()}
        >
          {(leave.data ?? []).length === 0 ? (
            <EmptyState icon={CalendarOff} message={t('myLeave.none')} />
          ) : (
            (leave.data ?? []).map((request) => <LeaveCard key={request.id} request={request} />)
          )}
        </QueryView>
        <View aria-hidden className="h-18" />
      </StudentBody>
      <Fab
        label={t('myLeave.ask')}
        icon={CalendarPlus}
        onPress={() => router.push('/student/me/leave-new')}
      />
    </View>
  );
}

/** "Fri, 20 Dec", or "Mon, 25 Nov to Tue, 26 Nov" (canvas S-Leave). */
export function leaveDays(from: string, to: string, join: (a: string, b: string) => string) {
  return from === to
    ? formatDayShortYear(from)
    : join(formatDayShortYear(from), formatDayShortYear(to));
}

function LeaveCard({ request }: { request: MyLeave }) {
  const { t } = useTranslation();
  const toast = useToast();
  const withdraw = useWithdrawLeave();
  const error = useSaveError(withdraw.error);
  const [confirming, setConfirming] = useState(false);

  return (
    <Card>
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text className="flex-1 font-bold">
          {leaveDays(request.fromDate, request.toDate, (from, to) =>
            t('myLeave.range', { from, to }),
          )}
        </Text>
        <LeaveStatusLabel status={request.status} />
      </View>
      <Text variant="small" tone="muted">
        {request.reason}
      </Text>
      {request.status === 'pending' ? (
        <Text variant="small" tone="secondary">
          {t('myLeave.waiting')}
        </Text>
      ) : null}
      {request.status === 'rejected' ? (
        <Text variant="small" tone="secondary">
          {t('myLeave.rejectedHint')}
        </Text>
      ) : null}
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {request.status === 'pending' ? (
        confirming ? (
          <View className="gap-2">
            <Text>{t('myLeave.withdrawConfirm')}</Text>
            <View className="flex-row flex-wrap gap-2">
              <Button
                label={t('myLeave.withdrawYes')}
                variant="danger"
                loading={withdraw.isPending}
                onPress={() =>
                  withdraw.mutate(request.id, {
                    onSuccess: () => {
                      toast.show(t('myLeave.withdrawn'), 'success');
                      setConfirming(false);
                    },
                  })
                }
              />
              <Button
                label={t('myLeave.keep')}
                variant="ghost"
                disabled={withdraw.isPending}
                onPress={() => setConfirming(false)}
              />
            </View>
          </View>
        ) : (
          <View className="-ml-4 flex-row">
            <Button
              label={t('myLeave.withdraw')}
              variant="ghost"
              size="sm"
              onPress={() => setConfirming(true)}
            />
          </View>
        )
      ) : null}
    </Card>
  );
}
