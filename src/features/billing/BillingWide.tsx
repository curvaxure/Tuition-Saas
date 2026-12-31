// Plan and billing on tablet and desktop (canvas board W-Billing, 1280 wide).
import { router } from 'expo-router';
import { CircleAlert, CreditCard, Pencil, Tag } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button, Heading, Icon, Text } from '@/components/ui';
import { useBreakpoint } from '@/lib/useBreakpoint';

import type { BillingLayoutProps } from './BillingPhone';
import { BillingDetailsForm } from './BillingDetailsForm';
import { InvoiceTable } from './InvoiceList';
import { DangerTextButton, IconTile, PlanStateLabel, Tile, UsageBars } from './parts';

const toPlans = () => router.push('/staff/billing/plans');

export function BillingWide({
  billing,
  summary,
  invoices,
  onAskCancel,
  onKeep,
  keeping,
}: BillingLayoutProps) {
  const { t } = useTranslation();
  const desktop = useBreakpoint() === 'desktop';
  const [editing, setEditing] = useState(false);
  const details = billing.billing;

  return (
    <ScrollView contentContainerClassName="w-full max-w-content self-center gap-5 px-8 pb-10 pt-6">
      <View className="flex-row flex-wrap items-center gap-2.5">
        <Text variant="small" tone="muted" className="min-w-0 flex-1">
          {t('billing.ownerOnlyLong')}
        </Text>
        <Button label={t('billing.changePlan')} onPress={toPlans} />
      </View>

      {summary.endsOn ? (
        <Tile tone="soft" gap={3} className="flex-row items-center p-4">
          <Icon icon={CircleAlert} size={20} tone="warning" />
          <View className="flex-1">
            <Text className="font-bold">{t('billing.endsOn', { date: summary.endsOn })}</Text>
            <Text variant="small" tone="secondary">
              {t('billing.endsAfterWide', { days: summary.dataDays })}
            </Text>
          </View>
          <Button
            label={t('billing.keepMyPlan')}
            variant="outline"
            size="sm"
            loading={keeping}
            onPress={onKeep}
          />
        </Tile>
      ) : null}

      {summary.state === 'past_due' ? (
        <Tile tone="danger" gap={1.5}>
          <Text className="font-bold">{t('billing.pastDueTitle')}</Text>
          <Text variant="small" tone="secondary">
            {t('billing.pastDueBody')}
          </Text>
        </Tile>
      ) : null}

      <View className={desktop ? 'flex-row items-start gap-4' : 'gap-4'}>
        <View className={desktop ? 'flex-2' : undefined}>
          <Tile gap={3.5}>
            <View className="flex-row flex-wrap items-start justify-between gap-2">
              <View>
                <Text variant="caption" tone="muted">
                  {t('billing.currentPlan')}
                </Text>
                <View className="flex-row items-center gap-2.5">
                  <Text className="font-bold text-page-title">{summary.planName}</Text>
                  <PlanStateLabel state={summary.state} label={summary.stateLabel} />
                </View>
              </View>
              {summary.price ? (
                <View className="items-end">
                  <Text className="font-bold text-plan">{summary.price}</Text>
                  <Text variant="small" tone="muted">
                    {summary.perWide}
                  </Text>
                  {summary.totalLine ? (
                    <Text variant="small" tone="muted">
                      {summary.totalLine}
                    </Text>
                  ) : null}
                </View>
              ) : null}
            </View>
            {summary.billedLine ? (
              <Text variant="small" tone="muted">
                {summary.billedLine}
              </Text>
            ) : null}
            {summary.canSwitchYearly ? (
              <Tile tone="soft" gap={3} className="flex-row items-center p-3">
                <IconTile icon={Tag} tone="white" />
                <View className="flex-1">
                  <Text className="font-bold text-label">
                    {summary.savePct === null
                      ? t('billing.switchYearlyLongPlain')
                      : t('billing.switchYearlyLong', { pct: summary.savePct })}
                  </Text>
                  <Text variant="small" tone="secondary">
                    {t('billing.switchYearlyHelp')}
                  </Text>
                </View>
                <Button
                  label={t('billing.switchYearlyButton')}
                  variant="ink"
                  size="sm"
                  onPress={toPlans}
                />
              </Tile>
            ) : null}
            <UsageBars usage={billing.usage} limits={billing.limits} columns={2} />
            <Text variant="small" tone="muted">
              {t('billing.usageNote')}
            </Text>
          </Tile>
        </View>

        <View className={desktop ? 'flex-1 gap-4' : 'gap-4'}>
          <Tile gap={2.5}>
            <Heading variant="heading">{t('billing.paymentMethod')}</Heading>
            <View className="flex-row items-center gap-2">
              <IconTile icon={CreditCard} />
              <View className="flex-1">
                <Text className="font-bold text-label">
                  {billing.payment_method ?? t('billing.noPaymentMethod')}
                </Text>
                {billing.payment_method ? null : (
                  <Text variant="small" tone="muted">
                    {t('billing.noPaymentMethodHelp')}
                  </Text>
                )}
              </View>
            </View>
            {billing.payment_method ? (
              <>
                <Button label={t('billing.changePaymentMethod')} variant="outline" size="sm" />
                <Text variant="small" tone="muted">
                  {t('billing.changePaymentHelp')}
                </Text>
              </>
            ) : null}
          </Tile>

          <Tile gap={2.5}>
            <View className="flex-row items-center justify-between gap-2">
              <Heading variant="heading">{t('billing.billingDetails')}</Heading>
              <Button
                label={t('billing.edit')}
                icon={Pencil}
                variant="ghost"
                size="sm"
                onPress={() => setEditing((on) => !on)}
              />
            </View>
            <Text variant="small" tone="muted">
              {[details.name, details.address, details.state].filter(Boolean).join('\n')}
            </Text>
            {details.gstin ? (
              <Text variant="small" tone="muted">
                {`${t('billing.gstin')} ${details.gstin}`}
              </Text>
            ) : null}
            {editing ? (
              <BillingDetailsForm billing={details} onDone={() => setEditing(false)} />
            ) : null}
          </Tile>
        </View>
      </View>

      <InvoiceTable invoices={invoices} />

      {summary.canCancel && !summary.endsOn && summary.periodEnd ? (
        <View className="flex-row flex-wrap items-center justify-between gap-2 pb-2 pt-1">
          <Text variant="small" tone="muted">
            {t('billing.cancelNote', { date: summary.periodEnd })}
          </Text>
          <DangerTextButton label={t('billing.cancelPlan')} onPress={onAskCancel} />
        </View>
      ) : null}
    </ScrollView>
  );
}
