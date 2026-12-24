import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/components/ui';

interface PolicySectionItemProps {
  heading: string;
  body: string;
  initiallyOpen?: boolean;
}

/** One expandable section of the privacy policy. */
export const PolicySectionItem = memo(function PolicySectionItem({
  heading,
  body,
  initiallyOpen = false,
}: PolicySectionItemProps) {
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View className="border-b border-default">
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        onPress={() => setOpen((value) => !value)}
        className="min-h-12 flex-row items-center gap-3 py-2"
      >
        <Text variant="bodyStrong" className="flex-1">
          {heading}
        </Text>
        <Icon icon={open ? ChevronUp : ChevronDown} tone="secondary" />
      </Pressable>
      {open ? (
        <Text tone="secondary" className="pb-4">
          {body}
        </Text>
      ) : null}
    </View>
  );
});
