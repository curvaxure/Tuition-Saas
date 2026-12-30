// The "Change to {plan}" card of Change plan: what the change means, what
// is due today, and the button that pays on Razorpay (web only).
import { router } from 'expo-router';
import { Check, CircleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button, Heading, Icon, Text, TextField } from '@/components/ui';
import { getClientConfig } from '@/lib/clientConfig';
import { toAppError } from '@/lib/errors';
import type { Billing, Cycle, Quote } from '@/services/billingApi';

import { formatMomentDate, IconTile, priceText, Tile } from './parts';
import { useCheckout } from './queries';
import { CAN_BUY_HERE, openPaymentPage } from './paymentPage';

function website(path = ''): string {
  return `https://${getClientConfig().appDomain}${path}`;
}

export function ChangePlanCard({
  quote,
  billing,
  cycle,
  base = '/staff/billing',
}: {
  quote: Quote;
  billing: Billing;
  cycle: Cycle;
  /** Where billing lives: /staff/billing, or /paused for a paused centre. */
  base?: string;
}) {
  const { t } = useTranslation();
  const checkout = useCheckout();
  const [coupon, setCoupon] = useState('');
  const [done, setDone] = useState<'now' | 'later' | null>(null);
  const plan = quote.plan.name;
  const placeholder = t('billing.yourPrice');
  // price_paise is the total for the billed students (price per student).
  const per = cycle === 'yearly' ? t('billing.plans.forYear') : t('billing.plans.forMonth');
  const price = priceText(quote.price_paise, placeholder);
  const breakdown =
    quote.billed_students === undefined || quote.price_per_student_paise === undefined
      ? null
      : t('billing.plans.breakdown', {
          price: priceText(quote.price_per_student_paise, placeholder),
          count: quote.billed_students,
        });
  const renews = quote.renews_on ? formatMomentDate(quote.renews_on) : null;
  const web = CAN_BUY_HERE;
  const error = checkout.error ? toAppError(checkout.error) : null;

  const pay = () =>
    checkout.mutate(
      { plan: quote.plan.code, cycle, coupon: coupon.trim() || undefined },
      {
        onSuccess: async (result) => {
          if (result.payment_url) {
            await openPaymentPage(result.payment_url);
            router.push(`${base}/return` as never);
          } else {
            setDone(result.kind === 'downgrade' ? 'later' : 'now');
          }
        },
      },
    );

  const summary = (() => {
    switch (quote.kind) {
      case 'new':
        return t('billing.plans.summaryNew');
      case 'yearly':
        return t('billing.plans.summaryYearly');
      case 'upgrade':
        return t('billing.plans.summaryUpgrade');
      default:
        return t('billing.plans.summaryDowngrade', { date: renews ?? '' });
    }
  })();
  const payLabel =
    quote.kind === 'downgrade'
      ? t('billing.plans.switchAtRenewal')
      : quote.kind === 'new'
        ? t('billing.plans.payAndStart')
        : t('billing.plans.payAndSwitch');
  const dueToday = quote.kind === 'downgrade' ? '₹0' : price;
  const then =
    renews && quote.kind !== 'new'
      ? t('billing.plans.thenLine', { price, per, date: renews })
      : t('billing.plans.thenLineNoDate', { price, per });

  const allowStudents =
    quote.plan.student_limit === null
      ? t('billing.plans.anyNumber')
      : String(quote.plan.student_limit);
  const allowBranches =
    quote.plan.branch_limit === null
      ? `${t('billing.plans.anyNumber')} ${t('billing.branches').toLowerCase()}`
      : quote.plan.branch_limit === 1
        ? t('billing.plans.oneBranch')
        : t('billing.plans.nBranches', { count: quote.plan.branch_limit });

  if (done) {
    return (
      <Tile gap={3}>
        <View className="items-center gap-2">
          <IconTile icon={Check} tone="green" />
          <Text className="text-center font-bold">
            {done === 'now'
              ? t('billing.plans.doneTitle', { plan })
              : t('billing.plans.doneLater', { plan })}
          </Text>
          <Text variant="small" tone="muted" className="text-center">
            {done === 'now' ? t('billing.plans.doneBody') : t('billing.plans.doneLaterBody')}
          </Text>
          <Button
            label={t('billing.plans.backToBilling')}
            variant="outline"
            align="center"
            onPress={() => router.replace(base as never)}
          />
        </View>
      </Tile>
    );
  }

  return (
    <Tile gap={3}>
      <Heading variant="heading">{t('billing.plans.changeTo', { plan })}</Heading>

      {!quote.fits && quote.kind !== 'custom' ? (
        <Tile tone="soft" gap={2.5} className="flex-row p-3">
          <Icon icon={CircleAlert} size={20} tone="warning" />
          <Text variant="small" tone="secondary" className="flex-1">
            {t('billing.plans.problem', {
              students: quote.students,
              branches: quote.branches,
              plan,
              allowStudents,
              allowBranches,
            })}
          </Text>
        </Tile>
      ) : null}

      {quote.kind === 'custom' ? (
        <>
          <Text variant="small" tone="muted">
            {t('billing.plans.customHelp', { plan })}
          </Text>
          <Button
            label={t('billing.plans.talkToUs')}
            variant="ink"
            fullWidth
            onPress={() => void Linking.openURL(website())}
          />
        </>
      ) : null}

      {quote.kind === 'same' ? (
        <Text variant="small" tone="muted">
          {t('billing.plans.same')}
        </Text>
      ) : null}

      {quote.fits && quote.kind !== 'custom' && quote.kind !== 'same' ? (
        <>
          <Text variant="small" tone="muted">
            {summary}
          </Text>
          <View className="flex-row items-center justify-between gap-2">
            <Text>{t('billing.plans.dueToday')}</Text>
            <Text className="font-bold">{dueToday}</Text>
          </View>
          <View className="flex-row items-center justify-between gap-2">
            <Text variant="small" tone="muted">
              {t('billing.plans.then')}
            </Text>
            <Text variant="small" tone="muted">
              {then}
            </Text>
          </View>
          {breakdown ? (
            <Text variant="small" tone="muted">
              {breakdown}
            </Text>
          ) : null}
          <Text variant="small" tone="muted">
            {t('billing.plans.gstNote')}
          </Text>
          {web ? (
            <>
              {quote.kind === 'new' ? (
                <TextField
                  label={t('billing.plans.coupon')}
                  placeholder={t('billing.plans.couponPlaceholder')}
                  value={coupon}
                  onChangeText={setCoupon}
                  autoCapitalize="characters"
                />
              ) : null}
              {error ? (
                <Text variant="small" tone="error">
                  {error.code === 'payments_not_set_up'
                    ? t('billing.plans.notSetUp')
                    : t(error.messageKey)}
                </Text>
              ) : null}
              <Button label={payLabel} fullWidth loading={checkout.isPending} onPress={pay} />
            </>
          ) : (
            <Tile tone="subtle" gap={2}>
              <Text className="font-bold">{t('billing.plans.webOnly')}</Text>
              <Text variant="small" tone="secondary">
                {t('billing.plans.webOnlyBody', { brand: t('saas.brandName') })}
              </Text>
              <Button
                label={t('billing.plans.openWebsite')}
                variant="outline"
                size="sm"
                onPress={() =>
                  void Linking.openURL(
                    `https://${billing.centre.code}.${getClientConfig().appDomain}/staff/billing/plans`,
                  )
                }
              />
            </Tile>
          )}
        </>
      ) : null}
    </Tile>
  );
}
