import { Redirect, router } from 'expo-router';
import { ArrowLeft, CalendarOff, CalendarPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, Card, EmptyState, Heading, Text, useToast } from '@/components/ui';
import { formatDateRange } from '@/lib/dates';
import { useFeature } from '@/lib/useFeature';
import type { MyLeave } from '@/services/leaveApi';

import { useMyLeave, useWithdrawLeave } from './queries';
import { LeaveStatusLabel } from './status';

/** Me → Leave: the student's requests, newest days first, and "Ask for leave". */
export function MyLeaveScreen() {
  const { t } = useTranslation();
  const enabled = useFeature('selfAbsence');
  const leave = useMyLeave();

  if (!enabled) return <Redirect href="/student/me" />;

  return (
    <PageBody>
      <View className="flex-row">
        <Button
          label={t('nav.me')}
          icon={ArrowLeft}
          variant="ghost"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/student/me'))}
        />
      </View>
      <Heading variant="title">{t('myLeave.title')}</Heading>
      <Text tone="secondary" className="max-w-reading">
        {t('myLeave.intro')}
      </Text>
      <View className="flex-row">
        <Button
          label={t('myLeave.ask')}
          icon={CalendarPlus}
          onPress={() => router.push('/student/me/leave-new')}
        />
      </View>
      <QueryView
        pending={leave.isPending}
        error={leave.isError}
        onRetry={() => void leave.refetch()}
      >
        {(leave.data ?? []).length === 0 ? (
          <EmptyState icon={CalendarOff} message={t('myLeave.none')} />
        ) : (
          <View className="w-full max-w-reading gap-3">
            {(leave.data ?? []).map((request) => (
              <LeaveCard key={request.id} request={request} />
            ))}
          </View>
        )}
      </QueryView>
    </PageBody>
  );
}

function LeaveCard({ request }: { request: MyLeave }) {
  const { t } = useTranslation();
  const toast = useToast();
  const withdraw = useWithdrawLeave();
  const error = useSaveError(withdraw.error);
  const [confirming, setConfirming] = useState(false);

  return (
    <Card className="gap-2">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="bodyStrong">{formatDateRange(request.fromDate, request.toDate)}</Text>
        <LeaveStatusLabel status={request.status} />
      </View>
      <Text tone="secondary">{request.reason}</Text>
      {request.status === 'pending' ? <Text tone="secondary">{t('myLeave.waiting')}</Text> : null}
      {request.status === 'rejected' ? (
        <Text tone="secondary">{t('myLeave.rejectedHint')}</Text>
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
          <View className="flex-row">
            <Button
              label={t('myLeave.withdraw')}
              variant="secondary"
              onPress={() => setConfirming(true)}
            />
          </View>
        )
      ) : null}
    </Card>
  );
}
