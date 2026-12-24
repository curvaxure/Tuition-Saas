import { router } from 'expo-router';
import { Check, LogOut, Smartphone, UserPlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { cn } from '@/lib/cn';
import { toAppError } from '@/lib/errors';
import { firstName } from '@/lib/names';
import { useBreakpoint } from '@/lib/useBreakpoint';
import type { Child } from '@/services/parentApi';
import { useParentChild } from '@/stores/parentChild';
import { useTheme } from '@/theme/ThemeProvider';

import { InitialsAvatar } from './parts';
import { usePinOnThisPhone } from './pin/usePin';

/** "Class 11 · Andheri": the child's class (or batch) and branch. */
export function childLine(child: Child): string {
  return [child.className ?? child.batchName, child.branchName].filter(Boolean).join(' · ');
}

/**
 * Canvas P-Children: the sheet that picks which child the parent screens
 * show ("Now viewing Diya"), adds a child's login to this phone, or signs
 * the parent out. A dialog on wide screens.
 */
export function ChildSwitchSheet({
  visible,
  onClose,
  kids,
  activeId,
}: {
  visible: boolean;
  onClose: () => void;
  kids: readonly Child[];
  activeId: string | null;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const phone = useBreakpoint() === 'phone';
  const { tokenStyle } = useTheme();
  const { signOut, otherAccounts, switchAccount } = useSession();
  const setChild = useParentChild((s) => s.setChild);
  const pin = usePinOnThisPhone();
  // Children's own logins on this phone (shared phone, M3).
  const onPhone = otherAccounts.filter((a) => a.role === 'student');

  const pick = (child: Child) => {
    setChild(child.studentId);
    onClose();
    toast.show(t('accounts.nowViewing', { name: firstName(child.fullName) }));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={tokenStyle} className="flex-1">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('parent.close')}
          onPress={onClose}
          className="absolute inset-0 bg-overlay"
        />
        <View
          accessibilityViewIsModal
          accessibilityLabel={t('accounts.switchChild')}
          style={phone ? { paddingBottom: insets.bottom + 24 } : undefined}
          className={cn(
            'gap-3.5 bg-surface px-5',
            phone
              ? 'absolute bottom-0 left-0 right-0 rounded-t-sheet pt-2'
              : 'm-auto w-full max-w-form rounded-sheet py-6',
          )}
        >
          {phone ? (
            <View aria-hidden className="h-1.5 w-10 self-center rounded-full bg-subtle" />
          ) : null}
          <Text accessibilityRole="header" className="font-semibold text-title text-primary">
            {t('accounts.switchChild')}
          </Text>
          <View className="overflow-hidden rounded-card border border-default">
            {kids.map((child, index) => {
              const on = child.studentId === activeId;
              return (
                <Pressable
                  key={child.studentId}
                  accessibilityRole="radio"
                  aria-checked={on}
                  accessibilityLabel={child.fullName}
                  onPress={() => pick(child)}
                  className={cn(
                    'min-h-14 flex-row items-center gap-3 px-4 py-3 hover:bg-subtle',
                    index > 0 && 'border-t border-default',
                  )}
                >
                  <InitialsAvatar name={child.fullName} soft={!on} />
                  <View className="min-w-0 flex-1">
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {firstName(child.fullName)}
                    </Text>
                    <Text variant="small" tone="muted" numberOfLines={1}>
                      {childLine(child)}
                    </Text>
                  </View>
                  {on ? <Icon icon={Check} size={20} /> : null}
                </Pressable>
              );
            })}
          </View>
          {onPhone.length > 0 ? (
            <View className="gap-2">
              <Text variant="caption" tone="muted" className="font-bold uppercase tracking-wide">
                {t('parent.phone.title')}
              </Text>
              {onPhone.map((account) => (
                <Button
                  key={account.userId}
                  label={t('parent.phone.open', { name: firstName(account.fullName) })}
                  icon={Smartphone}
                  variant="secondary"
                  fullWidth
                  onPress={() => {
                    onClose();
                    switchAccount(account.userId)
                      .then(() => {
                        toast.show(t('accounts.nowViewing', { name: firstName(account.fullName) }));
                        router.replace('/');
                      })
                      .catch((error: unknown) =>
                        toast.show(t(toAppError(error).messageKey), 'error'),
                      );
                  }}
                />
              ))}
            </View>
          ) : null}
          <Button
            label={t('accounts.addChild')}
            icon={UserPlus}
            variant="outline"
            fullWidth
            onPress={() => {
              onClose();
              // The PIN comes first, so the child cannot come back to this login (M3).
              router.push(pin.hasPin ? '/add-child' : '/parent/me/pin?next=add-child');
            }}
          />
          <Button
            label={t('parent.signOut')}
            icon={LogOut}
            variant="ghost"
            fullWidth
            onPress={() => {
              onClose();
              signOut().catch((error: unknown) =>
                toast.show(t(toAppError(error).messageKey), 'error'),
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}
