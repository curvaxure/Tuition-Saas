import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useTheme } from '@/theme/ThemeProvider';

import type { ReactNode } from 'react';

/**
 * The canvas bottom sheet (grab handle, title, rounded top) over a dim
 * layer; on tablet and desktop a centred dialog of the same content.
 */
export function ChatSheet({
  visible,
  onClose,
  title,
  subtitle,
  closeLabel,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Read by screen readers for the dim layer. */
  closeLabel: string;
  children: ReactNode;
}) {
  const phone = useBreakpoint() === 'phone';
  const insets = useSafeAreaInsets();
  const { tokenStyle } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* A Modal is a portal on web, outside the themed root view. */}
      <View style={tokenStyle} className="flex-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          className="absolute inset-0 bg-overlay"
        />
        <View
          accessibilityViewIsModal
          style={phone ? { paddingBottom: insets.bottom + 20 } : undefined}
          className={cn(
            'gap-4 bg-surface px-5',
            phone
              ? 'absolute bottom-0 left-0 right-0 max-h-[90%] rounded-t-sheet pt-2'
              : 'm-auto w-full max-w-form rounded-sheet py-6',
          )}
        >
          {phone ? (
            <View aria-hidden className="h-1 w-10 self-center rounded-full bg-subtle" />
          ) : null}
          <View className="gap-1">
            <Text variant="title" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text variant="small" tone="muted">
                {subtitle}
              </Text>
            ) : null}
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}
