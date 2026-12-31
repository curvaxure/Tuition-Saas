// List-and-editor building blocks (built for the setup screens, Unit 08;
// shared by accounts, Unit 11): section headers, in-place editor cards,
// chips, tick lists, loading/error wrapper and the page body.
import { Plus, SearchX, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import {
  Button,
  Card,
  Checkbox,
  EmptyState,
  ErrorState,
  Heading,
  SkeletonList,
  Text,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

/**
 * Heading row of a list, with its "Add" button. `extra` (a compact Select,
 * e.g. "All batches") sits just before the button on the same line.
 */
export function SectionHeader({
  title,
  actionLabel,
  onAction,
  pageTitle = false,
  extra,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  /** The title is the page's own: hidden on phones, where the top bar shows it. */
  pageTitle?: boolean;
  extra?: ReactNode;
}) {
  const phone = useBreakpoint() === 'phone' && pageTitle;
  const action = actionLabel && onAction;
  if (phone && !action && !extra) return null;
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-2">
      {phone ? <View className="flex-1" /> : <Heading>{title}</Heading>}
      {action || extra ? (
        <View className="flex-row items-center gap-2">
          {extra}
          {action ? (
            <Button label={actionLabel} icon={Plus} variant="secondary" onPress={onAction} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** An add / edit form shown in place above the list. */
export function EditorCard({
  title,
  children,
  onSave,
  onCancel,
  saving,
  errorMessage,
  saveLabel,
  saveIcon,
}: {
  title: string;
  children: ReactNode;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
  errorMessage?: string | null;
  /** Instead of "Save" (for example "Send request"). */
  saveLabel?: string;
  saveIcon?: LucideIcon;
}) {
  const { t } = useTranslation();
  return (
    <Card className="gap-4">
      <Text variant="bodyStrong">{title}</Text>
      {children}
      {errorMessage ? (
        <Text tone="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {errorMessage}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={saveLabel ?? t('setup.save')}
          icon={saveIcon}
          loading={saving}
          onPress={onSave}
        />
        <Button label={t('setup.cancel')} variant="ghost" disabled={saving} onPress={onCancel} />
      </View>
    </Card>
  );
}

/**
 * Chips to switch between parts of a page. They wrap on narrow screens, or
 * with `oneLine` stay on one line that slides sideways.
 */
export function ChoiceChips<T extends string>({
  label,
  options,
  value,
  onChange,
  oneLine = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  oneLine?: boolean;
}) {
  const chips = (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      className={cn('flex-row gap-2', !oneLine && 'flex-wrap')}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            aria-selected={selected}
            onPress={() => onChange(option.value)}
            // Canvas .fchip: 36 high (the touch area stays 48), round, --line2
            // edge, 14/18 semibold ink2; on: ink fill with white text.
            hitSlop={6}
            className={cn(
              'min-h-9 items-center justify-center rounded-full border px-3.5',
              selected
                ? 'border-ink bg-ink'
                : 'border-strong bg-surface hover:bg-subtle active:bg-subtle',
            )}
          >
            <Text variant="label" tone={selected ? 'onInk' : 'secondary'}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  if (!oneLine) return chips;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="shrink grow-0">
      {chips}
    </ScrollView>
  );
}

export interface PickOption {
  value: string;
  label: string;
  /** Options with the same group are listed together under it. */
  group?: string;
}

/**
 * "Apply to" list: tick branches or batches. Grouped options get a
 * checkbox for the whole group ("All of Class 9").
 */
export function PickList({
  label,
  options,
  selected,
  onChange,
  error,
  allLabel,
  groupLabel,
}: {
  label: string;
  options: readonly PickOption[];
  selected: readonly string[];
  onChange: (selected: string[]) => void;
  error?: string;
  /** Label of the "select all" checkbox. */
  allLabel: string;
  /** Label of a group's checkbox, e.g. (group) => `All of ${group}`. */
  groupLabel?: (group: string) => string;
}) {
  const set = new Set(selected);
  const toggle = (values: string[], on: boolean) => {
    const next = new Set(set);
    for (const value of values) {
      if (on) next.add(value);
      else next.delete(value);
    }
    onChange(options.map((option) => option.value).filter((value) => next.has(value)));
  };
  const allValues = options.map((option) => option.value);
  const groups = new Map<string, PickOption[]>();
  for (const option of options) {
    const key = option.group ?? '';
    groups.set(key, [...(groups.get(key) ?? []), option]);
  }

  return (
    <View className="gap-2" accessibilityLabel={label}>
      <Text variant="small" tone="secondary" className="font-semibold">
        {label}
      </Text>
      {options.length > 1 ? (
        <Checkbox
          label={allLabel}
          checked={allValues.every((value) => set.has(value))}
          onChange={(on) => toggle(allValues, on)}
        />
      ) : null}
      {[...groups.entries()].map(([group, entries]) => (
        <View key={group} className={cn('gap-1', group && 'rounded-md border border-default p-2')}>
          {group && groupLabel ? (
            <Checkbox
              label={groupLabel(group)}
              checked={entries.every((entry) => set.has(entry.value))}
              onChange={(on) =>
                toggle(
                  entries.map((entry) => entry.value),
                  on,
                )
              }
            />
          ) : null}
          <View className={cn('gap-1', group && 'pl-6')}>
            {entries.map((entry) => (
              <Checkbox
                key={entry.value}
                label={entry.label}
                checked={set.has(entry.value)}
                onChange={(on) => toggle([entry.value], on)}
              />
            ))}
          </View>
        </View>
      ))}
      {error ? (
        <Text variant="caption" tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** Skeleton while loading, error with retry, else the content. */
export function QueryView({
  pending,
  error,
  onRetry,
  gone = false,
  onBack,
  children,
}: {
  pending: boolean;
  error: boolean;
  onRetry: () => void;
  /**
   * The item was deleted, or the viewer can no longer see it (a moved
   * student, an old link): shown as that, with a way back, instead of
   * "Something went wrong" (R3L-3). Pass `isGone(query.error)`.
   */
  gone?: boolean;
  onBack?: () => void;
  children: ReactNode;
}) {
  if (pending) {
    return <SkeletonList />;
  }
  if (error && gone) return <GoneState onBack={onBack} />;
  if (error) return <ErrorState onRetry={onRetry} />;
  return <>{children}</>;
}

/** "This was deleted or you no longer have access", with a Back button. */
export function GoneState({ onBack }: { onBack?: () => void }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={SearchX}
      title={t('errors.goneTitle')}
      message={t('errors.goneOrNoAccess')}
      actionLabel={onBack ? t('shell.back') : undefined}
      onAction={onBack}
    />
  );
}

/** Page body for list-and-editor screens: scrolls, with the standard padding. */
export function PageBody({ children }: { children: ReactNode }) {
  return (
    <ScrollView contentContainerClassName="w-full max-w-content self-center gap-6 p-4 tablet:p-6">
      {children}
    </ScrollView>
  );
}
