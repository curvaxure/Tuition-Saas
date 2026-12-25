// One institute (canvas board W-P-Institute): header with actions, tabs
// Overview / Billing / Usage / Activity / Notes, and confirm dialogs.
import { router } from 'expo-router';
import {
  CircleAlert,
  Clock,
  FileText,
  KeyRound,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react-native';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Dialog } from '@/components/Dialog';
import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Avatar, Button, Text, TextField, useToast } from '@/components/ui';
import {
  formatMomentDate,
  PlanStateLabel,
  priceText,
  Row,
  Tile,
  UsageBars,
} from '@/features/billing/parts';
import { getClientConfig } from '@/lib/clientConfig';
import { toAppError } from '@/lib/errors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import * as api from '@/services/platformApi';
import type { CentreDetail } from '@/services/platformApi';

import { stateText } from './InstitutesScreen';
import { ConsolePage, FactCard, FilterChip, Segmented, StatCard, StatRow, Table } from './parts';
import { usePlatformRole } from './RequirePlatformRole';
import { useCentre, usePlatformMutation, usePlatformPlans } from './queries';

const TABS = ['overview', 'billing', 'usage', 'activity', 'notes'] as const;
type Tab = (typeof TABS)[number];
type Ask = 'extend' | 'plan' | 'pause' | 'delete' | null;

const ACTIVITY_ICON = {
  paid: FileText,
  payment_failed: CircleAlert,
  support_session: KeyRound,
  imported: Upload,
  signed_up: UserCheck,
} as const;

/** One activity line in words (canvas: "Paid invoice INV-2026-0012"). */
export function activityText(item: CentreDetail['activity'][number], t: TFunction): string {
  const d = item.detail ?? {};
  const s = (key: string) =>
    typeof d[key] === 'string' || typeof d[key] === 'number' ? String(d[key]) : '';
  return t(`platform.institute.activity.${item.kind}`, {
    invoice: s('invoice'),
    reason: s('reason'),
    to: s('to'),
    days: s('days'),
    minutes: s('minutes'),
    defaultValue: item.kind,
  });
}

export function InstituteScreen({ id }: { id: string }) {
  const centre = useCentre(id);
  return (
    <QueryView
      pending={centre.isPending}
      error={centre.isError}
      onRetry={() => void centre.refetch()}
    >
      {centre.data ? <Institute centre={centre.data} /> : null}
    </QueryView>
  );
}

function Institute({ centre }: { centre: CentreDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const phone = useBreakpoint() === 'phone';
  const role = usePlatformRole();
  const domain = getClientConfig().appDomain;
  const [tab, setTab] = useState<Tab>('overview');
  const [ask, setAsk] = useState<Ask>(null);
  const close = () => setAsk(null);

  const canSupport = role === 'owner' || role === 'support';
  const canTrial = role === 'owner' || role === 'sales';
  const canPlan = role === 'owner' || role === 'billing';
  const canPause = role === 'owner' || role === 'billing';
  const canDelete = role === 'owner';
  const closed = centre.state === 'closed';

  const kind = t(`platform.kinds.${centre.kind === 'solo' ? 'solo' : 'institute'}`);
  const joined = formatMomentDate(centre.created_at);

  const title = (
    <Text
      accessibilityRole="header"
      className="font-bold text-[24px] leading-[30px] tracking-[-0.3px]"
    >
      <Text
        accessibilityRole="link"
        onPress={() => router.push('/platform/institutes')}
        className="font-bold text-[24px] leading-[30px] underline"
      >
        {t('platform.institutes.title')}
      </Text>
      {` / ${centre.name}`}
    </Text>
  );

  const actions = (
    <View className="flex-row flex-wrap gap-2">
      {canTrial && centre.state === 'trial' ? (
        <Button
          size="sm"
          variant="outline"
          label={t('platform.institute.extendTrial')}
          onPress={() => setAsk('extend')}
        />
      ) : null}
      {canPlan && !closed ? (
        <Button
          size="sm"
          variant="outline"
          label={t('platform.institute.changePlan')}
          onPress={() => setAsk('plan')}
        />
      ) : null}
      {canPause && !closed ? (
        <Button
          size="sm"
          variant="outline"
          label={t(
            centre.state === 'paused' ? 'platform.institute.resume' : 'platform.institute.pause',
          )}
          onPress={() => setAsk('pause')}
        />
      ) : null}
      {canDelete && !closed ? (
        <Button
          size="sm"
          variant="danger"
          icon={Trash2}
          label={t('platform.institute.delete')}
          onPress={() => setAsk('delete')}
        />
      ) : null}
      {canDelete && closed && centre.delete_after ? <UndoDelete centre={centre} /> : null}
    </View>
  );

  return (
    <ConsolePage
      title={title}
      subtitle={t('platform.institute.subtitle')}
      actions={
        canSupport && !closed ? (
          <Button
            variant="ink"
            icon={KeyRound}
            label={t('platform.institute.signInAsOwner')}
            onPress={() => router.push(`/platform/support?centre=${centre.id}`)}
          />
        ) : undefined
      }
    >
      <Tile>
        <View className={phone ? 'gap-3' : 'flex-row items-center gap-4'}>
          <Avatar name={centre.name} className="h-14 w-14" />
          <View className="min-w-0 flex-1 gap-0.5">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="font-bold text-[18px] leading-[24px]">{centre.name}</Text>
              <PlanStateLabel state={centre.state} label={stateText(centre.state, t)} />
            </View>
            <Text variant="small" tone="muted" mono>{`${centre.code}.${domain}`}</Text>
            <Text variant="small" tone="muted">
              {centre.city
                ? t('platform.institute.joined', { kind, city: centre.city, date: joined })
                : t('platform.institute.joinedNoCity', { kind, date: joined })}
            </Text>
          </View>
          {actions}
        </View>
        {closed && centre.delete_after ? (
          <Text variant="small" tone="error">
            {t('platform.institute.deletesOn', { date: formatMomentDate(centre.delete_after) })}
          </Text>
        ) : null}
      </Tile>

      <Segmented
        label={t('platform.institute.subtitle')}
        options={TABS.map((value) => ({ value, label: t(`platform.institute.tabs.${value}`) }))}
        value={tab}
        onChange={setTab}
      />

      {tab === 'overview' ? <OverviewTab centre={centre} /> : null}
      {tab === 'billing' ? <BillingTab centre={centre} /> : null}
      {tab === 'usage' ? <UsageTab centre={centre} /> : null}
      {tab === 'activity' ? <ActivityTab centre={centre} /> : null}
      {tab === 'notes' ? <NotesTab centre={centre} /> : null}

      <ExtendDialog
        centre={centre}
        visible={ask === 'extend'}
        onClose={close}
        onDone={(m) => toast.show(m)}
      />
      <PlanDialog
        centre={centre}
        visible={ask === 'plan'}
        onClose={close}
        onDone={(m) => toast.show(m)}
      />
      <PauseDialog
        centre={centre}
        visible={ask === 'pause'}
        onClose={close}
        onDone={(m) => toast.show(m)}
      />
      <DeleteDialog
        centre={centre}
        visible={ask === 'delete'}
        onClose={close}
        onDone={(m) => toast.show(m)}
      />
    </ConsolePage>
  );
}

function OverviewTab({ centre }: { centre: CentreDetail }) {
  const { t } = useTranslation();
  const cycle = centre.cycle ? t(`billing.${centre.cycle}`) : null;
  const planValue = centre.plan_name
    ? cycle
      ? t('platform.institute.planLine', { plan: centre.plan_name, cycle: cycle.toLowerCase() })
      : centre.plan_name
    : centre.plan;
  const planNote =
    centre.state === 'trial' && centre.trial_ends_at
      ? t('platform.institute.trialLine', { date: formatMomentDate(centre.trial_ends_at) })
      : centre.current_period_end
        ? t('platform.institute.renewsLine', {
            date: formatMomentDate(centre.current_period_end),
            method: centre.payment_method ?? t('platform.notSet'),
          })
        : undefined;
  const ownerNote = [centre.owner.phone, t('platform.institute.ownerSince')]
    .filter(Boolean)
    .join(' · ');
  return (
    <>
      <View className="flex-row flex-wrap gap-3.5">
        <FactCard caption={t('platform.institute.plan')} value={planValue} note={planNote} />
        <FactCard
          caption={t('platform.institute.owner')}
          value={centre.owner.name ?? t('platform.notSet')}
          note={ownerNote}
        />
        <FactCard caption={t('platform.institute.brand')} note={t('platform.institute.noDomain')}>
          <View className="flex-row items-center gap-2">
            <View
              aria-hidden
              className="h-6 w-6 rounded-full border border-default"
              style={centre.brand_primary ? { backgroundColor: centre.brand_primary } : undefined}
            />
            <Text>
              {t(
                centre.brand_primary
                  ? 'platform.institute.brandColour'
                  : 'platform.institute.brandDefault',
              )}
            </Text>
          </View>
        </FactCard>
      </View>
      <Tile gap={3}>
        <Text accessibilityRole="header" className="font-bold text-[18px] leading-[24px]">
          {t('platform.institute.usage')}
        </Text>
        <UsageBars usage={centre.usage} limits={centre.limits} columns={2} />
      </Tile>
    </>
  );
}

function BillingTab({ centre }: { centre: CentreDetail }) {
  const { t } = useTranslation();
  if (centre.invoices.length === 0) {
    return (
      <Tile>
        <Text variant="small" tone="muted" className="text-center">
          {t('platform.institute.noInvoices')}
        </Text>
      </Tile>
    );
  }
  return (
    <Tile gap={0} className="overflow-hidden">
      <Table
        columns={[
          { label: t('billing.colInvoice'), width: 170 },
          { label: t('billing.colDate') },
          { label: t('billing.colAmount') },
          { label: t('billing.colStatus'), width: 130 },
        ]}
        rows={centre.invoices.map((invoice) => [
          <Text key="n" mono>
            {invoice.number}
          </Text>,
          formatMomentDate(invoice.issued_on),
          <Text key="a" numeric>
            {priceText(invoice.total_paise, t('billing.yourPrice'))}
          </Text>,
          <PlanStateLabel
            key="s"
            state={invoice.status === 'paid' ? 'active' : 'past_due'}
            label={t(`billing.invoiceStatus.${invoice.status as 'paid'}`)}
          />,
        ])}
      />
    </Tile>
  );
}

function UsageTab({ centre }: { centre: CentreDetail }) {
  const { t } = useTranslation();
  const a = centre.activity_stats;
  return (
    <StatRow>
      <StatCard
        caption={t('platform.institute.staffActive')}
        value={t('platform.institute.staffActiveValue', {
          active: a.staff_active_7d,
          total: centre.usage.staff,
        })}
      />
      <StatCard
        caption={t('platform.institute.studentsOpened')}
        value={a.students_active_7d.toLocaleString('en-IN')}
        note={t('platform.institute.last7')}
      />
      <StatCard
        caption={t('platform.institute.attendanceMarked')}
        value={a.attendance_marked_pct === null ? '–' : `${a.attendance_marked_pct}%`}
        note={t('platform.institute.ofLectures')}
      />
      <StatCard
        caption={t('platform.institute.receipts')}
        value={a.receipts_this_year.toLocaleString('en-IN')}
        note={t('platform.institute.thisYear')}
      />
    </StatRow>
  );
}

function ActivityTab({ centre }: { centre: CentreDetail }) {
  const { t } = useTranslation();
  if (centre.activity.length === 0) {
    return (
      <Tile>
        <Text variant="small" tone="muted" className="text-center">
          {t('platform.institute.noActivity')}
        </Text>
      </Tile>
    );
  }
  return (
    <Tile gap={0} className="overflow-hidden">
      {centre.activity.map((item, index) => {
        const date = formatMomentDate(item.at);
        return (
          <Row
            key={`${item.kind}-${item.at}`}
            first={index === 0}
            icon={ACTIVITY_ICON[item.kind as keyof typeof ACTIVITY_ICON] ?? Clock}
            title={activityText(item, t)}
            subtitle={item.by ? t('platform.institute.by', { date, name: item.by }) : date}
          />
        );
      })}
    </Tile>
  );
}

function NotesTab({ centre }: { centre: CentreDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [body, setBody] = useState(centre.note ?? '');
  const save = usePlatformMutation((text: string) => api.saveNote(centre.id, text));
  const error = useSaveError(save.error);
  return (
    <Tile gap={3}>
      <TextField
        label={t('platform.institute.note')}
        placeholder={t('platform.institute.notePlaceholder')}
        value={body}
        onChangeText={setBody}
        multiline
        numberOfLines={4}
        error={error ?? undefined}
        className="min-h-[96px]"
      />
      <View className="flex-row">
        <Button
          size="sm"
          label={t('platform.institute.saveNote')}
          loading={save.isPending}
          onPress={() =>
            save.mutate(body.trim(), {
              onSuccess: () => toast.show(t('platform.institute.noteSaved')),
            })
          }
        />
      </View>
    </Tile>
  );
}

interface DialogArgs {
  centre: CentreDetail;
  visible: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}

function ErrorLine({ error }: { error: unknown }) {
  const message = useSaveError(error);
  return message ? (
    <Text variant="small" tone="error">
      {message}
    </Text>
  ) : null;
}

function ExtendDialog({ centre, visible, onClose, onDone }: DialogArgs) {
  const { t } = useTranslation();
  const extend = usePlatformMutation(() => api.extendTrial(centre.id, 7));
  const [now] = useState(() => Date.now());
  const end = new Date(centre.trial_ends_at ?? now);
  end.setDate(end.getDate() + 7);
  return (
    <Dialog
      visible={visible}
      title={t('platform.institute.extendTitle')}
      body={t('platform.institute.extendBody', { date: formatMomentDate(end.toISOString()) })}
      onClose={onClose}
      actions={
        <>
          <Button variant="outline" label={t('platform.institute.cancel')} onPress={onClose} />
          <Button
            label={t('platform.institute.extendButton')}
            loading={extend.isPending}
            onPress={() =>
              extend.mutate(undefined, {
                onSuccess: () => {
                  onClose();
                  onDone(t('platform.institute.extended'));
                },
              })
            }
          />
        </>
      }
    >
      <ErrorLine error={extend.error} />
    </Dialog>
  );
}

function PlanDialog({ centre, visible, onClose, onDone }: DialogArgs) {
  const { t } = useTranslation();
  const plans = usePlatformPlans();
  const choices = (plans.data ?? []).filter((plan) => plan.code !== 'trial');
  const [picked, setPicked] = useState<string | null>(null);
  const current = picked ?? (centre.plan === 'trial' ? null : centre.plan);
  const pickedPlan = choices.find((plan) => plan.code === current);
  const change = usePlatformMutation((code: string) =>
    api.changeCentrePlan(centre.id, code, centre.cycle ?? 'monthly'),
  );
  return (
    <Dialog
      visible={visible}
      title={t('platform.institute.planTitle', { name: centre.name })}
      body={t('platform.institute.planBody')}
      onClose={onClose}
      actions={
        <>
          <Button variant="outline" label={t('platform.institute.cancel')} onPress={onClose} />
          <Button
            label={t('platform.institute.planButton', { plan: pickedPlan?.name ?? '' })}
            disabled={!pickedPlan || pickedPlan.code === centre.plan}
            loading={change.isPending}
            onPress={() =>
              pickedPlan &&
              change.mutate(pickedPlan.code, {
                onSuccess: () => {
                  onClose();
                  onDone(t('platform.institute.planChanged', { plan: pickedPlan.name }));
                },
              })
            }
          />
        </>
      }
    >
      <View className="flex-row flex-wrap gap-2">
        {choices.map((plan) => (
          <FilterChip
            key={plan.code}
            label={plan.name}
            on={plan.code === current}
            onPress={() => setPicked(plan.code)}
          />
        ))}
      </View>
      <ErrorLine error={change.error} />
    </Dialog>
  );
}

function PauseDialog({ centre, visible, onClose, onDone }: DialogArgs) {
  const { t } = useTranslation();
  const paused = centre.state === 'paused';
  const set = usePlatformMutation(() => api.setPaused(centre.id, !paused));
  return (
    <Dialog
      visible={visible}
      title={t('platform.institute.pauseTitle', { name: centre.name })}
      body={t('platform.institute.pauseBody')}
      onClose={onClose}
      actions={
        <>
          <Button variant="outline" label={t('platform.institute.cancel')} onPress={onClose} />
          <Button
            label={t(paused ? 'platform.institute.resume' : 'platform.institute.pause')}
            loading={set.isPending}
            onPress={() =>
              set.mutate(undefined, {
                onSuccess: () => {
                  onClose();
                  onDone(t(paused ? 'platform.institute.resumed' : 'platform.institute.paused'));
                },
              })
            }
          />
        </>
      }
    >
      <ErrorLine error={set.error} />
    </Dialog>
  );
}

function DeleteDialog({ centre, visible, onClose, onDone }: DialogArgs) {
  const { t } = useTranslation();
  const [typed, setTyped] = useState('');
  const remove = usePlatformMutation((confirm: string) => api.scheduleDelete(centre.id, confirm));
  return (
    <Dialog
      visible={visible}
      alert
      title={t('platform.institute.deleteTitle', { name: centre.name })}
      body={t('platform.institute.deleteBody', {
        students: centre.usage.students.toLocaleString('en-IN'),
        staff: centre.usage.staff.toLocaleString('en-IN'),
      })}
      onClose={onClose}
      actions={
        <>
          <Button variant="outline" label={t('platform.institute.cancel')} onPress={onClose} />
          <Button
            variant="destructive"
            label={t('platform.institute.deleteButton')}
            disabled={typed.trim() !== centre.code}
            loading={remove.isPending}
            onPress={() =>
              remove.mutate(typed.trim(), {
                onSuccess: () => {
                  setTyped('');
                  onClose();
                  onDone(t('platform.institute.deleted'));
                },
              })
            }
          />
        </>
      }
    >
      <TextField
        label={t('platform.institute.deleteConfirm', { code: centre.code })}
        placeholder={centre.code}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <ErrorLine error={remove.error} />
    </Dialog>
  );
}

function UndoDelete({ centre }: { centre: CentreDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const undo = usePlatformMutation(() => api.cancelDelete(centre.id));
  return (
    <Button
      size="sm"
      variant="outline"
      label={t('platform.institute.undoDelete')}
      loading={undo.isPending}
      onPress={() =>
        undo.mutate(undefined, {
          onSuccess: () => toast.show(t('platform.institute.deleteUndone')),
          onError: (error) => toast.show(t(toAppError(error).messageKey), 'error'),
        })
      }
    />
  );
}
