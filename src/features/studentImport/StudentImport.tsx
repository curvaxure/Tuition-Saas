// Student import from Excel (SaaS unit M1d; canvas Onboard step "Import
// students"): download the template, upload the filled sheet, see the rows
// that need a look, import the rest in turns of 25. Used in the setup wizard
// and on Admin → Students → Import from Excel.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Download, FileSpreadsheet, TriangleAlert, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, Icon, ProgressBar, Text, useToast } from '@/components/ui';
import { accountKeys } from '@/features/accounts/queries';
import { toAppError } from '@/lib/errors';
import { openLink } from '@/services/openFile';
import {
  IMPORT_BATCH,
  checkSheet,
  importRows,
  pickSheet,
  templateLink,
  type CheckedRow,
  type ImportResult,
} from '@/services/studentImportApi';

/** How many problem lines are listed before "and N more". */
const SHOWN_PROBLEMS = 5;

type Phase =
  | { kind: 'start' }
  | { kind: 'checked'; name: string; rows: CheckedRow[] }
  | { kind: 'importing'; done: number; total: number }
  | { kind: 'imported'; results: ImportResult[]; skipped: CheckedRow[] };

/** Rows with no problem, in sheet order. */
export function importable(rows: CheckedRow[]): CheckedRow[] {
  return rows.filter((r) => r.problems.length === 0);
}

/** Sends the rows in turns of IMPORT_BATCH, reporting progress. */
export async function importInTurns(
  rows: CheckedRow[],
  onProgress: (done: number) => void,
  send: (rows: CheckedRow[]) => Promise<ImportResult[]> = importRows,
): Promise<ImportResult[]> {
  const results: ImportResult[] = [];
  for (let i = 0; i < rows.length; i += IMPORT_BATCH) {
    results.push(...(await send(rows.slice(i, i + IMPORT_BATCH))));
    onProgress(Math.min(rows.length, i + IMPORT_BATCH));
  }
  return results;
}

export function StudentImport({
  branchId,
  onImported,
}: {
  /** Only batches of this branch (the wizard: the first branch). */
  branchId?: string;
  onImported?: (count: number) => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<Phase>({ kind: 'start' });
  const [error, setError] = useState<string | null>(null);

  const template = useMutation({ mutationFn: () => openLink(templateLink) });
  const check = useMutation({
    mutationFn: async () => {
      const sheet = await pickSheet();
      if (!sheet) return null;
      return { name: sheet.name, rows: await checkSheet(sheet, branchId) };
    },
    onSuccess: (checked) => {
      if (checked) setPhase({ kind: 'checked', ...checked });
    },
    onError: (e) => setError(t(toAppError(e).messageKey)),
  });

  const problemText = (
    row: number,
    code: string,
    r: { batchName?: string; username?: string; otherRow?: number },
  ) =>
    t('studentImport.row', {
      row,
      problem: t(`studentImport.problems.${code}` as 'studentImport.problems.unknown', {
        batch: r.batchName ?? '',
        roll: r.username ?? '',
        other: r.otherRow ?? '',
      }),
    });

  const runImport = async (rows: CheckedRow[], all: CheckedRow[]) => {
    setError(null);
    setPhase({ kind: 'importing', done: 0, total: rows.length });
    try {
      const results = await importInTurns(rows, (done) =>
        setPhase({ kind: 'importing', done, total: rows.length }),
      );
      await queryClient.invalidateQueries({ queryKey: accountKeys.all });
      const made = results.filter((r) => r.ok).length;
      setPhase({ kind: 'imported', results, skipped: all.filter((r) => r.problems.length > 0) });
      onImported?.(made);
    } catch (e) {
      toast.show(t(toAppError(e).messageKey), 'error');
      setPhase({ kind: 'checked', name: '', rows: all });
    }
  };

  if (phase.kind === 'importing') {
    return (
      <View className="gap-3 rounded-card border border-default bg-surface p-4" aria-busy>
        <Text className="font-bold">
          {t('studentImport.importing', { done: phase.done, total: phase.total })}
        </Text>
        <ProgressBar
          value={phase.total ? phase.done / phase.total : 0}
          label={t('studentImport.importing', { done: phase.done, total: phase.total })}
        />
      </View>
    );
  }

  if (phase.kind === 'imported') {
    const made = phase.results.filter((r) => r.ok);
    const failed = phase.results.filter((r) => !r.ok);
    const feeMissing = made.filter((r) => r.feeNotSaved).length;
    return (
      <View className="gap-3">
        <View
          accessibilityLiveRegion="polite"
          className="items-center gap-2 rounded-card border border-default bg-surface p-4"
        >
          <View className="h-10 w-10 items-center justify-center rounded-lg bg-success-soft">
            <Icon icon={Check} size={20} tone="success" />
          </View>
          <Text className="text-center font-bold">
            {t('studentImport.imported', { count: made.length })}
          </Text>
          <Text variant="small" tone="muted" className="text-center">
            {t('studentImport.importedNote')}
          </Text>
        </View>
        {feeMissing > 0 ? (
          <Text variant="small" tone="warning">
            {t('studentImport.feeNotSaved', { count: feeMissing })}
          </Text>
        ) : null}
        {failed.length + phase.skipped.length > 0 ? (
          <View className="gap-1.5 rounded-card bg-accent-soft p-3">
            <Text className="font-bold text-[14px] leading-[18px]">
              {t('studentImport.failed', { count: failed.length + phase.skipped.length })}
            </Text>
            {[
              ...phase.skipped.map((r) =>
                problemText(r.row, r.problems[0]?.code ?? 'unknown', {
                  batchName: r.batchName,
                  username: r.username,
                  otherRow: r.problems[0]?.otherRow,
                }),
              ),
              ...failed.map((r) =>
                problemText(r.row, r.error ?? 'unknown', { username: r.username }),
              ),
            ]
              .slice(0, 20)
              .map((line) => (
                <Text key={line} variant="small" tone="secondary">
                  {line}
                </Text>
              ))}
          </View>
        ) : null}
        <Button
          label={t('studentImport.again')}
          variant="outline"
          onPress={() => setPhase({ kind: 'start' })}
        />
      </View>
    );
  }

  if (phase.kind === 'checked') {
    const ok = importable(phase.rows);
    const bad = phase.rows.filter((r) => r.problems.length > 0);
    const lines = bad.flatMap((r) =>
      r.problems.map((p) =>
        problemText(r.row, p.code, {
          batchName: r.batchName,
          username: r.username,
          otherRow: p.otherRow,
        }),
      ),
    );
    return (
      <View className="gap-2.5 rounded-card border border-default bg-surface p-4">
        <View className="flex-row flex-wrap items-center justify-between gap-2">
          <View className="min-w-0 flex-1 flex-row items-center gap-2">
            <Icon icon={FileSpreadsheet} size={20} tone="secondary" />
            <Text numberOfLines={1} className="shrink font-bold">
              {phase.name}
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            <Icon icon={Check} size={16} tone="success" />
            <Text tone="success" className="font-semibold text-[14px] leading-[18px]">
              {t('studentImport.rowsRead', { count: phase.rows.length })}
            </Text>
          </View>
        </View>
        {bad.length > 0 ? (
          <View className="gap-1.5 rounded-card bg-accent-soft p-3">
            <View className="flex-row items-center gap-1.5">
              <Icon icon={TriangleAlert} size={16} tone="warning" />
              <Text className="font-bold text-[14px] leading-[18px]">
                {t('studentImport.needLook', { count: bad.length })}
              </Text>
            </View>
            <Text variant="small" tone="secondary">
              {lines.slice(0, SHOWN_PROBLEMS).join(' · ')}
              {lines.length > SHOWN_PROBLEMS
                ? ` · ${t('studentImport.more', { count: lines.length - SHOWN_PROBLEMS })}`
                : ''}
            </Text>
          </View>
        ) : null}
        <Text variant="small" tone="muted">
          {ok.length > 0 ? t('studentImport.skipNote') : t('studentImport.nothingToImport')}
        </Text>
        {ok.length > 0 ? (
          <Button
            label={t('studentImport.import', { count: ok.length })}
            fullWidth
            onPress={() => void runImport(ok, phase.rows)}
          />
        ) : null}
        <Button
          label={t('studentImport.otherFile')}
          variant="ghost"
          fullWidth
          loading={check.isPending}
          onPress={() => {
            setError(null);
            check.mutate();
          }}
        />
        {error ? (
          <Text tone="error" accessibilityRole="alert">
            {error}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View className="gap-3.5">
      <View className="gap-2 rounded-card border border-default bg-surface p-4">
        <Text className="font-bold">{t('studentImport.templateTitle')}</Text>
        <Text variant="small" tone="muted">
          {t('studentImport.templateText')}
        </Text>
        <Button
          label={t('studentImport.templateButton')}
          icon={Download}
          size="sm"
          variant="outline"
          loading={template.isPending}
          onPress={() =>
            template.mutate(undefined, {
              onError: (e) => toast.show(t(toAppError(e).messageKey), 'error'),
            })
          }
        />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('studentImport.uploadLabel')}
        aria-busy={check.isPending}
        disabled={check.isPending}
        onPress={() => {
          setError(null);
          check.mutate();
        }}
        style={{ borderWidth: 1.5, borderStyle: 'dashed' }}
        className="gap-2.5 items-center rounded-card border-strong bg-surface p-[28px] hover:bg-subtle"
      >
        <View className="h-10 w-10 items-center justify-center rounded-lg bg-accent-soft">
          <Icon icon={Upload} size={20} tone="accent" />
        </View>
        <Text className="text-center font-bold">{t('studentImport.uploadTitle')}</Text>
        <Text variant="small" tone="muted" className="text-center">
          {check.isPending
            ? t('studentImport.checking', { name: '' })
            : t('studentImport.uploadText')}
        </Text>
      </Pressable>
      {error ? (
        <Text tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
