import { router } from 'expo-router';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Heading, Icon, IconButton, IconTile, Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';

import type { ReactNode } from 'react';

interface AuthScreenLayoutProps {
  children: ReactNode;
  /** Buttons pinned to the bottom on phones (canvas .sticky); after the content on wide screens. */
  footer?: ReactNode;
  /** Shows the canvas back button (.back) at the top. */
  onBack?: () => void;
  /** Top bar title next to the back button (canvas Auth-AddChild). */
  title?: string;
  /** Wide screens: the card width, form 400 (default) or panel 640 (canvas W-Consent). */
  width?: 'form' | 'panel';
}

/**
 * Full-screen frame for the sign-in pages and the first-login gates
 * (ui-context.md "Gates"): no navigation. Phones follow the canvas auth
 * boards (Auth-ChangePassword, Auth-Forgot, Auth-Reset, Auth-AddChild):
 * content from the top with 24 side padding and 18 between blocks (40 on
 * top without a back button), buttons in a sticky footer. Tablet and
 * desktop (canvas W-Consent): the same content in a centred white card
 * (400 px, or 640) with a soft shadow on the warm-grey page.
 */
export function AuthScreenLayout({
  children,
  footer,
  onBack,
  title,
  width = 'form',
}: AuthScreenLayoutProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const phone = useBreakpoint() === 'phone';
  const top = onBack ? (
    <View className={cn('flex-row items-center gap-2.5', phone ? 'pb-2 pl-4 pr-4 pt-3.5' : '')}>
      <IconButton
        icon={ChevronLeft}
        size={22}
        accessibilityLabel={t('shell.back')}
        onPress={onBack}
        className="-ml-2"
      />
      {title ? (
        <Heading numberOfLines={1} className="flex-1">
          {title}
        </Heading>
      ) : null}
    </View>
  ) : null;

  if (phone) {
    return (
      <KeyboardAvoidingView
        behavior="padding"
        className="flex-1 bg-base"
        style={{ paddingTop: insets.top }}
      >
        {top}
        <ScrollView
          className="flex-1"
          contentContainerClassName={cn('flex-grow gap-4.5 px-6 pb-6', onBack ? 'pt-2' : 'pt-10')}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer ? (
          <View
            className="gap-1.5 border-t border-default bg-surface px-4 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 18) }}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-subtle">
      <ScrollView
        contentContainerClassName="flex-grow items-center justify-center p-6"
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          className={cn(
            'w-full gap-4 rounded-card bg-surface p-8 shadow-lg',
            width === 'panel' ? 'max-w-panel' : 'max-w-form',
          )}
        >
          {top}
          {children}
          {footer ? <View className="gap-1.5 pt-1">{footer}</View> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/**
 * The head of an auth page (canvas): a 64 px yellow-tint tile (radius 20),
 * the 28/34 display title and a 15 px muted line under it.
 */
export function AuthHeader({
  icon,
  title,
  intro,
}: {
  icon: LucideIcon;
  title: string;
  intro?: ReactNode;
}) {
  return (
    <View className="gap-4.5">
      <IconTile icon={icon} tone="y" size="lg" />
      <View className="gap-1.5">
        <Heading variant="display">{title}</Heading>
        {intro ? <Text tone="muted">{intro}</Text> : null}
      </View>
    </View>
  );
}

/**
 * A finished step (canvas "Check your email", "Password changed"): a 96 px
 * yellow circle with the icon, the display title and a line, centred.
 */
export function AuthResult({
  icon,
  title,
  message,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
}) {
  return (
    <View className="items-center gap-4.5 pt-14" accessibilityLiveRegion="polite">
      <View aria-hidden className="h-24 w-24 items-center justify-center rounded-full bg-accent">
        <Icon icon={icon} size={44} tone="onAccent" />
      </View>
      <View className="items-center gap-2">
        <Heading variant="display" className="text-center">
          {title}
        </Heading>
        <Text tone="muted" className="text-center">
          {message}
        </Text>
      </View>
    </View>
  );
}

/** Back from an auth page: the previous page, or sign in. */
export function authBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/sign-in');
}
