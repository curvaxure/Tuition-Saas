import { Download, Printer, ReceiptText, Share2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { QueryView } from '@/components/editor';
import { Button, EmptyState, Icon, Text, useToast } from '@/components/ui';
import { formatDate } from '@/lib/dates';
import { toAppError } from '@/lib/errors';
import { formatRupees } from '@/lib/money';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { openFile } from '@/services/openFile';
import type { ChildReceipt } from '@/services/parentApi';

import { ParentFrame } from './ParentFrame';
import { Body, Panel } from './parts';
import { useChildReceipt } from './queries';
import { RECEIPT_ACTION, receiptAction } from './receiptAction';

/** One receipt (canvas P-Receipt, W-P-Receipt): the slip, Save PDF, and Share or Print. */
export function ParentReceiptScreen({ id }: { id: string }) {
  const { t } = useTranslation();
  const receipt = useChildReceipt(id);
  return (
    <ParentFrame
      title={t('parent.receipt.title')}
      back="/parent/fees"
      bell={false}
      sub={() => undefined}
      wideSub={() => (receipt.data ? `${t('nav.fees')} · ${receipt.data.number}` : undefined)}
    >
      {() => (
        <QueryView
          pending={receipt.isPending}
          error={receipt.isError}
          onRetry={() => void receipt.refetch()}
        >
          {receipt.data ? (
            <Slip receipt={receipt.data} />
          ) : (
            <Body>
              <EmptyState icon={ReceiptText} message={t('parent.receipt.notFound')} />
            </Body>
          )}
        </QueryView>
      )}
    </ParentFrame>
  );
}

function Line({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text
        className={mono ? 'font-bold font-mono' : undefined}
        numberOfLines={2}
        style={{ textAlign: 'right', flexShrink: 1 }}
      >
        {value}
      </Text>
    </View>
  );
}

function Slip({ receipt }: { receipt: ChildReceipt }) {
  const { t } = useTranslation();
  const toast = useToast();
  const wide = useBreakpoint() !== 'phone';
  const mode = t(`fees.mode.${receipt.mode}` as never) as string;
  const modeLine = receipt.reference
    ? t('parent.receipt.modeRef', { mode, ref: receipt.reference })
    : mode;
  const summary = t('parent.receipt.share', {
    centre: receipt.centreName,
    number: receipt.number,
    amount: formatRupees(receipt.amountPaise),
    name: receipt.studentName,
    date: formatDate(receipt.paidOn),
  });
  return (
    <Body>
      <View className={wide ? 'w-full max-w-reading gap-3 self-center' : 'gap-3'}>
        <Panel dashed className="gap-3">
          <View className="flex-row items-center gap-2">
            <View aria-hidden className="h-10 w-10 items-center justify-center rounded-lg bg-ink">
              <Icon icon={ReceiptText} size={20} tone="accent" />
            </View>
            <View className="min-w-0 flex-1">
              <Text className="font-bold" numberOfLines={1}>
                {receipt.centreName}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {[receipt.branchName, receipt.branchPhone].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
          <Line label={t('parent.receipt.number')} value={receipt.number} mono />
          <Line label={t('parent.receipt.date')} value={formatDate(receipt.paidOn)} />
          <Line
            label={t('parent.receipt.student')}
            value={`${receipt.studentName} · ${receipt.admissionNo}`}
          />
          <Line
            label={t('parent.receipt.for')}
            value={t('parent.receipt.forYear', { year: receipt.yearLabel })}
          />
          <Line label={t('parent.receipt.mode')} value={modeLine} />
          {receipt.receivedBy ? (
            <Line label={t('parent.receipt.receivedBy')} value={receipt.receivedBy} />
          ) : null}
          <View className="h-px bg-subtle" />
          <View className="flex-row items-center justify-between">
            <Text className="font-bold">{t('parent.receipt.amount')}</Text>
            <Text
              className="font-bold text-title"
              style={{ fontSize: 24, fontVariant: ['tabular-nums'] }}
            >
              {formatRupees(receipt.amountPaise)}
            </Text>
          </View>
        </Panel>
        <View className="flex-row gap-3">
          <View className="flex-1">
            <Button
              label={t('parent.receipt.savePdf')}
              icon={Download}
              fullWidth
              disabled={!receipt.fileId}
              onPress={() =>
                void openFile(receipt.fileId ?? '').catch((error: unknown) =>
                  toast.show(t(toAppError(error).messageKey), 'error'),
                )
              }
            />
          </View>
          <View className="flex-1">
            <Button
              label={t(
                RECEIPT_ACTION === 'print' ? 'parent.receipt.print' : 'parent.receipt.shareButton',
              )}
              icon={RECEIPT_ACTION === 'print' ? Printer : Share2}
              variant="outline"
              fullWidth
              onPress={() => void receiptAction(summary).catch(() => undefined)}
            />
          </View>
        </View>
        {receipt.parentEmail ? (
          <Text variant="small" tone="muted" className="text-center">
            {t('parent.receipt.emailed')}
          </Text>
        ) : null}
      </View>
    </Body>
  );
}
