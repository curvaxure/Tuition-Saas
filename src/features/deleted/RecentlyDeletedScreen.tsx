// Recently deleted (canvas A-Deleted, W-A-Deleted): people deleted in the
// last 30 days with the days left and Restore. A yellow note says what
// happens after 30 days. Phones: a card per person; wide: a table (Item,
// Kind, Where, Days left, Restore). The app keeps only people this way;
// other items are deleted for good, so they are not listed.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronLeft, Info, RotateCcw, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import {
  Button,
  Card,
  EmptyState,
  Heading,
  Icon,
  IconButton,
  IconTile,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import { TableCard } from '@/features/setup/tableCard';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { restorePerson } from '@/services/accountsApi';
import { daysLeft, listDeletedPeople, type DeletedPerson } from '@/services/deletedApi';

const deletedKey = ['accounts', 'deleted'] as const;

export function RecentlyDeletedScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';
  const { branchId, branches } = useWorkingBranch();
  const client = useQueryClient();
  const list = useQuery({ queryKey: deletedKey, queryFn: listDeletedPeople });
  const [restored, setRestored] = useState<string[]>([]);
  const restore = useMutation({
    mutationFn: restorePerson,
    onSuccess: (_, id) => {
      setRestored((ids) => [...ids, id]);
      void client.invalidateQueries({ queryKey: ['accounts'] });
    },
  });
  const nameOf = (id: string) => branches.find((b) => b.id === id)?.name ?? '';
  const rows = (list.data ?? []).filter(
    (p) => branchId === null || p.branchIds.includes(branchId) || restored.includes(p.id),
  );
  const where = (p: DeletedPerson) => p.branchIds.map(nameOf).filter(Boolean).join(', ');
  const kind = (p: DeletedPerson) => t(`deleted.kinds.${p.role}`);
  const left = (p: DeletedPerson) => t('deleted.daysLeft', { count: daysLeft(p.deletedAt) });
  const scope = [branchId ? nameOf(branchId) : t('deleted.allBranches'), t('deleted.kept')].join(
    ' · ',
  );

  const action = (p: DeletedPerson) =>
    restored.includes(p.id) ? (
      <StatusLabel status="approved" label={t('deleted.restored')} />
    ) : (
      <Button
        label={t('deleted.restore')}
        accessibilityLabel={t('deleted.restoreName', { name: p.name })}
        icon={RotateCcw}
        variant="outline"
        size="sm"
        loading={restore.isPending && restore.variables === p.id}
        disabled={restore.isPending}
        onPress={() =>
          restore.mutate(p.id, {
            onSuccess: () => toast.show(t('deleted.restoredToast', { name: p.name }), 'success'),
            onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
          })
        }
      />
    );

  const note = (
    <Card tone="accentSoft" className="flex-row items-center gap-2.5">
      <Icon icon={Info} size={18} tone="warning" />
      <Text variant="small" tone="secondary" className="flex-1">
        {t('deleted.note')}
      </Text>
    </Card>
  );
  const empty = <EmptyState icon={Trash2} message={t('deleted.none')} />;

  const content = wide ? (
    rows.length === 0 ? (
      empty
    ) : (
      <TableCard
        columns={[
          { key: 'item', label: t('deleted.item') },
          { key: 'kind', label: t('deleted.kind'), width: 'w-36' },
          { key: 'where', label: t('deleted.where') },
          { key: 'left', label: t('deleted.left'), width: 'w-36' },
          { key: 'action', label: '', width: 'w-36', align: 'right' },
        ]}
        rows={rows.map((p) => ({
          key: p.id,
          cells: {
            item: (
              <Text variant="bodyStrong" numberOfLines={1}>
                {p.name}
              </Text>
            ),
            kind: kind(p),
            where: where(p),
            left: (
              <Text numeric numberOfLines={1}>
                {left(p)}
              </Text>
            ),
            action: action(p),
          },
        }))}
      />
    )
  ) : rows.length === 0 ? (
    empty
  ) : (
    rows.map((p) => (
      <Card key={p.id} className="flex-row items-center gap-3">
        <IconTile icon={Trash2} tone="n" />
        <View className="min-w-0 flex-1">
          <Text variant="bodyStrong" numberOfLines={1}>
            {p.name}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {[kind(p), where(p), p.detail].filter(Boolean).join(' · ')}
          </Text>
          <Text variant="caption" tone="warning">
            {left(p)}
          </Text>
        </View>
        {action(p)}
      </Card>
    ))
  );

  return (
    <ScrollView
      contentContainerClassName={
        wide
          ? 'w-full max-w-content self-center gap-4.5 px-8 pb-10 pt-2'
          : 'w-full gap-3 px-4 pb-7 pt-2'
      }
    >
      {/* Canvas A-Deleted .top: back, "Recently deleted", branch · kept for 30 days. */}
      <View className="flex-row items-center gap-2.5">
        <IconButton
          icon={ChevronLeft}
          size={24}
          accessibilityLabel={t('setup.manage.back')}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace('/staff/audit-log' as never)
          }
          className="-ml-2"
        />
        <View className="min-w-0 flex-1">
          <Heading variant={wide ? 'page' : 'title'} numberOfLines={1}>
            {t('deleted.title')}
          </Heading>
          <Text variant="small" tone="muted" className="font-medium" numberOfLines={1}>
            {scope}
          </Text>
        </View>
      </View>
      {note}
      <QueryView pending={list.isPending} error={list.isError} onRetry={() => void list.refetch()}>
        {content}
      </QueryView>
    </ScrollView>
  );
}
