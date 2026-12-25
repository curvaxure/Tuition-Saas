// Invoices on Plan and billing: rows on phones (canvas Billing), a table
// on wide screens (canvas W-Billing).
import { router } from 'expo-router';
import { FileText, Download } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button, Card, Heading, Text } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { formatRupees } from '@/lib/money';
import type { Invoice } from '@/services/billingApi';

import { PlanStateLabel, Row } from './parts';

function InvoiceStatus({ invoice }: { invoice: Invoice }) {
  const { t } = useTranslation();
  const label = t(`billing.invoiceStatus.${invoice.status}`);
  const state =
    invoice.status === 'paid' ? 'active' : invoice.status === 'failed' ? 'past_due' : 'closed';
  return <PlanStateLabel state={state} label={label} />;
}

const open = (invoice: Invoice) => router.push(`/staff/billing/invoice/${invoice.id}`);

export function InvoiceRows({ invoices }: { invoices: Invoice[] }) {
  const { t } = useTranslation();
  if (invoices.length === 0) {
    return (
      <Card>
        <Text variant="small" tone="muted">
          {t('billing.noInvoices')}
        </Text>
      </Card>
    );
  }
  return (
    <Card padded={false}>
      {invoices.map((invoice, index) => (
        <Row
          key={invoice.id}
          first={index === 0}
          icon={FileText}
          mono
          title={invoice.number}
          subtitle={`${formatDate(invoice.issued_on)} · ${formatRupees(invoice.total_paise)}`}
          right={<InvoiceStatus invoice={invoice} />}
          onPress={() => open(invoice)}
        />
      ))}
    </Card>
  );
}

function Cell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return <View className={wide ? 'w-36 px-3.5 py-3' : 'w-28 px-3.5 py-3'}>{children}</View>;
}

function HeadCell({ label, wide = false }: { label: string; wide?: boolean }) {
  return (
    <Cell wide={wide}>
      <Text tone="muted" className="font-bold text-caption uppercase tracking-eyebrow">
        {label}
      </Text>
    </Cell>
  );
}

export function InvoiceTable({ invoices }: { invoices: Invoice[] }) {
  const { t } = useTranslation();
  return (
    <Card padded={false}>
      <View className="flex-row items-center justify-between gap-2 px-4 pb-1 pt-4">
        <Heading variant="heading">{t('billing.invoices')}</Heading>
        <Text variant="small" tone="muted">
          {t('billing.invoicesHelp')}
        </Text>
      </View>
      {invoices.length === 0 ? (
        <Text variant="small" tone="muted" className="p-4">
          {t('billing.noInvoices')}
        </Text>
      ) : (
        <ScrollView horizontal contentContainerClassName="min-w-full flex-col">
          <View className="flex-row border-b border-default">
            <HeadCell label={t('billing.colInvoice')} wide />
            <HeadCell label={t('billing.colDate')} />
            <HeadCell label={t('billing.colAmount')} />
            <HeadCell label={t('billing.colTax')} />
            <HeadCell label={t('billing.colStatus')} />
            <View className="flex-1" />
          </View>
          {invoices.map((invoice) => (
            <View key={invoice.id} className="flex-row items-center border-b border-default">
              <Cell wide>
                <Text mono>{invoice.number}</Text>
              </Cell>
              <Cell>
                <Text>{formatDate(invoice.issued_on)}</Text>
              </Cell>
              <Cell>
                <Text numeric>{formatRupees(invoice.total_paise)}</Text>
              </Cell>
              <Cell>
                <Text>{t('billing.taxIncluded')}</Text>
              </Cell>
              <Cell>
                <InvoiceStatus invoice={invoice} />
              </Cell>
              <View className="min-w-36 flex-1 items-end px-3.5 py-2">
                <Button
                  label={t('billing.invoice')}
                  icon={Download}
                  variant="outline"
                  size="sm"
                  onPress={() => open(invoice)}
                />
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </Card>
  );
}
