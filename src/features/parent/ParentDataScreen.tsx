import { Send, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, StatusLabel, Text, TextField, useToast } from '@/components/ui';
import { useSaveError } from '@/components/formFields';
import { useStudentConsents } from '@/features/dataRequests/queries';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import type { DataRequestKind } from '@/services/dataRequestsApi';
import type { Child } from '@/services/parentApi';

import { ParentFrame } from './ParentFrame';
import { Body, Eyebrow, IconTile, Panel, Row } from './parts';
import { useAskChildDataRequest, useChildDataRequests } from './queries';

const KINDS: readonly DataRequestKind[] = ['export', 'delete', 'withdraw_consent'];

/** Consent and data (canvas P-Data): the child's consent, and requests to the office. */
export function ParentDataScreen() {
  const { t } = useTranslation();
  return (
    <ParentFrame title={t('parent.data.title')} back="/parent/me" bell={false}>
      {(child) => <DataBody child={child} />}
    </ParentFrame>
  );
}

export function DataBody({ child }: { child: Child }) {
  const { t } = useTranslation();
  const toast = useToast();
  const consents = useStudentConsents(child.studentId);
  const requests = useChildDataRequests(child.studentId);
  const ask = useAskChildDataRequest();
  const error = useSaveError(ask.error);
  const [kind, setKind] = useState<DataRequestKind | null>(null);
  const [note, setNote] = useState('');
  const current = (consents.data ?? []).find((c) => c.withdrawnAt === null) ?? null;

  return (
    <Body>
      <QueryView
        pending={consents.isPending}
        error={consents.isError}
        onRetry={() => void consents.refetch()}
      >
        <Panel className="flex-row items-start gap-3">
          <IconTile icon={ShieldCheck} tone="g" />
          <View className="min-w-0 flex-1">
            <Text className="font-bold">{t('parent.data.consent')}</Text>
            <Text variant="small" tone="muted">
              {current
                ? t('parent.data.given', {
                    name: current.givenBy,
                    date: formatDate(current.givenAt.slice(0, 10)),
                    version: current.policyVersion,
                  })
                : t('parent.data.noConsent')}
            </Text>
          </View>
        </Panel>
      </QueryView>
      <Eyebrow>{t('parent.data.ask')}</Eyebrow>
      <View accessibilityRole="radiogroup" className="gap-3">
        {KINDS.map((k) => {
          const on = kind === k;
          return (
            <Pressable
              key={k}
              accessibilityRole="radio"
              aria-checked={on}
              onPress={() => setKind(k)}
              className={cn(
                'flex-row items-center gap-3 rounded-card border p-4',
                on ? 'border-ink bg-accent-soft' : 'border-default bg-surface hover:bg-subtle',
              )}
            >
              <View
                aria-hidden
                className={cn(
                  'h-6 w-6 items-center justify-center rounded-full border-2',
                  on ? 'border-ink' : 'border-strong',
                )}
              >
                {on ? <View className="h-3 w-3 rounded-full bg-ink" /> : null}
              </View>
              <View className="min-w-0 flex-1">
                <Text className="font-bold">{t(`myData.asks.${k}`)}</Text>
                <Text variant="small" tone="muted">
                  {t(`myData.warn.${k}`)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {kind ? (
        <TextField
          label={t('myData.note')}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={500}
        />
      ) : null}
      {error ? (
        <Text variant="small" tone="error">
          {error}
        </Text>
      ) : null}
      <Button
        label={t('myData.send')}
        icon={Send}
        variant={kind ? 'primary' : 'outline'}
        fullWidth
        disabled={!kind}
        loading={ask.isPending}
        onPress={() =>
          kind &&
          ask.mutate(
            { studentId: child.studentId, kind, note },
            {
              onSuccess: () => {
                toast.show(t('myData.sent'), 'success');
                setKind(null);
                setNote('');
              },
            },
          )
        }
      />
      {(requests.data ?? []).length > 0 ? (
        <>
          <Eyebrow>{t('myData.requests')}</Eyebrow>
          <Panel flat>
            {(requests.data ?? []).map((r, index) => (
              <Row
                key={r.id}
                first={index === 0}
                title={t(`myData.asks.${r.kind}`)}
                sub={formatDate(r.receivedOn)}
                right={
                  <StatusLabel
                    status={
                      r.status === 'open'
                        ? 'pending'
                        : r.status === 'done'
                          ? 'approved'
                          : 'rejected'
                    }
                    label={t(`parent.data.status.${r.status}`)}
                  />
                }
              />
            ))}
          </Panel>
        </>
      ) : null}
    </Body>
  );
}
