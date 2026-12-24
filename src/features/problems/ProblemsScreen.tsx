import { CircleCheck, RotateCcw } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { FilterButton } from '@/components/filterButton';
import { ListSearch } from '@/components/listSearch';
import { Button, Card, EmptyState, Heading, StatusLabel, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { toAppError } from '@/lib/errors';
import { formatMoment } from '@/lib/dates';
import { matchesText } from '@/lib/search';
import type { Problem, ProblemStatus } from '@/services/problemsApi';

import { useProblems, useResolveProblem } from './queries';

/** SuperAdmin: problems people reported, open or resolved. */
export function ProblemsScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const isOwner = state.status === 'signedIn' && state.user.profile.role === 'super_admin';
  const [status, setStatus] = useState<ProblemStatus>('open');
  const list = useProblems(status, isOwner);
  const [query, setQuery] = useState('');
  const all = isOwner ? (list.data ?? []) : [];
  const rows = all.filter((row) =>
    matchesText(query, [
      row.message,
      row.reporterName,
      row.reporterUsername,
      row.branchName,
      row.screen,
      row.platform,
    ]),
  );

  return (
    <PageBody>
      <Heading variant="title">{t('problems.title')}</Heading>
      {!isOwner ? (
        <Text tone="secondary">{t('problems.ownerOnly')}</Text>
      ) : (
        <>
          <ListSearch
            value={query}
            onChangeText={setQuery}
            hint={t('problems.searchHint')}
            filter={
              <FilterButton
                title={t('problems.show')}
                options={[
                  { value: 'open' as const, label: t('problems.open') },
                  { value: 'resolved' as const, label: t('problems.resolved') },
                ]}
                value={status}
                onChange={setStatus}
              />
            }
          />
          <QueryView
            pending={list.isPending}
            error={list.isError}
            onRetry={() => void list.refetch()}
          >
            {rows.length === 0 ? (
              <EmptyState
                icon={CircleCheck}
                message={
                  all.length
                    ? t('common.noMatch')
                    : status === 'open'
                      ? t('problems.noneOpen')
                      : t('problems.noneResolved')
                }
              />
            ) : (
              <View className="gap-4">
                {rows.map((row) => (
                  <ProblemCard key={row.id} row={row} />
                ))}
              </View>
            )}
          </QueryView>
        </>
      )}
    </PageBody>
  );
}

function ProblemCard({ row }: { row: Problem }) {
  const { t } = useTranslation();
  const toast = useToast();
  const resolve = useResolveProblem();
  const open = row.status === 'open';
  const where = [row.screen, row.platform, row.appVersion].filter(Boolean).join(' · ');
  return (
    <Card className="w-full max-w-reading gap-3">
      <View className="flex-row flex-wrap items-center justify-between gap-2">
        <Text variant="bodyStrong" className="min-w-0 flex-1">
          {`${row.reporterName} (${row.reporterUsername})`}
        </Text>
        {open ? (
          <StatusLabel status="pending" label={t('problems.open')} />
        ) : (
          <StatusLabel status="approved" label={t('problems.resolved')} />
        )}
      </View>
      <Text variant="small" tone="secondary">
        {[t(`problems.role.${row.role as 'student'}`), row.branchName, formatMoment(row.createdAt)]
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <Text>{row.message}</Text>
      {where ? (
        <Text variant="small" tone="muted">
          {t('problems.where', { where })}
        </Text>
      ) : null}
      <View className="flex-row">
        <Button
          label={open ? t('problems.markResolved') : t('problems.reopen')}
          icon={open ? CircleCheck : RotateCcw}
          variant={open ? 'secondary' : 'ghost'}
          loading={resolve.isPending}
          onPress={() =>
            resolve.mutate(
              { id: row.id, resolved: open },
              {
                onSuccess: () =>
                  toast.show(open ? t('problems.resolvedToast') : t('problems.reopenedToast')),
                onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
              },
            )
          }
        />
      </View>
    </Card>
  );
}
