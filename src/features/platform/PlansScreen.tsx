// Plans and features (canvas board W-P-Plans): the plan list on the left
// with Add plan, the picked plan's editor on the right (prices, limits,
// feature switches, Razorpay ids), and delete in the same screen.
import { ChevronRight, Plus, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { cleanText } from '@/lib/text';
import { Dialog } from '@/components/Dialog';
import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Banner, Button, Icon, Switch, Text, TextField, useToast } from '@/components/ui';
import { PlanStateLabel, Tile } from '@/features/billing/parts';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { PLAN_FEATURES, type PlanFeature } from '@/services/billingApi';
import * as api from '@/services/platformApi';
import type { PlanInput, PlatformPlan } from '@/services/platformApi';

import { ConsolePage } from './parts';
import { usePlatformRole } from './RequirePlatformRole';
import { usePlatformMutation, usePlatformPlans } from './queries';

const NEW = '__new__';

interface Draft {
  name: string;
  audience: string;
  monthly: string;
  yearly: string;
  students: string;
  branches: string;
  staff: string;
  storage: string;
  features: PlanFeature[];
  show: boolean;
  rzpMonthly: string;
  rzpYearly: string;
}

const rupees = (paise: number | null) => (paise === null ? '' : String(Math.round(paise / 100)));
const count = (value: number | null) => (value === null ? '' : String(value));

export function draftOf(plan: PlatformPlan | null, newName: string): Draft {
  return {
    name: plan?.name ?? newName,
    audience: plan?.audience ?? '',
    monthly: rupees(plan?.monthly_price_paise ?? null),
    yearly: rupees(plan?.yearly_price_paise ?? null),
    students: count(plan?.student_limit ?? null),
    branches: count(plan?.branch_limit ?? null),
    staff: count(plan?.staff_limit ?? null),
    storage: count(plan?.storage_gb ?? null),
    features: (plan?.features ?? []).filter((f): f is PlanFeature =>
      (PLAN_FEATURES as readonly string[]).includes(f),
    ),
    show: plan?.show_on_website ?? false,
    rzpMonthly: plan?.razorpay_plan_monthly ?? '',
    rzpYearly: plan?.razorpay_plan_yearly ?? '',
  };
}

/** Whole number or empty (null); undefined when the text is not a number. */
export function wholeOrNull(text: string): number | null | undefined {
  const value = text.trim().replace(/,/g, '');
  if (value === '') return null;
  return /^\d+$/.test(value) ? Number(value) : undefined;
}

type NumberKey = 'monthly' | 'yearly' | 'students' | 'branches' | 'staff' | 'storage';
const NUMBER_KEYS: readonly NumberKey[] = [
  'monthly',
  'yearly',
  'students',
  'branches',
  'staff',
  'storage',
];

/**
 * The largest value each field takes. Prices are saved as paise in a
 * 32-bit integer (up to ₹2,14,74,836), so ₹2 crore is the cap; limits stop
 * at 1 crore.
 */
export const NUMBER_MAX: Record<NumberKey, number> = {
  monthly: 2_00_00_000,
  yearly: 2_00_00_000,
  students: 1_00_00_000,
  branches: 1_00_00_000,
  staff: 1_00_00_000,
  storage: 1_00_00_000,
};

/** What is wrong with a number field, if anything. */
export function numberProblem(key: NumberKey, text: string): 'invalid' | 'tooLarge' | null {
  const value = wholeOrNull(text);
  if (value === undefined) return 'invalid';
  return value !== null && value > NUMBER_MAX[key] ? 'tooLarge' : null;
}

export function inputOf(code: string | null, draft: Draft): PlanInput | null {
  if (NUMBER_KEYS.some((key) => numberProblem(key, draft[key]) !== null)) return null;
  const numbers = NUMBER_KEYS.map((key) => wholeOrNull(draft[key]));
  if (numbers.some((n) => n === undefined) || !cleanText(draft.name)) return null;
  const [monthly, yearly, students, branches, staff, storage] = numbers as (number | null)[];
  return {
    code,
    name: cleanText(draft.name),
    audience: draft.audience.trim(),
    monthly_price_paise: monthly === null ? null : monthly * 100,
    yearly_price_paise: yearly === null ? null : yearly * 100,
    student_limit: students,
    branch_limit: branches,
    staff_limit: staff,
    storage_gb: storage,
    features: draft.features,
    show_on_website: draft.show,
    razorpay_plan_monthly: draft.rzpMonthly.trim() || null,
    razorpay_plan_yearly: draft.rzpYearly.trim() || null,
  };
}

export function PlansScreen() {
  const { t } = useTranslation();
  const plans = usePlatformPlans();
  return (
    <ConsolePage title={t('platform.plans.title')} subtitle={t('platform.plans.subtitle')}>
      <QueryView
        pending={plans.isPending}
        error={plans.isError}
        onRetry={() => void plans.refetch()}
      >
        {plans.data ? (
          <PlansBody plans={plans.data.filter((plan) => plan.code !== 'trial')} />
        ) : null}
      </QueryView>
    </ConsolePage>
  );
}

function PlansBody({ plans }: { plans: PlatformPlan[] }) {
  const { t } = useTranslation();
  const desktop = useBreakpoint() !== 'phone';
  const [picked, setPicked] = useState<string>(plans[0]?.code ?? NEW);
  const plan = picked === NEW ? null : (plans.find((p) => p.code === picked) ?? null);

  const list = (
    <View className={desktop ? 'w-plan-list' : undefined}>
      <Tile gap={0} className="overflow-hidden">
        {plans.map((p, index) => {
          const on = p.code === picked;
          return (
            <Pressable
              key={p.code}
              accessibilityRole="button"
              aria-pressed={on}
              onPress={() => setPicked(p.code)}
              className={cn(
                'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle',
                index > 0 && 'border-t border-default',
                on && 'bg-accent-soft hover:bg-accent-soft',
              )}
            >
              <View className="min-w-0 flex-1">
                <Text className="font-semibold">{p.name}</Text>
                <Text variant="small" tone="muted">
                  {t('platform.plans.used', { count: p.centres })}
                </Text>
              </View>
              <Icon icon={ChevronRight} size={20} tone="muted" />
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          aria-pressed={picked === NEW}
          onPress={() => setPicked(NEW)}
          className={cn(
            'min-h-14 flex-row items-center gap-3 border-t border-default px-4 py-3 hover:bg-subtle',
            picked === NEW && 'bg-accent-soft',
          )}
        >
          <Icon icon={Plus} size={20} tone="accent" />
          <Text className="font-semibold">{t('platform.plans.addPlan')}</Text>
        </Pressable>
      </Tile>
    </View>
  );

  return (
    <View className={desktop ? 'flex-row items-start gap-5' : 'gap-5'}>
      {list}
      <View className="min-w-0 flex-1">
        <PlanEditor
          key={picked}
          plan={plan}
          onSaved={setPicked}
          onDeleted={() => setPicked(plans[0]?.code ?? NEW)}
        />
      </View>
    </View>
  );
}

function PlanEditor({
  plan,
  onSaved,
  onDeleted,
}: {
  plan: PlatformPlan | null;
  onSaved: (code: string) => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const owner = usePlatformRole() === 'owner';
  const [draft, setDraftState] = useState(() => draftOf(plan, t('platform.plans.newPlanName')));
  const [saved, setSaved] = useState(false);
  const setDraft = (change: (d: Draft) => Draft) => {
    setSaved(false);
    setDraftState(change);
  };
  const [askDelete, setAskDelete] = useState(false);
  const input = useMemo(() => inputOf(plan?.code ?? null, draft), [plan, draft]);
  const save = usePlatformMutation((value: PlanInput) => api.savePlan(value));
  const remove = usePlatformMutation((code: string) => api.deletePlan(code));
  const saveError = useSaveError(save.error);
  const removeError = useSaveError(remove.error);

  const set =
    <K extends keyof Draft>(key: K) =>
    (value: Draft[K]) =>
      setDraft((d) => ({ ...d, [key]: value }));
  const numberError = (key: NumberKey) => {
    const problem = numberProblem(key, draft[key]);
    if (problem === 'invalid') return t('platform.plans.invalidNumber');
    if (problem === 'tooLarge') {
      return t('platform.plans.tooLarge', { max: NUMBER_MAX[key].toLocaleString('en-IN') });
    }
    return undefined;
  };
  const flip = (feature: PlanFeature) =>
    setDraft((d) => ({
      ...d,
      features: d.features.includes(feature)
        ? d.features.filter((f) => f !== feature)
        : [...d.features, feature],
    }));
  const submit = (value: PlanInput) =>
    save.mutate(value, {
      onSuccess: (code) => {
        setSaved(true);
        toast.show(t('platform.plans.saved'));
        if (!plan) onSaved(code);
      },
    });
  const inUse = (plan?.centres ?? 0) > 0;

  const field = (key: NumberKey, label: string, hint?: string) => (
    <View className="min-w-36 flex-1">
      <TextField
        label={label}
        value={draft[key]}
        onChangeText={set(key)}
        keyboardType="number-pad"
        placeholder={
          key === 'monthly' || key === 'yearly' ? t('platform.plans.pricePlaceholder') : undefined
        }
        hint={hint}
        error={numberError(key)}
        editable={owner}
      />
    </View>
  );

  return (
    <View className="gap-4">
      {owner ? null : <Banner tone="info" message={t('platform.plans.ownerOnly')} />}
      <Tile gap={3.5}>
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <Text accessibilityRole="header" className="font-bold text-card-title">
            {t('platform.plans.planTitle', { name: draft.name || t('platform.plans.newPlanName') })}
          </Text>
          <View className="w-switch-row">
            <Switch
              label={t('platform.plans.showOnWebsite')}
              value={draft.show}
              onValueChange={set('show')}
              disabled={!owner}
            />
          </View>
        </View>
        <View className="flex-row flex-wrap gap-3.5">
          <View className="min-w-48 flex-1">
            <TextField
              label={t('platform.plans.name')}
              value={draft.name}
              onChangeText={set('name')}
              editable={owner}
            />
          </View>
          <View className="min-w-48 flex-1">
            <TextField
              label={t('platform.plans.audience')}
              value={draft.audience}
              onChangeText={set('audience')}
              editable={owner}
            />
          </View>
        </View>
        <View className="flex-row flex-wrap gap-3.5">
          {field('monthly', t('platform.plans.monthlyPrice'))}
          {field('yearly', t('platform.plans.yearlyPrice'))}
        </View>
        <View className="flex-row flex-wrap gap-3.5">
          {field('students', t('platform.plans.students'), t('platform.plans.unlimitedHint'))}
          {field('branches', t('platform.plans.branches'))}
          {field('staff', t('platform.plans.staff'))}
          {field('storage', t('platform.plans.storage'))}
        </View>
        <View className="flex-row flex-wrap gap-3.5">
          <View className="min-w-48 flex-1">
            <TextField
              label={t('platform.plans.razorpayMonthly')}
              value={draft.rzpMonthly}
              onChangeText={set('rzpMonthly')}
              autoCapitalize="none"
              autoCorrect={false}
              editable={owner}
            />
          </View>
          <View className="min-w-48 flex-1">
            <TextField
              label={t('platform.plans.razorpayYearly')}
              value={draft.rzpYearly}
              onChangeText={set('rzpYearly')}
              autoCapitalize="none"
              autoCorrect={false}
              editable={owner}
            />
          </View>
        </View>
        <Text variant="small" tone="muted">
          {t('platform.plans.razorpayHint')}
        </Text>
      </Tile>

      <Tile gap={3}>
        <View>
          <Text accessibilityRole="header" className="font-bold text-card-title">
            {t('platform.plans.features')}
          </Text>
          <Text variant="small" tone="muted">
            {t('platform.plans.featuresHelp')}
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-x-6 gap-y-1">
          {PLAN_FEATURES.map((feature) => (
            <View key={feature} className="min-w-56 flex-1 basis-pair">
              <Switch
                label={t(`platform.plans.featureNames.${feature}`)}
                value={draft.features.includes(feature)}
                onValueChange={() => flip(feature)}
                disabled={!owner}
              />
            </View>
          ))}
        </View>
      </Tile>

      {saveError ? (
        <Text variant="small" tone="error">
          {saveError}
        </Text>
      ) : null}
      {owner ? (
        <View className="flex-row flex-wrap items-center gap-2">
          {plan ? (
            <Button
              variant="danger"
              icon={Trash2}
              label={t('platform.plans.delete')}
              onPress={() => setAskDelete(true)}
            />
          ) : null}
          <View className="flex-1" />
          {saved ? (
            <PlanStateLabel state="active" label={t('platform.plans.saved')} />
          ) : (
            <Button
              label={t('platform.plans.save')}
              disabled={input === null}
              loading={save.isPending}
              onPress={() => input && submit(input)}
            />
          )}
        </View>
      ) : null}

      {plan ? (
        <Dialog
          visible={askDelete}
          alert
          title={
            inUse
              ? t('platform.plans.cantDeleteTitle', { name: plan.name })
              : t('platform.plans.deleteTitle', { name: plan.name })
          }
          body={
            inUse
              ? t('platform.plans.cantDeleteBody', { count: plan.centres })
              : t('platform.plans.deleteBody')
          }
          onClose={() => setAskDelete(false)}
          actions={
            inUse ? (
              <>
                <Button
                  variant="outline"
                  label={t('platform.plans.close')}
                  onPress={() => setAskDelete(false)}
                />
                <Button
                  label={t('platform.plans.hide')}
                  disabled={!draft.show || input === null}
                  onPress={() => {
                    setAskDelete(false);
                    setDraft((d) => ({ ...d, show: false }));
                    if (input) submit({ ...input, show_on_website: false });
                  }}
                />
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  label={t('platform.plans.close')}
                  onPress={() => setAskDelete(false)}
                />
                <Button
                  variant="destructive"
                  label={t('platform.plans.delete')}
                  loading={remove.isPending}
                  onPress={() =>
                    remove.mutate(plan.code, {
                      onSuccess: () => {
                        setAskDelete(false);
                        toast.show(t('platform.plans.deleted'));
                        onDeleted();
                      },
                    })
                  }
                />
              </>
            )
          }
        >
          {removeError ? (
            <Text variant="small" tone="error">
              {removeError}
            </Text>
          ) : null}
        </Dialog>
      ) : null}
    </View>
  );
}
