import { ListFilter } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Icon, Menu, Text, useMenuAnchor } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

/**
 * Narrows a list: a button beside the page tabs or the search box that opens
 * a menu of choices. Icon only on phones; tinted while a choice other than
 * the one the list opens on is picked. Built for Fees dues, then used on
 * every list screen so filters never wrap onto extra lines.
 */
export function FilterButton<T extends string>({
  title,
  options,
  value,
  onChange,
  resting,
}: {
  /** Menu heading, e.g. "Show". */
  title: string;
  /** The first option is the unfiltered one ("All"). */
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** The choice the list opens on, when it is not the first; not tinted. */
  resting?: T;
}) {
  const { t } = useTranslation();
  const phone = useBreakpoint() === 'phone';
  const [open, setOpen] = useState(false);
  const { ref, anchor, measure } = useMenuAnchor();
  const current = options.find((option) => option.value === value) ?? options[0];
  const filtered = current !== undefined && current.value !== (resting ?? options[0]?.value);
  const tone = filtered ? 'primary' : 'secondary';

  return (
    <View ref={ref} collapsable={false}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.filter', { value: current?.label ?? '' })}
        onPress={() => {
          measure();
          setOpen(true);
        }}
        className={cn(
          'min-h-12 min-w-12 flex-row items-center justify-center gap-2 rounded-md border px-3',
          filtered
            ? 'border-accent bg-accent-soft'
            : 'border-default bg-surface hover:bg-subtle active:bg-subtle',
        )}
      >
        <Icon icon={ListFilter} size={20} tone={tone} />
        {phone ? null : (
          <Text variant="small" tone={tone} numberOfLines={1}>
            {current?.label}
          </Text>
        )}
      </Pressable>
      <Menu
        visible={open}
        onClose={() => setOpen(false)}
        anchor={anchor}
        title={title}
        items={options.map((option) => ({
          key: option.value,
          label: option.label,
          selected: option.value === value,
          onPress: () => onChange(option.value),
        }))}
      />
    </View>
  );
}
