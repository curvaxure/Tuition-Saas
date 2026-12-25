// After Razorpay's page: waits for the payment (canvas Billing-Plans
// "You are on … now"), or says it did not go through.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Check, CircleAlert, Clock } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { checkoutStatus } from '@/services/billingApi';

import { IconTile, Tile } from './parts';
import { billingKeys, useBilling } from './queries';

const PAID = ['active', 'authenticated'];
const FAILED = ['halted', 'cancelled', 'expired'];
const GIVE_UP_MS = 2 * 60_000;

export function CheckoutReturnScreen({ base = '/staff/billing' }: { base?: string }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [startedAt] = useState(() => Date.now());
  const [slow, setSlow] = useState(false);
  const status = useQuery({
    queryKey: [...billingKeys.all, 'checkoutStatus'],
    queryFn: checkoutStatus,
    refetchInterval: (query) => {
      const s = query.state.data?.status ?? '';
      return PAID.includes(s) || FAILED.includes(s) || slow ? false : 4000;
    },
  });
  const billing = useBilling();
  const s = status.data?.status ?? '';
  const paid = PAID.includes(s);
  const failed = FAILED.includes(s);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), GIVE_UP_MS - (Date.now() - startedAt));
    return () => clearTimeout(timer);
  }, [startedAt]);
  const { refresh } = useSession();
  useEffect(() => {
    if (!paid) return;
    void client.invalidateQueries({ queryKey: billingKeys.all });
    // A paused centre is open again: reload the gate and go to the app.
    if (base === '/paused') void refresh().then(() => router.replace('/'));
  }, [paid, client, base, refresh]);

  const view = paid
    ? {
        icon: Check,
        tone: 'green' as const,
        title: t('billing.checkout.successTitle'),
        body: t('billing.checkout.successBody', { plan: billing.data?.plan.name ?? '' }),
      }
    : failed
      ? {
          icon: CircleAlert,
          tone: 'red' as const,
          title: t('billing.checkout.failedTitle'),
          body: t('billing.checkout.failedBody'),
        }
      : slow
        ? {
            icon: Clock,
            tone: 'amber' as const,
            title: t('billing.checkout.slowTitle'),
            body: t('billing.checkout.slowBody'),
          }
        : {
            icon: Clock,
            tone: 'yellow' as const,
            title: t('billing.checkout.waitingTitle'),
            body: t('billing.checkout.waitingBody'),
          };

  return (
    <ScrollView contentContainerClassName="w-full max-w-form self-center p-4 tablet:p-6">
      <Tile gap={3}>
        <View className="items-center gap-2" accessibilityLiveRegion="polite">
          <IconTile icon={view.icon} tone={view.tone} />
          <Text className="text-center font-bold">{view.title}</Text>
          <Text variant="small" tone="muted" className="text-center">
            {view.body}
          </Text>
          {failed ? (
            <Button
              label={t('billing.checkout.tryAgain')}
              align="center"
              onPress={() => router.replace(`${base}/plans` as never)}
            />
          ) : null}
          <Button
            label={t('billing.plans.backToBilling')}
            variant="outline"
            align="center"
            onPress={() => router.replace(base as never)}
          />
        </View>
      </Tile>
    </ScrollView>
  );
}
