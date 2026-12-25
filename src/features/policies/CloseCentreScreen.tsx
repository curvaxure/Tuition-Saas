import { Download, Power } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView, SectionHeader } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, Card, Text, TextField, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';

import { useCentreCode, useCloseCentre, useExportCentreData } from './queries';

/**
 * Centre head: download everything, then close the centre (type the code
 * to confirm). Everyone is signed out; the platform deletes the data 30
 * days later and can reopen the centre until then.
 */
export function CloseCentreScreen() {
  const { t } = useTranslation();
  const code = useCentreCode();
  const exportData = useExportCentreData();
  const close = useCloseCentre();
  const { signOut } = useSession();
  const toast = useToast();
  const exportError = useSaveError(exportData.error);
  const closeError = useSaveError(close.error);
  const [typed, setTyped] = useState('');
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState(false);
  const matches = !!code.data && typed.trim().toLowerCase() === code.data;

  const onClose = () =>
    close.mutate(
      { code: typed.trim(), reason: reason.trim() },
      {
        onSuccess: () => {
          toast.show(t('policies.close.closed'));
          void signOut();
        },
      },
    );

  return (
    <PageBody>
      <View className="w-full max-w-reading gap-3">
        <SectionHeader title={t('policies.close.title')} pageTitle />
        <Card className="gap-2">
          <Text variant="heading">{`1. ${t('policies.close.step1')}`}</Text>
          <Text variant="small" tone="secondary">
            {t('policies.close.step1Body')}
          </Text>
          {exportError ? (
            <Text tone="error" accessibilityRole="alert">
              {exportError}
            </Text>
          ) : null}
          <Button
            label={t('policies.close.download')}
            icon={Download}
            variant="secondary"
            loading={exportData.isPending}
            onPress={() => exportData.mutate()}
            align="start"
          />
        </Card>

        <Card className="gap-3">
          <Text variant="heading">{`2. ${t('policies.close.step2')}`}</Text>
          <Text variant="small" tone="secondary">
            {t('policies.close.step2Body')}
          </Text>
          <QueryView
            pending={code.isPending}
            error={code.isError}
            onRetry={() => void code.refetch()}
          >
            <TextField
              label={t('policies.close.code', { code: code.data ?? '' })}
              value={typed}
              onChangeText={setTyped}
              autoCapitalize="none"
              autoCorrect={false}
            />
            <TextField
              label={t('policies.close.reason')}
              value={reason}
              onChangeText={setReason}
              maxLength={500}
              multiline
            />
          </QueryView>
          {closeError ? (
            <Text tone="error" accessibilityRole="alert">
              {closeError}
            </Text>
          ) : null}
          {confirming ? (
            <View className="gap-2 rounded-xl bg-error-soft p-3">
              <Text variant="bodyStrong">{t('policies.close.confirmTitle')}</Text>
              <Text variant="small">{t('policies.close.confirmBody')}</Text>
              <View className="flex-row flex-wrap gap-2">
                <Button
                  label={t('policies.close.closeButton')}
                  variant="danger"
                  icon={Power}
                  loading={close.isPending}
                  onPress={onClose}
                />
                <Button
                  label={t('common.cancel')}
                  variant="outline"
                  onPress={() => setConfirming(false)}
                />
              </View>
            </View>
          ) : (
            <Button
              label={t('policies.close.closeButton')}
              variant="danger"
              icon={Power}
              disabled={!matches}
              onPress={() => setConfirming(true)}
              align="start"
            />
          )}
        </Card>
      </View>
    </PageBody>
  );
}
