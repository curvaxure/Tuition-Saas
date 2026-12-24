import { router } from 'expo-router';
import { Headset, MessageCircleQuestion, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView, SectionHeader } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  Icon,
  ListItem,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { formatMoment } from '@/lib/dates';

import { useEndSupportAccess, useGrantSupportAccess, useSupportAccess } from './queries';
import { SegmentedChoice } from './SegmentedChoice';

const HOURS = [1, 4, 8, 24] as const;
type Hours = (typeof HOURS)[number];

/**
 * Centre head: let the platform support team in for 1 to 24 hours, end it
 * at any time, and see every visit (roles doc "Your own team gets separate
 * roles"; canvas W-P-Support is the support side).
 */
export function SupportAccessScreen() {
  const { t } = useTranslation();
  const access = useSupportAccess();
  const end = useEndSupportAccess();
  const toast = useToast();
  const [granting, setGranting] = useState(false);
  const endError = useSaveError(end.error);

  const onEnd = () =>
    end.mutate(undefined, { onSuccess: () => toast.show(t('policies.support.ended')) });

  return (
    <PageBody>
      <View className="w-full max-w-reading gap-3">
        <SectionHeader title={t('policies.support.title')} pageTitle />
        <QueryView
          pending={access.isPending}
          error={access.isError}
          onRetry={() => void access.refetch()}
        >
          {access.data ? (
            <>
              {access.data.grant ? (
                <Card className="gap-2 border-accent bg-accent-soft">
                  <View className="flex-row items-center gap-3">
                    <Icon icon={ShieldCheck} size={24} tone="accent" />
                    <Text variant="heading" className="flex-1">
                      {t('policies.support.onTitle', {
                        time: formatMoment(access.data.grant.endsAt),
                      })}
                    </Text>
                  </View>
                  <Text variant="small" tone="secondary">
                    {t('policies.support.onBody')}
                  </Text>
                  {access.data.grant.note ? (
                    <Text variant="small">{access.data.grant.note}</Text>
                  ) : null}
                  {endError ? (
                    <Text tone="error" accessibilityRole="alert">
                      {endError}
                    </Text>
                  ) : null}
                  <Button
                    label={t('policies.support.end')}
                    variant="danger"
                    loading={end.isPending}
                    onPress={onEnd}
                    align="start"
                  />
                </Card>
              ) : granting ? (
                <GrantForm onDone={() => setGranting(false)} />
              ) : (
                <Card className="gap-2">
                  <View className="flex-row items-center gap-3">
                    <Icon icon={Headset} size={24} tone="muted" />
                    <Text variant="heading" className="flex-1">
                      {t('policies.support.offTitle')}
                    </Text>
                  </View>
                  <Text variant="small" tone="secondary">
                    {t('policies.support.offBody')}
                  </Text>
                  <Button
                    label={t('policies.support.letIn')}
                    onPress={() => setGranting(true)}
                    align="start"
                  />
                </Card>
              )}

              <Text variant="caption" tone="muted" className="mt-2 uppercase">
                {t('policies.support.visits')}
              </Text>
              {access.data.visits.length === 0 ? (
                <Text tone="secondary">{t('policies.support.noVisits')}</Text>
              ) : (
                <Card padded={false}>
                  {access.data.visits.map((visit, index) => (
                    <View
                      key={visit.id}
                      className={`gap-1 px-4 py-3 ${index > 0 ? 'border-t border-default' : ''}`}
                    >
                      <View className="flex-row flex-wrap items-center justify-between gap-2">
                        <Text variant="bodyStrong">{visit.staffName}</Text>
                        {visit.isOpen ? (
                          <StatusLabel status="pending" label={t('policies.support.inProgress')} />
                        ) : null}
                      </View>
                      <Text variant="small" tone="secondary">
                        {t('policies.support.visitTime', {
                          from: formatMoment(visit.startedAt),
                          to: formatMoment(visit.endedAt),
                        })}
                      </Text>
                      <Text variant="small">{visit.reason}</Text>
                    </View>
                  ))}
                </Card>
              )}
            </>
          ) : null}
        </QueryView>

        <Card padded={false} className="mt-2">
          <ListItem
            title={t('policies.support.contact')}
            subtitle={t('policies.support.contactHint')}
            icon={MessageCircleQuestion}
            onPress={() => router.push('/staff/support')}
          />
        </Card>
      </View>
    </PageBody>
  );
}

function GrantForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const grant = useGrantSupportAccess();
  const toast = useToast();
  const error = useSaveError(grant.error);
  const [hours, setHours] = useState<Hours>(4);
  const [note, setNote] = useState('');

  const onGrant = () =>
    grant.mutate(
      { hours, note },
      {
        onSuccess: () => {
          toast.show(
            t('policies.support.granted', {
              time: formatMoment(new Date(Date.now() + hours * 3600_000).toISOString()),
            }),
          );
          onDone();
        },
      },
    );

  return (
    <Card className="gap-3">
      <Text variant="heading">{t('policies.support.letIn')}</Text>
      <Text variant="small" tone="secondary" className="font-semibold">
        {t('policies.support.hours')}
      </Text>
      <SegmentedChoice<Hours>
        label={t('policies.support.hours')}
        value={hours}
        onChange={setHours}
        options={HOURS.map((h) => ({
          value: h,
          label: t('policies.support.hoursOption', { count: h }),
        }))}
      />
      <TextField
        label={t('policies.support.note')}
        value={note}
        onChangeText={setNote}
        maxLength={300}
        multiline
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button label={t('policies.support.grant')} loading={grant.isPending} onPress={onGrant} />
        <Button label={t('common.cancel')} variant="outline" onPress={onDone} />
      </View>
    </Card>
  );
}
