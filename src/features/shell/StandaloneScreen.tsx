import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { TopBar } from './TopBar';

import type { ReactNode } from 'react';

/** Screens outside the role menu (settings, notifications): top bar with back. */
export function StandaloneScreen({ title, children }: { title: string; children: ReactNode }) {
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View className="flex-1 bg-base">
      <TopBar title={title} onBack={goBack} insetTop />
      <ScrollView contentContainerClassName="w-full max-w-content self-center gap-6 p-4 tablet:p-6">
        {children}
      </ScrollView>
    </View>
  );
}
