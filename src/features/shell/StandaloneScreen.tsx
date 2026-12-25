import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { useBreakpoint } from '@/lib/useBreakpoint';

import { TopBar } from './TopBar';

import type { ReactNode } from 'react';

interface StandaloneScreenProps {
  title: string;
  /** A line under the title (canvas .top .sub, e.g. "3 unread"). */
  subtitle?: string;
  /** Controls in the top bar before the bell (canvas: "Mark all read"). */
  headerRight?: ReactNode;
  children: ReactNode;
}

/** Screens outside the role menu (settings, notifications): top bar with back. */
export function StandaloneScreen({
  title,
  subtitle,
  headerRight,
  children,
}: StandaloneScreenProps) {
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // Canvas X-Notifications, X-Settings: phones show back, title and the
  // page's own control, no bell or avatar (the title needs the room).
  const phone = useBreakpoint() === 'phone';
  return (
    <View className="flex-1 bg-base">
      <TopBar
        title={title}
        subtitle={subtitle}
        onBack={goBack}
        right={headerRight}
        hideBell={phone}
        hideAvatar={phone}
        insetTop
      />
      {/* Canvas .scroll: 8 top, 16 sides, 28 bottom, 12 between blocks. */}
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-3 px-4 pb-7 pt-2 tablet:px-8 tablet:pt-4">
        {children}
      </ScrollView>
    </View>
  );
}
