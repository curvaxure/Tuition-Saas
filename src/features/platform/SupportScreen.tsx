// Sign in as an institute (canvas board W-P-Support): ask with a reason
// and a length, then a support-mode banner and the centre's own numbers.
// v1 is a read-only summary; the owner's grant is required and every
// visit is logged in their audit log (spec M2, "Support sign-in").
import { router } from 'expo-router';
import { Check, KeyRound, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, Icon, Select, Text, TextField, useToast } from '@/components/ui';
import { IconTile, Tile } from '@/features/billing/parts';
import { formatMoment } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import * as api from '@/services/platformApi';
import type { CentreDetail, SupportView } from '@/services/platformApi';

import { ConsolePage, FilterChip, StatCard, StatRow } from './parts';
import { useCentre, useCentres, usePlatformMutation, useSupportView } from './queries';

const LENGTHS = [15, 30, 60] as const;
type Length = (typeof LENGTHS)[number];

function clock(value: string): string {
  return new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
}

export function SupportScreen({ centreId }: { centreId: string | null }) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState<string | null>(centreId);
  const [session, setSession] = useState<string | null>(null);
  return (
    <ConsolePage title={t('platform.support.title')} subtitle={t('platform.support.subtitle')}>
      {session ? (
        <Inside sessionId={session} onEnded={() => setSession(null)} />
      ) : (
        <>
          {centreId ? null : <CentrePicker value={picked} onChange={setPicked} />}
          {picked ? <Ask key={picked} centreId={picked} onStarted={setSession} /> : null}
        </>
      )}
    </ConsolePage>
  );
}

function CentrePicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (id: string) => void;
}) {
  const { t } = useTranslation();
  const centres = useCentres();
  const options = (centres.data ?? [])
    .filter((row) => row.state !== 'closed')
    .map((row) => ({ value: row.id, label: row.name }));
  return (
    <Tile gap={2}>
      <Select
        variant="field"
        label={t('platform.support.pickCentre')}
        options={options}
        value={value ?? ''}
        onChange={onChange}
        placeholder={t('platform.institutes.searchPlaceholder')}
      />
      <Text variant="small" tone="muted">
        {t('platform.support.pickCentreHint')}
      </Text>
    </Tile>
  );
}

function Ask({ centreId, onStarted }: { centreId: string; onStarted: (session: string) => void }) {
  const centre = useCentre(centreId);
  return (
    <QueryView
      pending={centre.isPending}
      error={centre.isError}
      onRetry={() => void centre.refetch()}
    >
      {centre.data ? <AskForm centre={centre.data} onStarted={onStarted} /> : null}
    </QueryView>
  );
}

function AskForm({
  centre,
  onStarted,
}: {
  centre: CentreDetail;
  onStarted: (session: string) => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const [minutes, setMinutes] = useState<Length>(30);
  const start = usePlatformMutation(() => api.startSupport(centre.id, reason.trim(), minutes));
  const error = useSaveError(start.error);

  if (!centre.grant) {
    return (
      <Tile tone="subtle">
        <Text variant="small" tone="secondary">
          {t('platform.support.noGrantFor', { name: centre.name })}
        </Text>
      </Tile>
    );
  }

  const ticks = [
    t('platform.support.tick1'),
    t('platform.support.tick2'),
    t('platform.support.tick3'),
  ];
  const go = () => {
    setTried(true);
    if (!reason.trim()) return;
    start.mutate(undefined, { onSuccess: (s) => onStarted(s.id) });
  };

  return (
    <Tile gap={3.5}>
      <View className="flex-row items-center gap-3">
        <IconTile icon={KeyRound} tone="yellow" />
        <View className="min-w-0 flex-1">
          <Text accessibilityRole="header" className="font-bold text-card-title">
            {t('platform.support.heading', { name: centre.name })}
          </Text>
          <Text variant="small" tone="muted">
            {t('platform.support.headingHelp', { time: formatMoment(centre.grant.ends_at) })}
          </Text>
        </View>
      </View>
      <TextField
        label={t('platform.support.why')}
        placeholder={t('platform.support.whyPlaceholder')}
        value={reason}
        onChangeText={setReason}
        error={tried && !reason.trim() ? t('platform.support.whyHelp') : undefined}
      />
      <View className="gap-2">
        <Text variant="bodyStrong">{t('platform.support.howLong')}</Text>
        <View className="flex-row flex-wrap gap-2">
          {LENGTHS.map((value) => (
            <FilterChip
              key={value}
              label={
                value === 60
                  ? t('platform.support.hour')
                  : t('platform.support.minutes', { count: value })
              }
              on={minutes === value}
              onPress={() => setMinutes(value)}
            />
          ))}
        </View>
      </View>
      <Tile tone="soft" gap={2}>
        {ticks.map((line) => (
          <View key={line} className="flex-row items-start gap-2">
            <Icon icon={Check} size={20} tone="success" />
            <Text className="flex-1">{line}</Text>
          </View>
        ))}
      </Tile>
      {error ? (
        <Text variant="small" tone="error">
          {error}
        </Text>
      ) : null}
      <View className="flex-row items-center gap-2">
        <Button
          variant="ghost"
          label={t('platform.support.cancel')}
          onPress={() => router.back()}
        />
        <View className="flex-1" />
        <Button
          variant="ink"
          icon={KeyRound}
          label={t('platform.support.start')}
          loading={start.isPending}
          onPress={go}
        />
      </View>
    </Tile>
  );
}

function Inside({ sessionId, onEnded }: { sessionId: string; onEnded: () => void }) {
  const view = useSupportView(sessionId);
  return (
    <QueryView pending={view.isPending} error={view.isError} onRetry={() => void view.refetch()}>
      {view.data ? <InsideView data={view.data} onEnded={onEnded} /> : null}
    </QueryView>
  );
}

function InsideView({ data, onEnded }: { data: SupportView; onEnded: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const end = usePlatformMutation(() => api.endSupport(data.session.id));
  return (
    <>
      <Tile tone="yellow">
        <View role="status" className="flex-row flex-wrap items-center gap-3">
          <Icon icon={ShieldCheck} size={24} tone="onAccent" />
          <View className="min-w-0 flex-1">
            <Text tone="onAccent" className="font-bold">
              {t('platform.support.inside', { name: data.centre.name })}
            </Text>
            <Text variant="small" tone="onAccent" className="opacity-80">
              {t('platform.support.insideLine', {
                reason: data.session.reason,
                time: clock(data.session.ends_at),
              })}
            </Text>
          </View>
          <Button
            variant="ink"
            label={t('platform.support.end')}
            loading={end.isPending}
            onPress={() =>
              end.mutate(undefined, {
                onSuccess: () => {
                  toast.show(t('platform.support.ended'));
                  onEnded();
                },
              })
            }
          />
        </View>
      </Tile>
      <Tile gap={3.5}>
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <Text accessibilityRole="header" className="font-bold text-card-title">
            {t('platform.support.dashboard', { name: data.centre.name })}
          </Text>
          {data.centre.owner ? (
            <Text variant="small" tone="muted">
              {t('platform.support.asOwner', { name: data.centre.owner })}
            </Text>
          ) : null}
        </View>
        <StatRow>
          <StatCard
            caption={t('platform.support.students')}
            value={data.students.toLocaleString('en-IN')}
          />
          <StatCard
            caption={t('platform.support.present')}
            value={data.present_today_pct === null ? '–' : `${data.present_today_pct}%`}
          />
          <StatCard caption={t('platform.support.lectures')} value={String(data.lectures_today)} />
          <StatCard
            caption={t('platform.support.fees')}
            value={formatRupees(data.fees_this_month_paise)}
          />
        </StatRow>
        <StatRow>
          <StatCard caption={t('platform.support.branches')} value={String(data.branches)} />
          <StatCard caption={t('platform.support.staff')} value={String(data.staff)} />
        </StatRow>
        <Text variant="small" tone="muted">
          {t('platform.support.insideNote')}
        </Text>
      </Tile>
    </>
  );
}
