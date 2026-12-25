import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { cn } from '@/lib/cn';
import { formatDate, isIsoDate, todayIst } from '@/lib/dates';

import { AppCalendar } from './AppCalendar';
import { Icon } from './Icon';
import { Popover, useMenuAnchor } from './Menu';
import { Text } from './Text';

/** Where the picker opens with no date yet: today, kept inside min-max. */
function startDate(min: string | undefined, max: string | undefined): string {
  const today = todayIst();
  if (min && today < min) return min;
  if (max && today > max) return max;
  return today;
}

export interface DateFieldProps {
  label: string;
  /** "YYYY-MM-DD", or '' when empty. */
  value: string;
  onChange: (value: string) => void;
  /** Shown when no date is picked yet. */
  placeholder?: string;
  hint?: string;
  error?: string;
  /** Earliest and latest dates allowed ("YYYY-MM-DD"). */
  min?: string;
  max?: string;
  disabled?: boolean;
  /** Kept for callers; the calendar closes on its own after a pick. */
  doneLabel?: string;
  className?: string;
}

/**
 * Date input: a field that opens a month calendar (react-native-calendars)
 * in a bottom sheet on phones and a dropdown under the field on wider
 * screens. Same on web, Android and iOS. Closes after a pick.
 */
export function DateField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  min,
  max,
  disabled = false,
  className,
}: DateFieldProps) {
  const [open, setOpen] = useState(false);
  const { ref, anchor, measure } = useMenuAnchor();
  const hasValue = isIsoDate(value);
  const shown = hasValue ? formatDate(value) : (placeholder ?? '');
  const current = hasValue ? value : startDate(min, max);

  return (
    <View className={cn('gap-1.5', className)}>
      <Text variant="label" tone="secondary">
        {label}
      </Text>
      <View ref={ref} collapsable={false}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${shown}`}
          accessibilityHint={hint}
          aria-disabled={disabled}
          aria-expanded={open}
          disabled={disabled}
          onPress={() => {
            measure();
            setOpen(true);
          }}
          // Canvas .input: 52 high, radius 14, 1.5 px border; ink while open.
          style={{ borderWidth: 1.5 }}
          className={cn(
            'min-h-13 flex-row items-center gap-2 rounded-xl bg-surface px-3.5',
            error ? 'border-error' : open ? 'border-ink' : 'border-strong',
            disabled && 'bg-subtle opacity-50',
          )}
        >
          <Text className="flex-1" tone={hasValue ? 'primary' : 'muted'}>
            {shown}
          </Text>
          <Icon icon={CalendarDays} tone="muted" />
        </Pressable>
      </View>
      <Popover
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        anchor={anchor}
        minWidth={320}
        padded
      >
        <AppCalendar
          testID="date-calendar"
          current={current}
          minDate={min}
          maxDate={max}
          markedDates={hasValue ? { [value]: { selected: true } } : undefined}
          onDayPress={(day) => {
            setOpen(false);
            onChange(day.dateString);
          }}
        />
      </Popover>
      {error ? (
        <Text variant="caption" tone="error" accessibilityRole="alert">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
