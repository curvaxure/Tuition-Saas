import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useSaveError } from '@/components/formFields';
import { Button, Heading, Text, TextField, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';

import { useDeleteMyAccount } from './queries';

/**
 * "Delete my account" in Settings (app stores ask for it in the app). A
 * student's goes to the office as a delete request; staff accounts close
 * at once and the person is signed out. The last Centre head is told to
 * close the centre instead (the server refuses).
 */
export function DeleteAccountCard() {
  const { t } = useTranslation();
  const { state, signOut } = useSession();
  const remove = useDeleteMyAccount();
  const toast = useToast();
  const error = useSaveError(remove.error);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (state.status !== 'signedIn') return null;
  const role = state.user.profile.role;
  const body =
    role === 'student'
      ? t('policies.deleteAccount.bodyStudent')
      : role === 'super_admin'
        ? t('policies.deleteAccount.bodyHead')
        : t('policies.deleteAccount.bodyStaff');

  const onDelete = () =>
    remove.mutate(reason.trim(), {
      onSuccess: (outcome) => {
        setOpen(false);
        if (outcome === 'requested') toast.show(t('policies.deleteAccount.requested'));
        else void signOut();
      },
    });

  return (
    <View className="max-w-form gap-3 rounded-2xl border border-default bg-surface p-4">
      <Heading variant="heading">{t('policies.deleteAccount.row')}</Heading>
      {open ? (
        <>
          <Text variant="bodyStrong">{t('policies.deleteAccount.title')}</Text>
          <Text variant="small" tone="secondary">
            {body}
          </Text>
          <TextField
            label={t('policies.deleteAccount.reason')}
            value={reason}
            onChangeText={setReason}
            maxLength={500}
          />
          {error ? (
            <Text tone="error" accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <View className="flex-row flex-wrap gap-2">
            <Button
              label={t('policies.deleteAccount.confirm')}
              variant="danger"
              loading={remove.isPending}
              onPress={onDelete}
            />
            <Button label={t('common.cancel')} variant="outline" onPress={() => setOpen(false)} />
          </View>
        </>
      ) : (
        <Button
          label={t('policies.deleteAccount.row')}
          variant="danger"
          onPress={() => setOpen(true)}
          align="start"
        />
      )}
    </View>
  );
}
