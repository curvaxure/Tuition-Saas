import { Download, ShieldOff, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PageBody, QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Button,
  Card,
  Heading,
  ListItem,
  StatusLabel,
  Text,
  TextField,
  useToast,
} from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { formatDate } from '@/lib/dates';
import type { DataRequestKind } from '@/services/dataRequestsApi';

import { useAskDataRequest, useDataRequests, useStudentConsents } from './queries';

const ASKS: { kind: DataRequestKind; icon: typeof Download }[] = [
  { kind: 'export', icon: Download },
  { kind: 'delete', icon: Trash2 },
  { kind: 'withdraw_consent', icon: ShieldOff },
];
const STATUS = { open: 'pending', done: 'approved', rejected: 'rejected' } as const;

/**
 * Student "My data" (the parent acts): the consent on record, requests to
 * the office (copy of the data, delete the account, withdraw consent) and
 * their answers. The office does the work; self-service is Phase 3.
 */
export function MyDataScreen() {
  const { t } = useTranslation();
  const { state } = useSession();
  const me = state.status === 'signedIn' ? state.user.profile.id : null;
  const consents = useStudentConsents(me);
  const requests = useDataRequests();
  const [asking, setAsking] = useState<DataRequestKind | null>(null);
  const live = (consents.data ?? []).find((c) => !c.withdrawnAt) ?? consents.data?.[0];

  return (
    <PageBody>
      <Card className="w-full max-w-reading gap-2">
        <Heading variant="heading">{t('myData.consent')}</Heading>
        <QueryView
          pending={consents.isPending}
          error={consents.isError}
          onRetry={() => void consents.refetch()}
        >
          {live ? (
            <Text tone="secondary">
              {t('myData.given', {
                name: live.givenBy,
                relation: t(`dataRequests.relations.${live.relation}`),
                date: formatDate(live.givenAt.slice(0, 10)),
                version: live.policyVersion,
              })}
              {live.withdrawnAt
                ? ` ${t('myData.withdrawn', { date: formatDate(live.withdrawnAt.slice(0, 10)) })}`
                : ''}
            </Text>
          ) : (
            <Text tone="secondary">{t('myData.none')}</Text>
          )}
        </QueryView>
      </Card>

      {asking ? (
        <AskForm kind={asking} defaultName={live?.givenBy ?? ''} onDone={() => setAsking(null)} />
      ) : (
        <Card padded={false} className="w-full max-w-reading">
          <Text variant="caption" tone="muted" className="px-4 pt-3">
            {t('myData.onlyParent')}
          </Text>
          {ASKS.map(({ kind, icon }, index) => (
            <ListItem
              key={kind}
              title={t(`myData.asks.${kind}`)}
              icon={icon}
              onPress={() => setAsking(kind)}
              className={index > 0 ? 'border-t border-default' : undefined}
            />
          ))}
        </Card>
      )}

      <View className="w-full max-w-reading gap-2">
        <Heading variant="heading">{t('myData.requests')}</Heading>
        <QueryView
          pending={requests.isPending}
          error={requests.isError}
          onRetry={() => void requests.refetch()}
        >
          {(requests.data ?? []).length === 0 ? (
            <Text tone="secondary">{t('myData.noRequests')}</Text>
          ) : (
            <Card padded={false}>
              {(requests.data ?? []).map((row, index) => (
                <View
                  key={row.id}
                  className={`gap-1 px-4 py-3 ${index > 0 ? 'border-t border-default' : ''}`}
                >
                  <View className="flex-row flex-wrap items-center justify-between gap-2">
                    <Text variant="bodyStrong">{t(`dataRequests.kinds.${row.kind}`)}</Text>
                    <StatusLabel
                      status={STATUS[row.status]}
                      label={t(`dataRequests.status.${row.status}`)}
                    />
                  </View>
                  <Text variant="small" tone="secondary">
                    {t('dataRequests.askedBy', {
                      name: row.requestedBy,
                      date: formatDate(row.receivedOn),
                    })}
                  </Text>
                  {row.note ? <Text variant="small">{row.note}</Text> : null}
                </View>
              ))}
            </Card>
          )}
        </QueryView>
      </View>
    </PageBody>
  );
}

function AskForm({
  kind,
  defaultName,
  onDone,
}: {
  kind: DataRequestKind;
  defaultName: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const ask = useAskDataRequest();
  const error = useSaveError(ask.error);
  const [name, setName] = useState(defaultName);
  const [note, setNote] = useState('');

  return (
    <Card className="w-full max-w-reading gap-4">
      <Heading variant="heading">{t(`myData.asks.${kind}`)}</Heading>
      <Text tone={kind === 'export' ? 'secondary' : 'warning'}>{t(`myData.warn.${kind}`)}</Text>
      <TextField
        label={t('myData.requestedBy')}
        value={name}
        onChangeText={setName}
        maxLength={100}
      />
      <TextField
        label={t('myData.note')}
        value={note}
        onChangeText={setNote}
        maxLength={500}
        multiline
      />
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('myData.send')}
          variant={kind === 'export' ? 'primary' : 'danger'}
          disabled={name.trim().length < 2}
          loading={ask.isPending}
          onPress={() =>
            ask.mutate(
              { kind, requestedBy: name, note },
              {
                onSuccess: () => {
                  toast.show(t('myData.sent'), 'success');
                  onDone();
                },
              },
            )
          }
        />
        <Button label={t('setup.cancel')} variant="ghost" onPress={onDone} />
      </View>
    </Card>
  );
}
