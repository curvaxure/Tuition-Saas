import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { ReactNode } from 'react';

/**
 * Full-screen frame for sign-in and the first-login gates (ui-context.md
 * "Gates"): no navigation, clear of the status bar and home indicator,
 * content centred, a card from tablet width up.
 */
export function AuthScreenLayout({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-base">
      <ScrollView
        contentContainerClassName="flex-grow items-center justify-center p-4"
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-form gap-6 tablet:rounded-2xl tablet:border tablet:border-default tablet:bg-surface tablet:p-8">
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
