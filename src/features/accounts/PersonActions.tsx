import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useSaveError } from '@/components/formFields';
import { Button, Card, Text, useToast } from '@/components/ui';
import type { PersonStatus } from '@/services/accountsApi';

import { useChangeUsername, usePersonStatus, useResetPassword } from './queries';
import { renameSchema, type RenameForm } from './schema';
import { TemporaryPasswordCard } from './TemporaryPasswordCard';
import { FormUsernameField } from './UsernameField';

export interface ManagedPerson {
  id: string;
  fullName: string;
  username: string;
  status: PersonStatus;
}

type Panel = 'rename' | 'delete' | { password: string } | null;

/**
 * Account actions on a person (ui-context.md "Student profile" menu, same
 * on staff): change username, reset password, deactivate / reactivate,
 * delete (30-day undo) / restore. `canDelete` follows can_manage_person.
 */
export function PersonActions({
  person,
  canDelete = true,
  onDeleted,
}: {
  person: ManagedPerson;
  canDelete?: boolean;
  /** E.g. close the editor once the person is hidden. */
  onDeleted?: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [panel, setPanel] = useState<Panel>(null);
  const reset = useResetPassword();
  const status = usePersonStatus();
  const error = useSaveError(reset.error ?? status.error);
  const deleted = person.status === 'deleted';

  const run = async (action: 'deactivate' | 'reactivate' | 'delete' | 'restore') => {
    try {
      await status.mutateAsync({ id: person.id, action });
    } catch {
      return;
    }
    setPanel(null);
    toast.show(t(`accounts.actions.done.${action}`, { name: person.fullName }));
    if (action === 'delete') onDeleted?.();
  };

  const onReset = async () => {
    try {
      setPanel({ password: await reset.mutateAsync(person.id) });
    } catch {
      // shown below
    }
  };

  return (
    <View className="gap-3">
      <Text variant="bodyStrong">{t('accounts.actions.title')}</Text>
      {deleted ? <Text tone="secondary">{t('accounts.actions.deletedNote')}</Text> : null}
      <View className="flex-row flex-wrap gap-2">
        {deleted ? (
          <Button
            label={t('accounts.actions.restore')}
            variant="secondary"
            loading={status.isPending}
            onPress={() => void run('restore')}
          />
        ) : (
          <>
            <Button
              label={t('accounts.actions.rename')}
              variant="secondary"
              onPress={() => setPanel('rename')}
            />
            <Button
              label={t('accounts.actions.resetPassword')}
              variant="secondary"
              loading={reset.isPending}
              onPress={() => void onReset()}
            />
            <Button
              label={t(
                person.status === 'active'
                  ? 'accounts.actions.deactivate'
                  : 'accounts.actions.reactivate',
              )}
              variant="secondary"
              loading={status.isPending && status.variables?.action !== 'delete'}
              onPress={() => void run(person.status === 'active' ? 'deactivate' : 'reactivate')}
            />
            {canDelete ? (
              <Button
                label={t('accounts.actions.delete')}
                variant="danger"
                onPress={() => setPanel('delete')}
              />
            ) : null}
          </>
        )}
      </View>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}

      {panel === 'rename' ? <RenamePanel person={person} onDone={() => setPanel(null)} /> : null}
      {panel === 'delete' ? (
        <Card className="gap-3">
          <Text variant="bodyStrong">
            {t('accounts.actions.deleteTitle', { name: person.fullName })}
          </Text>
          <Text tone="secondary">{t('accounts.actions.deleteBody')}</Text>
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t('accounts.actions.deleteConfirm')}
              variant="danger"
              loading={status.isPending}
              onPress={() => void run('delete')}
            />
            <Button label={t('setup.cancel')} variant="ghost" onPress={() => setPanel(null)} />
          </View>
        </Card>
      ) : null}
      {panel && typeof panel === 'object' ? (
        <TemporaryPasswordCard
          name={person.fullName}
          username={person.username}
          password={panel.password}
          onDone={() => setPanel(null)}
        />
      ) : null}
    </View>
  );
}

function RenamePanel({ person, onDone }: { person: ManagedPerson; onDone: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const rename = useChangeUsername();
  const error = useSaveError(rename.error);
  const { control, handleSubmit } = useForm<RenameForm>({
    resolver: zodResolver(renameSchema),
    defaultValues: { username: person.username },
  });
  const onSave = handleSubmit(async ({ username }) => {
    try {
      await rename.mutateAsync({ id: person.id, username });
    } catch {
      return;
    }
    toast.show(t('accounts.actions.done.rename', { username }));
    onDone();
  });
  return (
    <Card className="gap-3">
      <Text variant="bodyStrong">
        {t('accounts.actions.renameTitle', { name: person.fullName })}
      </Text>
      <FormUsernameField control={control} name="username" current={person.username} />
      <Text variant="small" tone="secondary">
        {t('accounts.actions.renameNote')}
      </Text>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button label={t('setup.save')} loading={rename.isPending} onPress={() => void onSave()} />
        <Button label={t('setup.cancel')} variant="ghost" onPress={onDone} />
      </View>
    </Card>
  );
}
