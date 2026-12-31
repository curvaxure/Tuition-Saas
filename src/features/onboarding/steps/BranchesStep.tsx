// Wizard step 3 (canvas Onboard st2): the places you teach. Each row opens to
// edit its name and address; add and remove inside the step.
import { useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Icon, IconButton, Text, TextField } from '@/components/ui';
import { setupKeys, useBranchDetails } from '@/features/setup/queries';
import { shellKeys } from '@/features/shell/queries';
import {
  saveOnboardingBranches,
  type CentreSetup,
  type OnboardingBranch,
} from '@/services/onboardingApi';

import { showsTrial } from '../progress';
import { useSaveStep } from '../queries';
import { useStepSave } from '../stepContext';

type Row = OnboardingBranch & { key: string; editing: boolean };

export function BranchesStep({ setup }: { setup: CentreSetup }) {
  const branches = useBranchDetails();
  return (
    <QueryView
      pending={branches.isPending}
      error={branches.isError}
      onRetry={() => void branches.refetch()}
    >
      {branches.data ? (
        <BranchList
          setup={setup}
          initial={branches.data
            .filter((b) => b.isActive)
            .map((b) => ({
              key: b.id,
              id: b.id,
              name: b.name,
              address: b.address ?? '',
              editing: false,
            }))}
        />
      ) : null}
    </QueryView>
  );
}

let nextKey = 0;

function BranchList({ setup, initial }: { setup: CentreSetup; initial: Row[] }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const save = useSaveStep(saveOnboardingBranches);
  const [rows, setRows] = useState<Row[]>(() =>
    initial.length > 0 ? initial : [{ key: 'new0', name: '', address: '', editing: true }],
  );
  const [tried, setTried] = useState(false);
  const limit = setup.branchLimit;
  const atLimit = limit !== null && rows.length >= limit;

  const update = (key: string, change: Partial<Row>) =>
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...change } : r)));

  useStepSave(async () => {
    if (rows.some((r) => !r.name.trim())) {
      setTried(true);
      setRows((list) => list.map((r) => (r.name.trim() ? r : { ...r, editing: true })));
      return false;
    }
    await save.mutateAsync(
      rows.map((r) => ({ id: r.id, name: r.name.trim(), address: r.address.trim() })),
    );
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: setupKeys.all }),
      queryClient.invalidateQueries({ queryKey: shellKeys.branches() }),
    ]);
    return true;
  });

  return (
    <View className="gap-3">
      <Text tone="muted" className="text-body">
        {t('onboarding.branches.intro')}
      </Text>
      <View className="overflow-hidden rounded-card border border-default bg-surface">
        {rows.map((row, i) => (
          <View key={row.key} className={i > 0 ? 'border-t border-default' : undefined}>
            {row.editing ? (
              <View className="gap-3 p-4">
                <TextField
                  label={t('onboarding.branches.name')}
                  value={row.name}
                  onChangeText={(name) => update(row.key, { name })}
                  error={
                    tried && !row.name.trim() ? t('onboarding.branches.nameRequired') : undefined
                  }
                />
                <TextField
                  label={t('onboarding.branches.address')}
                  placeholder={t('onboarding.branches.addressPlaceholder')}
                  value={row.address}
                  onChangeText={(address) => update(row.key, { address })}
                />
                <View className="flex-row justify-end gap-2">
                  {rows.length > 1 ? (
                    <Button
                      label={t('onboarding.branches.remove', { name: row.name || '' })}
                      icon={Trash2}
                      variant="danger"
                      size="sm"
                      onPress={() => setRows((list) => list.filter((r) => r.key !== row.key))}
                    />
                  ) : null}
                  <Button
                    label={t('onboarding.branches.done')}
                    size="sm"
                    variant="outline"
                    disabled={!row.name.trim()}
                    onPress={() => update(row.key, { editing: false })}
                  />
                </View>
              </View>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('onboarding.branches.edit', { name: row.name })}
                onPress={() => update(row.key, { editing: true })}
                className="min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle"
              >
                <View className="h-10 w-10 items-center justify-center rounded-lg bg-subtle">
                  <Icon icon={MapPin} size={20} tone="secondary" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text numberOfLines={1} className="font-semibold">
                    {row.name}
                  </Text>
                  <Text variant="small" tone="muted" numberOfLines={1}>
                    {row.address || t('onboarding.branches.noAddress')}
                  </Text>
                </View>
                <Icon icon={Pencil} size={16} tone="muted" />
                {rows.length > 1 ? (
                  <IconButton
                    icon={Trash2}
                    tone="error"
                    accessibilityLabel={t('onboarding.branches.remove', { name: row.name })}
                    onPress={() => setRows((list) => list.filter((r) => r.key !== row.key))}
                  />
                ) : null}
              </Pressable>
            )}
          </View>
        ))}
      </View>
      <Button
        label={t('onboarding.branches.add')}
        icon={Plus}
        variant="outline"
        fullWidth
        disabled={atLimit}
        onPress={() => {
          nextKey += 1;
          setRows((list) => [
            ...list,
            { key: `new${nextKey}`, name: '', address: '', editing: true },
          ]);
        }}
      />
      <Text variant="small" tone="muted">
        {limit === null
          ? t('onboarding.branches.unlimited')
          : showsTrial(setup)
            ? t('onboarding.branches.limit', { count: limit })
            : t('onboarding.branches.planLimit', { count: limit })}
      </Text>
    </View>
  );
}
