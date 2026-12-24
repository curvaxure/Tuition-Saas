// Coupons (canvas board W-P-Coupons): the table with a live switch, Edit
// and Delete on each row; the add / edit form sits beside the table on
// the same screen.
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react-native';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Dialog } from '@/components/Dialog';
import { QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import { Button, DateField, IconButton, Switch, Text, TextField, useToast } from '@/components/ui';
import { formatMomentDate, IconTile, Row, Tile } from '@/features/billing/parts';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import * as api from '@/services/platformApi';
import type { Coupon, CouponInput, PlatformPlan } from '@/services/platformApi';

import { ConsolePage, FilterChip, MainAndSide, Table } from './parts';
import { useCoupons, usePlatformMutation, usePlatformPlans } from './queries';

const KINDS = ['percent', 'amount', 'free_months'] as const;

export function discountText(coupon: Pick<Coupon, 'kind' | 'value'>, t: TFunction): string {
  if (coupon.kind === 'percent') return t('platform.coupons.percent', { value: coupon.value });
  if (coupon.kind === 'amount')
    return t('platform.coupons.amount', { value: formatRupees(coupon.value * 100) });
  return t('platform.coupons.months', { value: coupon.value, count: coupon.value });
}

interface Draft {
  code: string;
  kind: Coupon['kind'];
  value: string;
  maxUses: string;
  plans: string[];
  validUntil: string;
  offer: string;
}

const EMPTY: Draft = {
  code: '',
  kind: 'percent',
  value: '',
  maxUses: '',
  plans: [],
  validUntil: '',
  offer: '',
};

function draftOf(coupon: Coupon): Draft {
  return {
    code: coupon.code,
    kind: coupon.kind,
    value: String(coupon.value),
    maxUses: coupon.max_uses === null ? '' : String(coupon.max_uses),
    plans: coupon.plans,
    validUntil: coupon.valid_until ?? '',
    offer: coupon.razorpay_offer_id ?? '',
  };
}

const CODE = /^[A-Z0-9_-]{3,24}$/;
const VALUE_RANGE: Record<Coupon['kind'], [number, number]> = {
  percent: [1, 100],
  amount: [1, 10_00_000],
  free_months: [1, 24],
};

/** The save input, or which field is wrong. */
export function couponInput(id: string | null, draft: Draft): CouponInput | 'code' | 'value' {
  const code = draft.code.trim().toUpperCase();
  if (!CODE.test(code)) return 'code';
  const value = Number(draft.value);
  const [min, max] = VALUE_RANGE[draft.kind];
  if (!/^\d+$/.test(draft.value.trim()) || value < min || value > max) return 'value';
  const maxUses = draft.maxUses.trim() === '' ? null : Number(draft.maxUses);
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) return 'value';
  return {
    id,
    code,
    kind: draft.kind,
    value,
    plans: draft.plans,
    valid_until: draft.validUntil || null,
    max_uses: maxUses,
    razorpay_offer_id: draft.offer.trim() || null,
  };
}

export function CouponsScreen() {
  const { t } = useTranslation();
  const coupons = useCoupons();
  const plans = usePlatformPlans();
  const [form, setForm] = useState<Coupon | 'new' | null>(null);
  return (
    <ConsolePage
      title={t('platform.coupons.title')}
      subtitle={t('platform.coupons.subtitle')}
      actions={
        <Button icon={Plus} label={t('platform.coupons.new')} onPress={() => setForm('new')} />
      }
    >
      <QueryView
        pending={coupons.isPending}
        error={coupons.isError}
        onRetry={() => void coupons.refetch()}
      >
        {coupons.data ? (
          <MainAndSide
            main={<CouponTable coupons={coupons.data} plans={plans.data ?? []} onEdit={setForm} />}
            side={
              form === null ? (
                <Tile gap={2.5}>
                  <IconTile icon={Tag} tone="yellow" />
                  <Text className="font-bold">{t('platform.coupons.make')}</Text>
                  <Text variant="small" tone="muted">
                    {t('platform.coupons.makeHelp')}
                  </Text>
                  <View className="flex-row">
                    <Button
                      icon={Plus}
                      label={t('platform.coupons.new')}
                      onPress={() => setForm('new')}
                    />
                  </View>
                </Tile>
              ) : (
                <CouponForm
                  key={form === 'new' ? 'new' : form.id}
                  coupon={form === 'new' ? null : form}
                  plans={(plans.data ?? []).filter((plan) => plan.code !== 'trial')}
                  onDone={() => setForm(null)}
                />
              )
            }
          />
        ) : null}
      </QueryView>
    </ConsolePage>
  );
}

function CouponTable({
  coupons,
  plans,
  onEdit,
}: {
  coupons: Coupon[];
  plans: PlatformPlan[];
  onEdit: (coupon: Coupon) => void;
}) {
  const { t } = useTranslation();
  const phone = useBreakpoint() === 'phone';
  const [asking, setAsking] = useState<Coupon | null>(null);
  const planNames = (codes: string[]) =>
    codes.length === 0
      ? t('platform.coupons.allPlans')
      : codes.map((code) => plans.find((plan) => plan.code === code)?.name ?? code).join(', ');
  const uses = (c: Coupon) =>
    c.max_uses === null
      ? t('platform.coupons.usesNoMax', { used: c.uses })
      : t('platform.coupons.uses', { used: c.uses, max: c.max_uses });
  const until = (c: Coupon) =>
    c.valid_until ? formatMomentDate(c.valid_until) : t('platform.coupons.noEnd');

  if (coupons.length === 0) {
    return (
      <Tile>
        <Text variant="small" tone="muted" className="text-center">
          {t('platform.coupons.makeHelp')}
        </Text>
      </Tile>
    );
  }

  const actions = (c: Coupon) => (
    <View className="flex-row items-center">
      <LiveSwitch coupon={c} />
      <IconButton
        icon={Pencil}
        tone="secondary"
        accessibilityLabel={t('platform.coupons.edit', { code: c.code })}
        onPress={() => onEdit(c)}
      />
      <IconButton
        icon={Trash2}
        tone="error"
        accessibilityLabel={t('platform.coupons.deleteOne', { code: c.code })}
        onPress={() => setAsking(c)}
      />
    </View>
  );

  return (
    <>
      <Tile gap={0} className="overflow-hidden">
        {phone ? (
          coupons.map((c, index) => (
            <Row
              key={c.id}
              first={index === 0}
              mono
              title={c.code}
              subtitle={`${discountText(c, t)} · ${planNames(c.plans)} · ${until(c)} · ${uses(c)}`}
              right={actions(c)}
            />
          ))
        ) : (
          <Table
            columns={[
              { label: t('platform.coupons.colCode'), width: 140 },
              { label: t('platform.coupons.colDiscount') },
              { label: t('platform.coupons.colPlans') },
              { label: t('platform.coupons.colValid'), width: 130 },
              { label: t('platform.coupons.colUsed'), width: 90 },
              { label: t('platform.coupons.colLive'), width: 90 },
              { label: t('platform.coupons.colActions'), width: 100, align: 'right' },
            ]}
            rows={coupons.map((c) => [
              <Text key="c" mono className="font-semibold">
                {c.code}
              </Text>,
              discountText(c, t),
              planNames(c.plans),
              until(c),
              <Text key="u" numeric>
                {uses(c)}
              </Text>,
              <LiveSwitch key="l" coupon={c} />,
              <View key="a" className="flex-row">
                <IconButton
                  icon={Pencil}
                  tone="secondary"
                  accessibilityLabel={t('platform.coupons.edit', { code: c.code })}
                  onPress={() => onEdit(c)}
                />
                <IconButton
                  icon={Trash2}
                  tone="error"
                  accessibilityLabel={t('platform.coupons.deleteOne', { code: c.code })}
                  onPress={() => setAsking(c)}
                />
              </View>,
            ])}
          />
        )}
      </Tile>
      {asking ? <DeleteCoupon coupon={asking} onClose={() => setAsking(null)} /> : null}
    </>
  );
}

function LiveSwitch({ coupon }: { coupon: Coupon }) {
  const { t } = useTranslation();
  const set = usePlatformMutation((live: boolean) => api.setCouponLive(coupon.id, live));
  return (
    <Switch
      labelHidden
      label={t(coupon.is_live ? 'platform.coupons.live' : 'platform.coupons.off', {
        code: coupon.code,
      })}
      value={coupon.is_live}
      disabled={set.isPending}
      onValueChange={(live) => set.mutate(live)}
    />
  );
}

function DeleteCoupon({ coupon, onClose }: { coupon: Coupon; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const remove = usePlatformMutation(() => api.deleteCoupon(coupon.id));
  const error = useSaveError(remove.error);
  return (
    <Dialog
      visible
      alert
      title={t('platform.coupons.deleteTitle', { code: coupon.code })}
      body={t('platform.coupons.deleteBody', { uses: coupon.uses })}
      onClose={onClose}
      actions={
        <>
          <Button variant="outline" label={t('platform.coupons.keep')} onPress={onClose} />
          <Button
            variant="destructive"
            label={t('platform.coupons.delete')}
            loading={remove.isPending}
            onPress={() =>
              remove.mutate(undefined, {
                onSuccess: () => {
                  onClose();
                  toast.show(t('platform.coupons.deleted', { code: coupon.code }));
                },
              })
            }
          />
        </>
      }
    >
      {error ? (
        <Text variant="small" tone="error">
          {error}
        </Text>
      ) : null}
    </Dialog>
  );
}

function CouponForm({
  coupon,
  plans,
  onDone,
}: {
  coupon: Coupon | null;
  plans: PlatformPlan[];
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [draft, setDraft] = useState<Draft>(() => (coupon ? draftOf(coupon) : EMPTY));
  const [tried, setTried] = useState(false);
  const save = usePlatformMutation((input: CouponInput) => api.saveCoupon(input));
  const saveError = useSaveError(save.error);
  const result = couponInput(coupon?.id ?? null, draft);
  const set =
    <K extends keyof Draft>(key: K) =>
    (value: Draft[K]) =>
      setDraft((d) => ({ ...d, [key]: value }));
  const valueHint = {
    percent: t('platform.coupons.valueHintPercent'),
    amount: t('platform.coupons.valueHintAmount'),
    free_months: t('platform.coupons.valueHintMonths'),
  }[draft.kind];
  const togglePlan = (code: string) =>
    setDraft((d) => ({
      ...d,
      plans: d.plans.includes(code) ? d.plans.filter((c) => c !== code) : [...d.plans, code],
    }));

  const submit = () => {
    setTried(true);
    if (typeof result === 'string') return;
    save.mutate(result, {
      onSuccess: () => {
        toast.show(t(coupon ? 'platform.coupons.saved' : 'platform.coupons.created'));
        onDone();
      },
    });
  };

  return (
    <Tile gap={3.5}>
      <Text accessibilityRole="header" className="font-bold text-[18px] leading-[24px]">
        {coupon
          ? t('platform.coupons.editTitle', { code: coupon.code })
          : t('platform.coupons.new')}
      </Text>
      <TextField
        label={t('platform.coupons.code')}
        placeholder={t('platform.coupons.codePlaceholder')}
        value={draft.code}
        onChangeText={(text) => set('code')(text.toUpperCase())}
        autoCapitalize="characters"
        autoCorrect={false}
        error={tried && result === 'code' ? t('platform.coupons.codeInvalid') : undefined}
      />
      <View className="gap-2">
        <Text variant="bodyStrong">{t('platform.coupons.discount')}</Text>
        <View className="flex-row flex-wrap gap-2">
          {KINDS.map((kind) => (
            <FilterChip
              key={kind}
              label={t(`platform.coupons.kinds.${kind}`)}
              on={draft.kind === kind}
              onPress={() => set('kind')(kind)}
            />
          ))}
        </View>
      </View>
      <View className="flex-row flex-wrap gap-3">
        <View className="min-w-32 flex-1">
          <TextField
            label={t('platform.coupons.value')}
            value={draft.value}
            onChangeText={set('value')}
            keyboardType="number-pad"
            hint={valueHint}
            error={tried && result === 'value' ? t('platform.coupons.valueInvalid') : undefined}
          />
        </View>
        <View className="min-w-32 flex-1">
          <TextField
            label={t('platform.coupons.maxUses')}
            placeholder={t('platform.coupons.maxUsesPlaceholder')}
            value={draft.maxUses}
            onChangeText={set('maxUses')}
            keyboardType="number-pad"
          />
        </View>
      </View>
      <View className="gap-2">
        <Text variant="bodyStrong">{t('platform.coupons.plans')}</Text>
        <View className="flex-row flex-wrap gap-2">
          {plans.map((plan) => (
            <FilterChip
              key={plan.code}
              label={plan.name}
              on={draft.plans.includes(plan.code)}
              onPress={() => togglePlan(plan.code)}
            />
          ))}
        </View>
        <Text variant="small" tone="muted">
          {t('platform.coupons.plansHelp')}
        </Text>
      </View>
      <DateField
        label={t('platform.coupons.validUntil')}
        value={draft.validUntil}
        onChange={set('validUntil')}
        placeholder={t('platform.coupons.noEnd')}
      />
      {draft.kind === 'free_months' ? null : (
        <TextField
          label={t('platform.coupons.offer')}
          hint={t('platform.coupons.offerHint')}
          value={draft.offer}
          onChangeText={set('offer')}
          autoCapitalize="none"
          autoCorrect={false}
        />
      )}
      {saveError ? (
        <Text variant="small" tone="error">
          {saveError}
        </Text>
      ) : null}
      <View className="flex-row justify-end gap-2">
        <Button variant="ghost" label={t('platform.coupons.cancel')} onPress={onDone} />
        <Button label={t('platform.coupons.save')} loading={save.isPending} onPress={submit} />
      </View>
    </Tile>
  );
}
