// A confirm dialog (unit M2): a bottom sheet on phones (canvas .sheet) and
// a centred card on tablet and desktop (canvas .dlg, 440 wide). Content
// and buttons come from the caller.
import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Heading, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useTheme } from '@/theme/ThemeProvider';

export interface DialogProps {
  visible: boolean;
  title: string;
  /** One or two sentences under the title. */
  body?: string;
  onClose: () => void;
  /** alertdialog for destructive or money choices. */
  alert?: boolean;
  /** Extra content between the text and the buttons (a field, chips). */
  children?: ReactNode;
  /** The buttons: Keep first, the act second. */
  actions: ReactNode;
  /** An icon tile above the title (wide only, canvas .dlg .ico). */
  icon?: ReactNode;
}

export function Dialog({
  visible,
  title,
  body,
  onClose,
  alert,
  children,
  actions,
  icon,
}: DialogProps) {
  const { t } = useTranslation();
  const { tokenStyle } = useTheme();
  const insets = useSafeAreaInsets();
  const phone = useBreakpoint() === 'phone';
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* A Modal is a portal on web, outside the themed root view. */}
      <View
        style={tokenStyle}
        className={cn('flex-1', phone ? 'justify-end' : 'items-center justify-center p-6')}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.dismiss')}
          onPress={onClose}
          className="absolute inset-0 bg-overlay"
        />
        <View
          role={alert ? 'alertdialog' : 'dialog'}
          aria-label={title}
          aria-modal
          style={phone ? { paddingBottom: Math.max(insets.bottom, 24) } : undefined}
          className={cn(
            'gap-3.5 bg-surface',
            phone
              ? 'pt-2.5 w-full rounded-t-sheet px-5'
              : 'w-full max-w-form rounded-3xl p-6 shadow-lg desktop:max-w-[440px]',
          )}
        >
          {phone ? (
            <View className="h-1.5 w-10 self-center rounded-full bg-subtle" aria-hidden />
          ) : null}
          {!phone && icon ? icon : null}
          <Heading variant="heading">{title}</Heading>
          {body ? (
            <Text variant="small" tone="secondary">
              {body}
            </Text>
          ) : null}
          {children}
          <View className={cn('flex-row gap-2', !phone && 'justify-end')}>{actions}</View>
        </View>
      </View>
    </Modal>
  );
}
