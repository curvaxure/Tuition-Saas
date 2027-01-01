import { ArrowLeft, ArrowUpRight, CheckCircle2, GraduationCap, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ChoiceChips, PageBody, QueryView } from '@/components/editor';
import { useSaveError } from '@/components/formFields';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Icon,
  ListItem,
  Select,
  StatusLabel,
  Text,
} from '@/components/ui';
import { useWorkingBranch } from '@/features/setup/parts';
import { useBatches } from '@/features/setup/queries';
import { useActiveYear } from '@/features/shell/useActiveYear';
import { formatRupees } from '@/lib/money';
import type { AcademicYear } from '@/services/api';
import type { Candidate, Move, PromotionBatch, PromotionResult } from '@/services/rolloverApi';

import { useCandidates, useCanPromote, usePromoteStudents, usePromotionBatches } from './queries';

/**
 * Admin → Promotion: at the change of year, move each batch's students into
 * the next year: everyone ticked is promoted to one batch; unticked
 * students repeat or leave. Closes the old enrolments and makes the new
 * year's fee plans with last year's unpaid balance.
 */
export function PromotionScreen() {
  const { t } = useTranslation();
  const allowed = useCanPromote();
  const { branchId } = useWorkingBranch();
  const { year, years } = useActiveYear();
  const later = years
    .filter((y) => year && y.startsOn > year.startsOn)
    .sort((a, b) => a.startsOn.localeCompare(b.startsOn));
  const [toYearId, setToYearId] = useState('');
  const toYear = later.find((y) => y.id === toYearId) ?? later[0];
  const batches = usePromotionBatches(branchId, year?.id);
  const [open, setOpen] = useState<PromotionBatch | null>(null);

  let blocked: string | null = null;
  if (!allowed) blocked = t('promotion.notAllowed');
  else if (!branchId) blocked = t('promotion.pickBranch');
  else if (!year) blocked = t('promotion.noYear');
  else if (!toYear) blocked = t('promotion.noNextYear', { label: year.label });

  return (
    <PageBody>
      {blocked || !year || !toYear ? (
        <EmptyState icon={ArrowUpRight} message={blocked ?? ''} />
      ) : open ? (
        <BatchPromotion
          key={`${open.batchId}-${toYear.id}`}
          batch={open}
          branchId={branchId ?? ''}
          fromYear={year}
          toYear={toYear}
          onBack={() => setOpen(null)}
        />
      ) : (
        <>
          <Text variant="small" tone="muted">
            {t('promotion.help', { from: year.label })}
          </Text>
          {later.length > 1 ? (
            <Select
              variant="field"
              label={t('promotion.toYear')}
              options={later.map((y) => ({ value: y.id, label: y.label }))}
              value={toYear.id}
              onChange={setToYearId}
            />
          ) : (
            <Text>{t('promotion.intoYear', { label: toYear.label })}</Text>
          )}
          <QueryView
            pending={batches.isPending}
            error={batches.isError}
            onRetry={() => void batches.refetch()}
          >
            {(batches.data ?? []).length === 0 ? (
              <EmptyState icon={ArrowUpRight} message={t('promotion.noBatches')} />
            ) : (
              <Card padded={false} className="w-full max-w-reading gap-0">
                {(batches.data ?? []).map((row, index, all) => (
                  <ListItem
                    key={row.batchId}
                    icon={Users}
                    iconTone="y"
                    title={row.name}
                    subtitle={[
                      t('promotion.toMove', { count: row.active }),
                      row.moved > 0 ? t('promotion.moved', { count: row.moved }) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    right={
                      row.active === 0 && row.moved > 0 ? (
                        <StatusLabel status="approved" label={t('promotion.done')} />
                      ) : undefined
                    }
                    disabled={row.active === 0}
                    onPress={() => setOpen(row)}
                    className={index < all.length - 1 ? 'border-b border-default' : undefined}
                  />
                ))}
              </Card>
            )}
          </QueryView>
        </>
      )}
    </PageBody>
  );
}

type Stay = 'repeat' | 'leave';

/** What happens to each student, from the ticks and choices. */
export function movesOf(
  rows: Candidate[],
  promoted: Set<string>,
  stays: Record<string, Stay>,
  targetId: string,
): Move[] {
  return rows.map((row) => {
    if (promoted.has(row.studentId))
      return { studentId: row.studentId, action: 'promote', batchId: targetId };
    const stay = stays[row.studentId] ?? 'leave';
    return stay === 'repeat' && row.sameBatchId
      ? { studentId: row.studentId, action: 'repeat', batchId: row.sameBatchId }
      : { studentId: row.studentId, action: 'leave', batchId: null };
  });
}

function BatchPromotion({
  batch,
  branchId,
  fromYear,
  toYear,
  onBack,
}: {
  batch: PromotionBatch;
  branchId: string;
  fromYear: AcademicYear;
  toYear: AcademicYear;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const candidates = useCandidates(batch.batchId, toYear.id);
  const targets = useBatches(branchId, toYear.id);
  const promote = usePromoteStudents();
  const error = useSaveError(promote.error);
  const rows = useMemo(() => candidates.data ?? [], [candidates.data]);
  const [promoted, setPromoted] = useState<Set<string> | null>(null);
  const [stays, setStays] = useState<Record<string, Stay>>({});
  const [targetId, setTargetId] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<PromotionResult | null>(null);

  const ticked = promoted ?? new Set(rows.map((row) => row.studentId));
  const target = targetId || rows[0]?.nextBatchId || '';
  const targetOptions = (targets.data ?? [])
    .filter((b) => b.isActive)
    .map((b) => ({ value: b.id, label: b.name }));
  const moves = movesOf(rows, ticked, stays, target);
  const count = (action: Move['action']) => moves.filter((m) => m.action === action).length;
  const targetName = targetOptions.find((o) => o.value === target)?.label ?? '';
  const sameName = (id: string | null) =>
    targetOptions.find((o) => o.value === id)?.label ?? t('promotion.noSameBatch');

  if (result)
    return (
      <Card className="w-full max-w-reading gap-3">
        <StatusLabel status="approved" label={t('promotion.doneTitle')} />
        <Text>
          {t('promotion.result', {
            promoted: result.promoted,
            repeated: result.repeated,
            left: result.left,
          })}
        </Text>
        {result.scheduled > 0 ? (
          <Text>{t('promotion.scheduled', { count: result.scheduled })}</Text>
        ) : null}
        {result.feePlans > 0 ? (
          <Text tone="secondary">{t('promotion.feePlans', { count: result.feePlans })}</Text>
        ) : null}
        {result.feePlansMissing > 0 ? (
          <Banner
            tone="warning"
            message={t('promotion.feePlansMissing', { count: result.feePlansMissing })}
          />
        ) : null}
        <View className="flex-row">
          <Button label={t('promotion.backToBatches')} icon={ArrowLeft} onPress={onBack} />
        </View>
      </Card>
    );

  return (
    <View className="w-full max-w-reading gap-3">
      <View className="flex-row">
        <Button
          label={t('promotion.backToBatches')}
          icon={ArrowLeft}
          variant="ghost"
          onPress={onBack}
        />
      </View>
      <Text variant="heading">
        {t('promotion.batchTitle', { name: batch.name, from: fromYear.label, to: toYear.label })}
      </Text>
      <QueryView
        pending={candidates.isPending || targets.isPending}
        error={candidates.isError || targets.isError}
        onRetry={() => {
          void candidates.refetch();
          void targets.refetch();
        }}
      >
        {targetOptions.length === 0 ? (
          <EmptyState
            icon={ArrowUpRight}
            message={t('promotion.noTargets', { label: toYear.label })}
          />
        ) : (
          <>
            <Select
              variant="field"
              label={t('promotion.promoteTo')}
              placeholder={t('promotion.chooseBatch')}
              options={targetOptions}
              value={target}
              onChange={setTargetId}
            />
            {/* Canvas A-Promotion: the hint on a yellow tint, then the count and Tick all. */}
            <Card tone="accentSoft" className="flex-row items-center gap-3">
              <Icon icon={GraduationCap} size={22} tone="accent" />
              <Text variant="small" tone="secondary" className="flex-1">
                {t('promotion.untickHelp')}
              </Text>
            </Card>
            <View className="flex-row items-center justify-between gap-2">
              <Text variant="bodyStrong">
                {t('promotion.willMove', { count: count('promote'), total: rows.length })}
              </Text>
              <Button
                label={t('promotion.tickAll')}
                variant="ghost"
                size="sm"
                disabled={ticked.size === rows.length}
                onPress={() => setPromoted(null)}
              />
            </View>
            <Card padded={false}>
              {rows.map((row, index) => {
                const on = ticked.has(row.studentId);
                return (
                  <View
                    key={row.studentId}
                    className={
                      index < rows.length - 1
                        ? 'gap-2 border-b border-default px-4 py-3'
                        : 'gap-2 px-4 py-3'
                    }
                  >
                    <Checkbox
                      label={`${row.fullName} · ${row.admissionNo}`}
                      accessibilityLabel={t('promotion.promoteName', { name: row.fullName })}
                      checked={on}
                      onChange={(next) => {
                        const set = new Set(ticked);
                        if (next) set.add(row.studentId);
                        else set.delete(row.studentId);
                        setPromoted(set);
                      }}
                    />
                    {row.outstandingPaise ? (
                      <Text variant="small" tone="secondary">
                        {t('promotion.unpaid', { amount: formatRupees(row.outstandingPaise) })}
                      </Text>
                    ) : null}
                    {on ? null : (
                      <ChoiceChips
                        label={t('promotion.insteadFor', { name: row.fullName })}
                        value={stays[row.studentId] ?? 'leave'}
                        onChange={(next) => setStays((now) => ({ ...now, [row.studentId]: next }))}
                        options={[
                          { value: 'leave' as const, label: t('promotion.leave') },
                          ...(row.sameBatchId
                            ? [
                                {
                                  value: 'repeat' as const,
                                  label: t('promotion.repeatIn', {
                                    name: sameName(row.sameBatchId),
                                  }),
                                },
                              ]
                            : []),
                        ]}
                      />
                    )}
                  </View>
                );
              })}
            </Card>
            <Text>
              {t(targetName ? 'promotion.summary' : 'promotion.summaryNoTarget', {
                promoted: count('promote'),
                target: targetName,
                repeated: count('repeat'),
                left: count('leave'),
              })}
            </Text>
            {error ? (
              <Text tone="error" accessibilityRole="alert">
                {error}
              </Text>
            ) : null}
            {confirming ? (
              <Card className="gap-3">
                <Text>{t('promotion.confirm', { count: moves.length, from: batch.name })}</Text>
                <View className="flex-row flex-wrap gap-2">
                  <Button
                    label={t('promotion.confirmYes')}
                    icon={CheckCircle2}
                    loading={promote.isPending}
                    onPress={() =>
                      promote.mutate(
                        { fromBatchId: batch.batchId, toYearId: toYear.id, moves },
                        { onSuccess: setResult },
                      )
                    }
                  />
                  <Button
                    label={t('fees.form.cancel')}
                    variant="ghost"
                    disabled={promote.isPending}
                    onPress={() => setConfirming(false)}
                  />
                </View>
              </Card>
            ) : (
              <Button
                label={t('promotion.move', { count: moves.length })}
                icon={ArrowUpRight}
                size="lg"
                fullWidth
                disabled={rows.length === 0 || (count('promote') > 0 && !target)}
                onPress={() => setConfirming(true)}
              />
            )}
          </>
        )}
      </QueryView>
    </View>
  );
}
