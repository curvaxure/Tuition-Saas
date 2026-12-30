import { Send, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { cleanText } from '@/lib/text';
import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, Card, IconTile, StatusLabel, Text, TextField, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { Eyebrow, PageHeader, StudentBody } from '@/features/student/parts';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import type { DataRequestKind } from '@/services/dataRequestsApi';

import { useAskDataRequest, useDataRequests, useStudentConsents } from './queries';

const ASKS: DataRequestKind[] = ['export', 'delete', 'withdraw_consent'];
const STATUS = { open: 'pending', done: 'approved', rejected: 'rejected' } as const;

/**
 * Student "My data" (canvas S-MyData; the parent acts): the consent on
 * record, the three requests to the office as radio cards (a copy of the
 * data, delete the account, withdraw consent), the parent's name and Send
 * request, then earlier requests and their answers. The office does the
 * work; self-service is Phase 3.
 */
export function MyDataScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const { state } = useSession();
  const me = state.status === 'signedIn' ? state.user.profile.id : null;
  const consents = useStudentConsents(me);
  const requests = useDataRequests();
  const ask = useAskDataRequest();
  const error = useSaveError(ask.error);
  const [kind, setKind] = useState<DataRequestKind>('export');
  const [typed, setTyped] = useState<string | null>(null);
  const live = (consents.data ?? []).find((c) => !c.withdrawnAt) ?? consents.data?.[0];
  const name = typed ?? live?.givenBy ?? '';

  return (
    <StudentBody reading>
      <PageHeader title={t('myData.title')} fallback="/student/me" />
      <Card className="flex-row items-start gap-3">
        <IconTile icon={ShieldCheck} tone="g" />
        <View className="min-w-0 flex-1">
          <Text accessibilityRole="header" className="font-bold">
            {t('myData.consent')}
          </Text>
          <QueryView
            pending={consents.isPending}
            error={consents.isError}
            onRetry={() => void consents.refetch()}
          >
            <Text variant="small" tone="muted">
              {live
                ? `${t('myData.given', {
                    name: live.givenBy,
                    relation: t(`dataRequests.relations.${live.relation}`),
                    date: formatDate(live.givenAt.slice(0, 10)),
                    version: live.policyVersion,
                  })}${
                    live.withdrawnAt
                      ? ` ${t('myData.withdrawn', { date: formatDate(live.withdrawnAt.slice(0, 10)) })}`
                      : ''
                  }`
                : t('myData.none')}
            </Text>
          </QueryView>
        </View>
      </Card>

      <Eyebrow>{t('myData.ask')}</Eyebrow>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('myData.ask')} className="gap-3">
        {ASKS.map((option) => (
          <AskCard
            key={option}
            kind={option}
            selected={kind === option}
            onPress={() => setKind(option)}
          />
        ))}
      </View>
      <TextField
        label={t('myData.requestedBy')}
        placeholder={t('myData.fullName')}
        value={name}
        onChangeText={setTyped}
        maxLength={100}
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <Button
        label={t('myData.send')}
        icon={Send}
        variant={kind === 'export' ? 'primary' : 'danger'}
        fullWidth
        disabled={cleanText(name).length < 2}
        loading={ask.isPending}
        onPress={() =>
          ask.mutate(
            { kind, requestedBy: name, note: '' },
            { onSuccess: () => toast.show(t('myData.sent'), 'success') },
          )
        }
      />
      <Text variant="small" tone="muted" className="text-center">
        {t('myData.onlyParent')}
      </Text>

      <QueryView
        pending={requests.isPending}
        error={requests.isError}
        onRetry={() => void requests.refetch()}
      >
        {(requests.data ?? []).length === 0 ? null : (
          <>
            <Eyebrow>{t('myData.requests')}</Eyebrow>
            <Card padded={false}>
              {(requests.data ?? []).map((row, index) => (
                <View
                  key={row.id}
                  className={cn('gap-1 px-4 py-3', index > 0 && 'border-t border-default')}
                >
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text variant="bodyStrong">{t(`dataRequests.kinds.${row.kind}`)}</Text>
                    <StatusLabel
                      status={STATUS[row.status]}
                      label={t(`dataRequests.status.${row.status}`)}
                    />
                  </View>
                  <Text variant="small" tone="muted">
                    {t('dataRequests.askedBy', {
                      name: row.requestedBy,
                      date: formatDate(row.receivedOn),
                    })}
                  </Text>
                  {row.note ? <Text variant="small">{row.note}</Text> : null}
                </View>
              ))}
            </Card>
          </>
        )}
      </QueryView>
    </StudentBody>
  );
}

/**
 * Canvas S-MyData ask card: a radio, the bold ask and what it does; the
 * picked one has an ink edge on the yellow tint.
 */
function AskCard({
  kind,
  selected,
  onPress,
}: {
  kind: DataRequestKind;
  selected: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={t(`myData.asks.${kind}`)}
      aria-checked={selected}
      onPress={onPress}
      className={cn(
        'flex-row items-center gap-3 rounded-card border p-4',
        selected ? 'border-ink bg-accent-soft' : 'border-default bg-surface hover:bg-subtle',
      )}
    >
      <View
        aria-hidden
        className={cn(
          'h-5.5 w-5.5 items-center justify-center rounded-full border-2 bg-surface',
          selected ? 'border-ink' : 'border-strong',
        )}
      >
        {selected ? <View className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-bold">{t(`myData.asks.${kind}`)}</Text>
        <Text variant="small" tone="muted">
          {t(`myData.warn.${kind}`)}
        </Text>
      </View>
    </Pressable>
  );
}
