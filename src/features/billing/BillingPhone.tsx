// Plan and billing on phones (canvas board Billing, 390 wide).
import { router } from 'expo-router';
import { Building2, ChevronRight, CreditCard, Tag } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, Card, Heading, Icon, Text } from '@/components/ui';
import type { Billing, Invoice } from '@/services/billingApi';

import { BillingDetailsForm } from './BillingDetailsForm';
import { InvoiceRows } from './InvoiceList';
import { DangerTextButton, Eyebrow, IconTile, Row, Tile, UsageBars } from './parts';
import type { BillingSummary } from './summary';

export interface BillingLayoutProps {
  billing: Billing;
  summary: BillingSummary;
  invoices: Invoice[];
  onAskCancel: () => void;
  onKeep: () => void;
  keeping: boolean;
}

const toPlans = () => router.push('/staff/billing/plans');

export function BillingPhone({
  billing,
  summary,
  invoices,
  onAskCancel,
  onKeep,
  keeping,
}: BillingLayoutProps) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  return (
    <ScrollView contentContainerClassName="gap-3 px-4 pb-7 pt-2">
      <Text variant="small" tone="muted" className="font-medium">
        {t('billing.ownerOnly')}
      </Text>

      {summary.endsOn ? (
        <Tile tone="soft" gap={1.5}>
          <Text className="font-bold">{t('billing.endsOn', { date: summary.endsOn })}</Text>
          <Text variant="small" tone="secondary">
            {t('billing.endsAfter')}
          </Text>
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

      <Tile tone="yellow" gap={1.5}>
        <Text variant="caption" tone="onAccent" className="opacity-80">
          {t('billing.currentPlan')}
        </Text>
        <View className="flex-row items-center justify-between gap-2">
          <Text tone="onAccent" className="font-bold text-plan">
            {summary.planName}
          </Text>
          {summary.price ? (
            <Text tone="onAccent" className="font-bold">
              {summary.price}
              <Text variant="small" tone="onAccent" className="opacity-80">
                {summary.per}
              </Text>
            </Text>
          ) : null}
        </View>
        {summary.totalLine ? (
          <Text variant="small" tone="onAccent" className="opacity-80">
            {summary.totalLine}
          </Text>
        ) : null}
        {summary.nextLine ? (
          <Text variant="small" tone="onAccent" className="opacity-80">
            {summary.nextLine}
          </Text>
        ) : null}
        <Button label={t('billing.changePlan')} variant="ink" size="sm" onPress={toPlans} />
      </Tile>

      <Tile gap={3}>
        <Heading variant="heading">{t('billing.usage')}</Heading>
        <UsageBars usage={billing.usage} limits={billing.limits} columns={1} />
      </Tile>

      {summary.canSwitchYearly ? (
        <Pressable
          accessibilityRole="button"
          onPress={toPlans}
          className="flex-row items-center gap-3 rounded-card border border-accent-soft bg-accent-soft p-4"
        >
          <IconTile icon={Tag} tone="white" />
          <Text className="flex-1 font-bold text-label">
            {summary.savePct === null
              ? t('billing.switchYearlyPlain')
              : t('billing.switchYearly', { pct: summary.savePct })}
          </Text>
          <Icon icon={ChevronRight} size={20} tone="primary" />
        </Pressable>
      ) : null}

      <Eyebrow>{t('billing.payment')}</Eyebrow>
      <Card padded={false}>
        <Row
          first
          icon={CreditCard}
          title={billing.payment_method ?? t('billing.noPaymentMethod')}
          subtitle={billing.payment_method ? undefined : t('billing.noPaymentMethodHelp')}
          right={
            billing.payment_method ? (
              <Button label={t('billing.change')} variant="ghost" size="sm" onPress={toPlans} />
            ) : undefined
          }
        />
        <Row
          icon={Building2}
          title={t('billing.gstinOnInvoices')}
          subtitle={billing.billing.gstin ?? t('billing.noGstin')}
          right={
            <Button
              label={t('billing.edit')}
              variant="ghost"
              size="sm"
              onPress={() => setEditing((on) => !on)}
            />
          }
        />
        {editing ? (
          <View className="border-t border-default p-4">
            <BillingDetailsForm billing={billing.billing} onDone={() => setEditing(false)} />
          </View>
        ) : null}
      </Card>

      <Eyebrow>{t('billing.invoices')}</Eyebrow>
      <InvoiceRows invoices={invoices} />

      {summary.canCancel && !summary.endsOn ? (
        <DangerTextButton label={t('billing.cancelPlan')} onPress={onAskCancel} full />
      ) : null}
    </ScrollView>
  );
}
