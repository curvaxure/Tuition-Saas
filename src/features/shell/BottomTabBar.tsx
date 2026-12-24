import { TabTrigger } from 'expo-router/ui';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MORE_ITEM, type NavItem } from './navConfig';
import { NavButton } from './NavButton';

/** Phones: 4-5 tabs; "More" is shown as active for pages reached through it. */
export function BottomTabBar({ tabs, active }: { tabs: readonly NavItem[]; active?: NavItem }) {
  const insets = useSafeAreaInsets();
  const activeIsTab = active !== undefined && tabs.includes(active);

  return (
    <View
      accessibilityRole="tablist"
      style={{ paddingBottom: insets.bottom }}
      className="flex-row border-t border-default bg-surface"
    >
      {tabs.map((entry) => (
        <TabTrigger key={entry.name} name={entry.name} asChild>
          <NavButton
            item={entry}
            variant="tab"
            active={
              entry === active || (entry === MORE_ITEM && !activeIsTab && active !== undefined)
            }
          />
        </TabTrigger>
      ))}
    </View>
  );
}
