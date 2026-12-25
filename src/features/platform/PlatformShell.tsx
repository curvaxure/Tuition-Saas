// The platform owner console frame (canvas W-P-* side nav, 248 wide):
// brand tile, "Platform" group, "Public" group, Sign out at the bottom.
// Phones get the same items in a row under a top bar.
import { router, Slot, usePathname } from 'expo-router';
import { GraduationCap, LogOut, type LucideIcon } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Text } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import {
  activeItem,
  platformItemsFor,
  PLATFORM_WEBSITE_ICON,
  type NavItem,
} from '@/features/shell/navConfig';
import { getClientConfig } from '@/lib/clientConfig';
import { cn } from '@/lib/cn';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { PlatformRole } from '@/services/api';

function NavRow({
  label,
  icon,
  active,
  onPress,
}: {
  label: string;
  icon: LucideIcon;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      aria-current={active ? 'page' : undefined}
      onPress={onPress}
      className={cn(
        'min-h-[44px] flex-row items-center gap-3 rounded-lg px-3',
        active ? 'bg-accent' : 'hover:bg-subtle active:bg-subtle',
      )}
    >
      <Icon icon={icon} size={20} tone={active ? 'onAccent' : 'secondary'} />
      <Text
        tone={active ? 'onAccent' : 'secondary'}
        className="font-semibold text-[14px]"
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function GroupLabel({ children }: { children: string }) {
  return (
    <Text
      tone="muted"
      className="px-3 pb-1 pt-3.5 font-bold text-[11px] uppercase tracking-[0.6px]"
    >
      {children}
    </Text>
  );
}

export function BrandTile() {
  return (
    <View className="h-10 w-10 items-center justify-center rounded-lg bg-ink" aria-hidden>
      <Icon icon={GraduationCap} size={20} tone="inverse" />
    </View>
  );
}

const openWebsite = () => void Linking.openURL(`https://${getClientConfig().appDomain}`);

export function PlatformShell({ role }: { role: PlatformRole }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const phone = useBreakpoint() === 'phone';
  const { signOut } = useSession();
  const items = platformItemsFor(role);
  const active = activeItem(pathname, items);
  const go = (entry: NavItem) => router.navigate(entry.href as never);
  const roleName = t(`platform.roles.${role}`);

  if (phone) {
    return (
      <View className="flex-1 bg-base" style={{ paddingTop: insets.top }}>
        <View className="gap-2.5 flex-row items-center px-4 pb-2 pt-3">
          <BrandTile />
          <View className="flex-1">
            <Text className="font-bold">{t('saas.brandName')}</Text>
            <Text variant="caption" tone="muted">
              {roleName}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('platform.signOut')}
            onPress={() => void signOut()}
            className="h-11 w-11 items-center justify-center rounded-xl"
          >
            <Icon icon={LogOut} size={20} tone="secondary" />
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="grow-0 border-b border-default"
          contentContainerClassName="gap-1 px-3 pb-2"
        >
          {items.map((entry) => (
            <NavRow
              key={entry.name}
              label={t(`nav.${entry.label}`)}
              icon={entry.icon}
              active={entry === active}
              onPress={() => go(entry)}
            />
          ))}
        </ScrollView>
        <View className="flex-1">
          <Slot />
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1 flex-row bg-base">
      <View
        accessibilityRole="menu"
        style={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }}
        className="w-[248px] gap-1 border-r border-default px-3.5"
      >
        <View className="gap-2.5 flex-row items-center px-1.5 pb-3.5">
          <BrandTile />
          <View className="flex-1">
            <Text className="font-bold text-[15px]" numberOfLines={1}>
              {t('saas.brandName')}
            </Text>
            <Text variant="caption" tone="muted">
              {roleName}
            </Text>
          </View>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="gap-1">
          <GroupLabel>{t('platform.groupPlatform')}</GroupLabel>
          {items.map((entry) => (
            <NavRow
              key={entry.name}
              label={t(`nav.${entry.label}`)}
              icon={entry.icon}
              active={entry === active}
              onPress={() => go(entry)}
            />
          ))}
          <GroupLabel>{t('platform.groupPublic')}</GroupLabel>
          <NavRow
            label={t('nav.website')}
            icon={PLATFORM_WEBSITE_ICON}
            active={false}
            onPress={openWebsite}
          />
        </ScrollView>
        <View className="mt-auto pt-3.5">
          <NavRow
            label={t('platform.signOut')}
            icon={LogOut}
            active={false}
            onPress={() => void signOut()}
          />
        </View>
      </View>
      <View className="flex-1">
        <Slot />
      </View>
    </View>
  );
}
