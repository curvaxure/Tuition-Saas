import { TabTrigger } from 'expo-router/ui';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MORE_ITEM, type NavItem } from './navConfig';
import { NavButton } from './NavButton';

/**
 * Phones: 4-6 tabs; "More" is shown as active for pages reached through it.
 * Canvas .tabs: 8 padding (18 at the bottom, or the home-indicator inset if
 * larger), a hairline on top, the page colour behind.
 */
export function BottomTabBar({ tabs, active }: { tabs: readonly NavItem[]; active?: NavItem }) {
  const insets = useSafeAreaInsets();
  const activeIsTab = active !== undefined && tabs.includes(active);

  return (
    <View
      accessibilityRole="tablist"
      style={{ paddingBottom: Math.max(insets.bottom, 18) }}
      className="flex-row justify-around border-t border-default bg-base px-2 pt-2"
    >
      {tabs.map((entry) => (
        <TabTrigger key={entry.name} name={entry.name} asChild>
          <NavButton
            item={entry}
            variant="tab"
            dense={tabs.length > 5}
            active={
              entry === active || (entry === MORE_ITEM && !activeIsTab && active !== undefined)
            }
          />
        </TabTrigger>
      ))}
    </View>
  );
}
