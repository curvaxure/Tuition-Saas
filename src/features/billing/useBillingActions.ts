import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useToast } from '@/components/ui';
import { toAppError } from '@/lib/errors';

import { formatMomentDate } from './parts';
import { openPaymentPage } from './paymentPage';
import { useCancelPlan, useKeepPlan } from './queries';

/** Cancel and "Keep my plan", with the toasts the canvas shows. */
export function useBillingActions() {
  const { t } = useTranslation();
  const toast = useToast();
  const cancel = useCancelPlan();
  const keep = useKeepPlan();

  const fail = (error: unknown) => toast.show(t(toAppError(error).messageKey), 'error');

  return {
    cancel: () =>
      cancel
        .mutateAsync()
        .then(
          (result) =>
            toast.show(t('billing.cancelled', { date: formatMomentDate(result.cancel_at) })),
          fail,
        ),
    keep: () =>
      keep.mutateAsync().then(async (result) => {
        toast.show(t('billing.kept'));
        if (result.payment_url) {
          await openPaymentPage(result.payment_url);
          router.push('/staff/billing/return');
        }
      }, fail),
    cancelling: cancel.isPending,
    keeping: keep.isPending,
  };
}
