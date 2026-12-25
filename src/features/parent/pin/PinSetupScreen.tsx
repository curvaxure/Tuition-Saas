import { router, useLocalSearchParams } from 'expo-router';
import { KeyRound } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, useToast } from '@/components/ui';
import { useSession } from '@/features/auth/SessionProvider';
import { isPin, setPin } from '@/services/parentPin';

import { ParentFrame } from '../ParentFrame';
import { Body, IconTile } from '../parts';
import { PinPad } from './PinPad';
import { usePinOnThisPhone } from './usePin';

/**
 * The parent sets (or changes) the 4-digit PIN that a child must type to
 * switch to the parent's login on this phone. Typed twice. `next=add-child`
 * goes on to add a child's login; `first=1` comes right after the parent's
 * login was added on a child's phone.
 */
export function PinSetupScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const params = useLocalSearchParams<{ next?: string; first?: string }>();
  const { state } = useSession();
  const pin = usePinOnThisPhone();
  const [first, setFirst] = useState<string | null>(null);
  const [value, setValue] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const parentId = state.status === 'signedIn' ? state.user.userId : '';

  const onChange = (next: string) => {
    setMismatch(false);
    setValue(next);
    if (!isPin(next)) return;
    if (first === null) {
      setFirst(next);
      setValue('');
      return;
    }
    if (next !== first) {
      setMismatch(true);
      setFirst(null);
      setValue('');
      return;
    }
    void setPin(parentId, next).then(() => {
      pin.refresh();
      toast.show(t('parent.pin.saved'), 'success');
      if (params.next === 'add-child') router.replace('/add-child');
      else router.replace('/parent/me');
    });
  };

  return (
    <ParentFrame title={t('parent.pin.title')} back="/parent/me" bell={false} sub={() => undefined}>
      {() => (
        <Body>
          <View className="items-center gap-3 pt-4">
            <IconTile icon={KeyRound} tone="y" />
            <Text accessibilityRole="header" className="text-center font-bold text-title">
              {first === null ? t('parent.pin.choose') : t('parent.pin.again')}
            </Text>
            <Text tone="muted" className="text-center">
              {params.first === '1' ? t('parent.pin.firstHelp') : t('parent.pin.help')}
            </Text>
            {mismatch ? (
              <Text variant="small" tone="error">
                {t('parent.pin.mismatch')}
              </Text>
            ) : null}
          </View>
          <View className="pt-6">
            <PinPad value={value} onChange={onChange} error={mismatch} />
          </View>
        </Body>
      )}
    </ParentFrame>
  );
}
