// One GST invoice (canvas board W-Billing-Invoice), with its PDF.
import { router } from 'expo-router';
import { ArrowLeft, Download, GraduationCap } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, Icon, IconButton, Text, useToast } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Invoice } from '@/services/billingApi';

import { limitsLine } from './ChangePlanParts';
import { PlanStateLabel, Tile } from './parts';
import { useInvoice, useInvoicePdf, usePlans } from './queries';

function Line({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between gap-2">
      <Text className={strong ? 'font-bold' : undefined}>{label}</Text>
      <Text numeric className={strong ? 'font-bold' : undefined}>
        {value}
      </Text>
    </View>
  );
}

function Block({ caption, children }: { caption: string; children: ReactNode }) {
  return (
    <View className="min-w-48 flex-1 gap-0.5">
      <Text variant="caption" tone="muted">
        {caption}
      </Text>
      {children}
    </View>
  );
}

function InvoiceBody({ invoice }: { invoice: Invoice }) {
  const { t } = useTranslation();
  const phone = useBreakpoint() === 'phone';
  const plans = usePlans();
  const plan = plans.data?.find((p) => p.code === invoice.plan_code);
  const supplier = invoice.supplier;
  const billed = invoice.billed_to;
  const state = billed.state ?? supplier.state ?? '';
  const igst = invoice.igst_paise > 0;
  return (
    <Tile gap={5} className={phone ? 'p-4' : 'p-8'}>
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1">
          <View className="flex-row items-center gap-2">
            <View
              className="h-10 w-10 items-center justify-center rounded-[10px] bg-ink"
              aria-hidden
            >
              <Icon icon={GraduationCap} size={20} tone="inverse" />
            </View>
            <Text className="font-bold">{supplier.name ?? ''}</Text>
          </View>
          <Text variant="small" tone="muted">
            {supplier.address ?? ''}
          </Text>
          <Text variant="small" tone="muted">{`GSTIN ${supplier.gstin ?? ''}`}</Text>
        </View>
        <View className={phone ? 'gap-0.5' : 'items-end gap-0.5'}>
          <Text className="font-bold text-[20px] leading-[26px]">
            {t('billing.invoicePage.taxInvoice')}
          </Text>
          <Text variant="small" tone="muted">
            {invoice.number}
          </Text>
          <Text variant="small" tone="muted">
            {formatDate(invoice.issued_on)}
          </Text>
          {invoice.status === 'paid' ? (
            <PlanStateLabel
              state="active"
              label={
                invoice.paid_via
                  ? t('billing.invoicePage.paidBy', { method: invoice.paid_via })
                  : t('billing.invoiceStatus.paid')
              }
            />
          ) : null}
        </View>
      </View>

      <View className="flex-row flex-wrap gap-4">
        <Block caption={t('billing.invoicePage.billedTo')}>
          <Text className="font-semibold">{billed.name ?? ''}</Text>
          <Text variant="small" tone="muted">
            {[
              billed.address,
              [billed.gstin ? `GSTIN ${billed.gstin}` : null, billed.state]
                .filter(Boolean)
                .join(' · '),
            ]
              .filter(Boolean)
              .join('\n')}
          </Text>
        </Block>
        <Block caption={t('billing.invoicePage.period')}>
          <Text className="font-semibold">
            {invoice.period_start && invoice.period_end
              ? t('billing.invoicePage.periodRange', {
                  from: formatDate(invoice.period_start),
                  to: formatDate(invoice.period_end),
                })
              : ''}
          </Text>
          <Text variant="small" tone="muted">
            {t('billing.invoicePage.placeOfSupply', { state })}
          </Text>
        </Block>
      </View>

      <View>
        <View className="py-2.5 flex-row border-b border-default">
          <Text tone="muted" className="flex-1 font-bold text-[12px] uppercase tracking-[0.5px]">
            {t('billing.invoicePage.item')}
          </Text>
          <Text tone="muted" className="w-28 font-bold text-[12px] uppercase tracking-[0.5px]">
            {t('billing.invoicePage.sac')}
          </Text>
          <Text
            tone="muted"
            className="w-28 text-right font-bold text-[12px] uppercase tracking-[0.5px]"
          >
            {t('billing.invoicePage.amount')}
          </Text>
        </View>
        <View className="flex-row items-start border-b border-default py-3">
          <View className="flex-1">
            <Text>{invoice.description}</Text>
            {plan ? (
              <Text variant="small" tone="muted">
                {limitsLine(plan, t)}
              </Text>
            ) : null}
          </View>
          <Text mono className="w-28">
            {supplier.sac ?? ''}
          </Text>
          <Text numeric className="w-28 text-right">
            {formatRupees(invoice.taxable_paise)}
          </Text>
        </View>
      </View>

      <View className={phone ? 'gap-1' : 'ml-auto w-72 gap-1'}>
        <Line
          label={t('billing.invoicePage.taxable')}
          value={formatRupees(invoice.taxable_paise)}
        />
        {igst ? (
          <Line label={t('billing.invoicePage.igst')} value={formatRupees(invoice.igst_paise)} />
        ) : (
          <>
            <Line label={t('billing.invoicePage.cgst')} value={formatRupees(invoice.cgst_paise)} />
            <Line label={t('billing.invoicePage.sgst')} value={formatRupees(invoice.sgst_paise)} />
          </>
        )}
        <View className="border-t border-default pt-2">
          <Line
            label={t('billing.invoicePage.total')}
            value={formatRupees(invoice.total_paise)}
            strong
          />
        </View>
      </View>
      <Text variant="small" tone="muted">
        {t('billing.invoicePage.igstNote', { state: supplier.state ?? '' })}
      </Text>
    </Tile>
  );
}

export function InvoiceScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const invoice = useInvoice(id);
  const pdf = useInvoicePdf();
  const phone = useBreakpoint() === 'phone';
  const back = () => (router.canGoBack() ? router.back() : router.replace('/staff/billing'));
  const download = () =>
    pdf.mutate(id, { onError: (error) => toast.show(t(toAppError(error).messageKey), 'error') });

  return (
    <ScrollView
      contentContainerClassName={
        phone
          ? 'gap-3 px-4 pb-7 pt-2'
          : 'w-full max-w-content self-center gap-[18px] px-8 pb-10 pt-6'
      }
    >
      <View className="gap-2.5 flex-row flex-wrap items-center">
        <IconButton
          icon={ArrowLeft}
          accessibilityLabel={t('billing.plans.backToBilling')}
          onPress={back}
        />
        <Text
          className={
            phone ? 'flex-1 font-bold text-[20px]' : 'flex-1 font-bold text-[24px] leading-[30px]'
          }
        >
          {invoice.data ? t('billing.invoicePage.title', { number: invoice.data.number }) : ''}
        </Text>
        <Button
          label={t('billing.invoicePage.download')}
          icon={Download}
          variant="outline"
          size={phone ? 'sm' : 'md'}
          loading={pdf.isPending}
          disabled={!invoice.data}
          onPress={download}
        />
      </View>
      <View className="w-full max-w-[760px]">
        {invoice.data ? (
          <InvoiceBody invoice={invoice.data} />
        ) : (
          <QueryView
            pending={invoice.isPending}
            error={invoice.isError}
            onRetry={() => void invoice.refetch()}
          >
            {null}
          </QueryView>
        )}
      </View>
    </ScrollView>
  );
}
