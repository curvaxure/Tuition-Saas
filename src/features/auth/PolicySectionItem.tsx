import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';

interface PolicySectionItemProps {
  heading: string;
  body: string;
  initiallyOpen?: boolean;
  /** Draws the hairline above (every row but the first). */
  divider?: boolean;
}

/**
 * One expandable section of the privacy policy: a row of the canvas
 * Auth-Consent card (12/16 padding, semibold title, chevron, 14 px body).
 */
export const PolicySectionItem = memo(function PolicySectionItem({
  heading,
  body,
  initiallyOpen = false,
  divider = false,
}: PolicySectionItemProps) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View className={cn('gap-1.5 px-4 py-3', divider && 'border-t border-default')}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        onPress={() => setOpen((value) => !value)}
        className="min-h-8 flex-row items-center gap-3"
      >
        <Text variant="bodyStrong" className="flex-1">
          {heading}
        </Text>
        <Icon icon={open ? ChevronUp : ChevronDown} tone="primary" />
      </Pressable>
      {open ? (
        <Text tone="muted" className="text-label">
          {body}
        </Text>
      ) : null}
    </View>
  );
});
