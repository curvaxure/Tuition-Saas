import {
  BriefcaseBusiness,
  DoorOpen,
  FileText,
  PhoneIncoming,
  GraduationCap,
  Info,
  Trash2,
  UserRound,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import {
  Button,
  Card,
  EmptyState,
  Icon,
  IconTile,
  StatusLabel,
  Text,
  useToast,
} from '@/components/ui';
import { DataTable, OfficePage } from '@/features/office';
import { useWorkingBranch } from '@/features/setup/parts';
import { formatMoment } from '@/lib/dates';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { daysLeft, type DeletedItem, type DeletedKind } from '@/services/deletedApi';

import { useDeleted, useDeletedRights, useRestore } from './queries';

const KIND_ICON: Record<DeletedKind, LucideIcon> = {
  student: GraduationCap,
  teacher: UserRound,
  admin: BriefcaseBusiness,
  enquiry: PhoneIncoming,
  note: FileText,
  room: DoorOpen,
};

/**
 * Recently deleted (canvas A-Deleted, W-A-Deleted): the note on what
 * happens after 30 days, then each restorable item with what it was,
 * where, when it went and the days left, and Restore in place (it turns
 * into a green "Restored"). Phones: a card per item; wide: one table.
 * People need the Accounts switch, rooms the Academics switch; the
 * database lists only the enquiries and notes the caller may restore.
 */
export function DeletedScreen() {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const toast = useToast();
  const rights = useDeletedRights();
  const { branchId, branches, loading } = useWorkingBranch();
  const branchName = branches.find((branch) => branch.id === branchId)?.name ?? '';
  const deleted = useDeleted(loading ? null : branchId, branchName);
  const restore = useRestore();
  // Restored items stay on screen as "Restored" until the page is left,
  // though the refetched list no longer has them.
  const [restored, setRestored] = useState<ReadonlyMap<string, DeletedItem>>(new Map());
  const [busy, setBusy] = useState<string | null>(null);

  const items = (deleted.data ?? []).filter((item) => {
    if (item.kind === 'room') return rights.rooms;
    if (item.kind === 'enquiry' || item.kind === 'note') return true;
    return rights.people;
  });
  const shown = [
    ...items,
    ...[...restored.values()].filter((gone) => !items.some((item) => item.key === gone.key)),
  ];

  const onRestore = async (item: DeletedItem) => {
    setBusy(item.key);
    try {
      await restore.mutateAsync({ kind: item.kind, id: item.id });
    } catch {
      toast.show(t('deleted.failed'), 'error');
      return;
    } finally {
      setBusy(null);
    }
    setRestored((now) => new Map(now).set(item.key, item));
    toast.show(t('deleted.restoredToast', { name: item.name }));
  };

  const kindLabel = (item: DeletedItem) => t(`deleted.kinds.${item.kind}`);
  const when = (item: DeletedItem) =>
    item.deletedAt
      ? t('deleted.deletedOn', { date: formatMoment(item.deletedAt) })
      : t('deleted.madeInactive');
  const left = (item: DeletedItem) =>
    item.deletedAt ? t('deleted.daysLeft', { count: daysLeft(item.deletedAt) }) : null;

  const action = (item: DeletedItem) =>
    restored.has(item.key) ? (
      <StatusLabel status="approved" label={t('deleted.restored')} />
    ) : (
      <Button
        label={t('deleted.restore')}
        variant="outline"
        size="sm"
        loading={busy === item.key}
        disabled={busy !== null && busy !== item.key}
        accessibilityLabel={t('deleted.restoreItem', { name: item.name })}
        onPress={() => void onRestore(item)}
      />
    );

  return (
    <OfficePage>
      <Card tone="accentSoft" className="flex-row items-center gap-2.5">
        <Icon icon={Info} tone="accent" />
        <Text variant="small" tone="secondary" className="flex-1">
          {t('deleted.note')}
        </Text>
      </Card>
      <QueryView
        pending={loading || (branchId !== null && deleted.isPending)}
        error={deleted.isError}
        onRetry={() => void deleted.refetch()}
      >
        {shown.length === 0 ? (
          <EmptyState icon={Trash2} message={t('deleted.empty')} />
        ) : wide ? (
          <Card padded={false}>
            <DataTable
              columns={[
                { key: 'item', label: t('deleted.columns.item'), grow: 2 },
                { key: 'kind', label: t('deleted.columns.kind') },
                { key: 'where', label: t('deleted.columns.where') },
                { key: 'when', label: t('deleted.columns.when'), grow: 1.4 },
                { key: 'left', label: t('deleted.columns.left') },
                { key: 'action', label: t('deleted.columns.action') },
              ]}
              rows={shown}
              rowKey={(item) => item.key}
              renderCell={(item, column) => {
                switch (column.key) {
                  case 'item':
                    return (
                      <Text numberOfLines={1} className="font-bold">
                        {item.name}
                      </Text>
                    );
                  case 'kind':
                    return kindLabel(item);
                  case 'where':
                    return item.where || '–';
                  case 'when':
                    return when(item);
                  case 'left':
                    return item.deletedAt ? String(daysLeft(item.deletedAt)) : '–';
                  default:
                    return action(item);
                }
              }}
            />
          </Card>
        ) : (
          shown.map((item) => (
            <Card key={item.key} className="flex-row items-center gap-3">
              <IconTile icon={KIND_ICON[item.kind]} tone="n" />
              <View className="min-w-0 flex-1">
                <Text numberOfLines={1} className="font-bold">
                  {item.name}
                </Text>
                <Text variant="caption" tone="muted" numberOfLines={2}>
                  {[kindLabel(item), item.where, when(item)].filter(Boolean).join(' · ')}
                </Text>
                {left(item) ? (
                  <Text variant="caption" tone="warning">
                    {left(item)}
                  </Text>
                ) : null}
              </View>
              {action(item)}
            </Card>
          ))
        )}
      </QueryView>
    </OfficePage>
  );
}
