// Plan and billing (canvas boards Billing and W-Billing). Centre head only:
// the route is SuperAdmin-only in the menu and my_billing() refuses others.
import { CircleAlert } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Dialog } from '@/components/Dialog';
import { QueryView } from '@/components/editor';
import { Button } from '@/components/ui';
import { useBreakpoint } from '@/lib/useBreakpoint';

import { BillingPhone } from './BillingPhone';
import { BillingWide } from './BillingWide';
import { IconTile } from './parts';
import { useBilling, useInvoices } from './queries';
import { billingSummary } from './summary';
import { useBillingActions } from './useBillingActions';

export function BillingScreen() {
  const { t } = useTranslation();
  const phone = useBreakpoint() === 'phone';
  const billing = useBilling();
  const invoices = useInvoices();
  const actions = useBillingActions();
  const [asking, setAsking] = useState(false);

  if (!billing.data || !invoices.data) {
    return (
      <View className="p-4">
        <QueryView
          pending={billing.isPending || invoices.isPending}
          error={billing.isError || invoices.isError}
          onRetry={() => {
            void billing.refetch();
            void invoices.refetch();
          }}
        >
          {null}
        </QueryView>
      </View>
    );
  }

  const summary = billingSummary(billing.data, t);
  const props = {
    billing: billing.data,
    summary,
    invoices: invoices.data,
    onAskCancel: () => setAsking(true),
    onKeep: () => void actions.keep(),
    keeping: actions.keeping,
  };
  const date = summary.periodEnd ?? '';

  return (
    <>
      {phone ? <BillingPhone {...props} /> : <BillingWide {...props} />}
      <Dialog
        visible={asking}
        alert
        title={t('billing.cancelTitle', { plan: summary.planName })}
        body={
          phone
            ? t('billing.cancelBody', { date, days: summary.dataDays })
            : t('billing.cancelBodyWide', { date, days: summary.dataDays })
        }
        icon={<IconTile icon={CircleAlert} tone="red" />}
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button
              label={t('billing.keepMyPlan')}
              variant="outline"
              className={phone ? 'flex-1' : undefined}
              onPress={() => setAsking(false)}
            />
            <Button
              label={t('billing.cancelPlan')}
              variant="destructive"
              loading={actions.cancelling}
              className={phone ? 'flex-1' : undefined}
              onPress={() => void actions.cancel().then(() => setAsking(false))}
            />
          </>
        }
      />
    </>
  );
}
