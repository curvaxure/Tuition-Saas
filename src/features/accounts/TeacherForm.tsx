// Layout and pickers of the Add teacher and Edit teacher forms (canvas
// A-AddTeacher, W-A-AddTeacher, A-EditTeacher, W-A-EditTeacher).
import { router } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Controller, type Control, type FieldValues, type Path } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Card, Chip, Heading, ListItem, Segmented, Text } from '@/components/ui';
import { Eyebrow } from '@/features/office';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { PayModel } from '@/services/accountsApi';

/** The canvas lists pay models hour, lecture, month. */
export const PAY_MODEL_ORDER: readonly PayModel[] = ['per_hour', 'per_lecture', 'fixed_monthly'];

/** A section: an eyebrow on phones, a titled card (gap 14) on wide screens. */
function Section({ title, children }: { title: string; children: ReactNode }) {
  const wide = useBreakpoint() !== 'phone';
  if (wide) {
    return (
      <Card className="gap-3.5">
        <Text accessibilityRole="header" variant="heading">
          {title}
        </Text>
        {children}
      </Card>
    );
  }
  return (
    <View className="gap-3">
      <Eyebrow>{title}</Eyebrow>
      {children}
    </View>
  );
}

/**
 * The form's frame. Phones: the title, the fields one under another
 * (details, then subjects and branches, then Teaches and Pay under their
 * eyebrows) and the buttons. Wide (canvas .md): Details, Subjects and
 * branches and Teaches on the left; Pay and the buttons in the 380 column.
 */
export function TeacherFormFrame({
  title,
  subtitle,
  details,
  teaching,
  teaches,
  pay,
  footer,
}: {
  title: string;
  subtitle?: string;
  details: ReactNode;
  teaching: ReactNode;
  teaches: ReactNode;
  pay: ReactNode;
  /** The error line and the buttons. */
  footer: ReactNode;
}) {
  const { t } = useTranslation();
  const wide = useBreakpoint() !== 'phone';
  const head = (
    <View className="gap-0.5">
      <Heading variant="heading">{title}</Heading>
      {subtitle ? (
        <Text variant="small" tone="muted">
          {subtitle}
        </Text>
      ) : null}
    </View>
  );

  if (!wide) {
    return (
      <View className="gap-3" accessibilityLabel={title}>
        {head}
        {details}
        {teaching}
        <Section title={t('accounts.teachers.form.teaches')}>{teaches}</Section>
        <Section title={t('accounts.teachers.pay')}>{pay}</Section>
        {footer}
      </View>
    );
  }
  return (
    <View className="gap-4" accessibilityLabel={title}>
      {head}
      <View className="flex-row items-start gap-4.5">
        <View className="min-w-0 flex-1 gap-4">
          <Section title={t('accounts.teachers.details')}>{details}</Section>
          <Section title={t('accounts.teachers.form.subjectsAndBranches')}>{teaching}</Section>
          <Section title={t('accounts.teachers.form.teaches')}>{teaches}</Section>
        </View>
        <View className="w-aside gap-4">
          <Section title={t('accounts.teachers.pay')}>{pay}</Section>
          {footer}
        </View>
      </View>
    </View>
  );
}

/**
 * Canvas "Assign a batch and subject" row: who teaches what is set per
 * batch in the timetable's Teachers tab, so the row opens it there.
 */
export function TeachesRow() {
  const { t } = useTranslation();
  return (
    <Card padded={false}>
      <ListItem
        icon={CalendarDays}
        iconTone="n"
        title={t('accounts.teachers.form.assign')}
        subtitle={t('accounts.teachers.form.assignHint')}
        onPress={() => router.push('/staff/timetable?section=teachers')}
      />
    </Card>
  );
}

/** Canvas field with a row of .fchip toggles (many may be on). */
export function FormChipPicks<T extends FieldValues>({
  control,
  name,
  label,
  options,
}: {
  control: Control<T>;
  name: Path<T>;
  label: string;
  options: readonly { value: string; label: string }[];
}) {
  const { t } = useTranslation();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const picked = (field.value as string[] | undefined) ?? [];
        const toggle = (value: string) =>
          field.onChange(
            options
              .map((option) => option.value)
              .filter((entry) =>
                entry === value ? !picked.includes(entry) : picked.includes(entry),
              ),
          );
        return (
          <View className="gap-1.5" accessibilityLabel={label}>
            <Text variant="label" tone="secondary">
              {label}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {options.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={picked.includes(option.value)}
                  onPress={() => toggle(option.value)}
                />
              ))}
            </View>
            {fieldState.error?.message ? (
              <Text variant="caption" tone="error" accessibilityRole="alert">
                {t(fieldState.error.message as never)}
              </Text>
            ) : null}
          </View>
        );
      }}
    />
  );
}

/**
 * The pay model: canvas .seg (Edit teacher, and wide screens), or on the
 * phone Add teacher board a card of radio rows with a line on each.
 */
export function PayModelPicker({
  value,
  onChange,
  rows = false,
}: {
  value: PayModel;
  onChange: (value: PayModel) => void;
  rows?: boolean;
}) {
  const { t } = useTranslation();
  const label = t('accounts.teachers.payModel');
  if (!rows) {
    return (
      <Segmented<PayModel>
        label={label}
        options={PAY_MODEL_ORDER.map((model) => ({
          value: model,
          label: t(`accounts.teachers.payModels.${model}`),
        }))}
        value={value}
        onChange={onChange}
      />
    );
  }
  return (
    <View className="gap-1.5">
      <Text variant="label" tone="secondary">
        {label}
      </Text>
      <Card padded={false} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {PAY_MODEL_ORDER.map((model, index) => {
          const selected = model === value;
          return (
            <Pressable
              key={model}
              accessibilityRole="radio"
              accessibilityLabel={t(`accounts.teachers.payModels.${model}`)}
              aria-checked={selected}
              onPress={() => onChange(model)}
              className={cn(
                'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle active:bg-subtle',
                index > 0 && 'border-t border-default',
              )}
            >
              {/* Canvas .radio: 22 circle, 2 px edge; on: ink edge and a 10 px dot. */}
              <View
                className={cn(
                  'h-5.5 w-5.5 items-center justify-center rounded-full border-2 bg-surface',
                  selected ? 'border-ink' : 'border-strong',
                )}
              >
                {selected ? <View className="h-2.5 w-2.5 rounded-full bg-ink" /> : null}
              </View>
              <View className="min-w-0 flex-1 gap-0.5">
                <Text variant="bodyStrong">{t(`accounts.teachers.payModels.${model}`)}</Text>
                <Text variant="small" tone="muted">
                  {t(`accounts.teachers.payHints.${model}`)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}
