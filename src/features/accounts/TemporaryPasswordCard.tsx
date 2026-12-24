import * as Clipboard from 'expo-clipboard';
import { Copy } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Text, useToast } from '@/components/ui';

/**
 * A new or reset temporary password, shown once (owner, 2026-12-10). The
 * app never stores it; the person sets their own at first sign-in.
 */
export function TemporaryPasswordCard({
  name,
  username,
  password,
  admissionNo,
  emailedTo,
  onDone,
  actions,
}: {
  name: string;
  username: string;
  password: string;
  admissionNo?: string | null;
  /** Where the login details were emailed (Unit 12), if anywhere. */
  emailedTo?: string | null;
  onDone: () => void;
  /** Buttons shown instead of Done, e.g. "View profile". */
  actions?: ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  return (
    <Card className="gap-3" accessibilityLiveRegion="polite">
      <Text variant="bodyStrong">{t('accounts.password.title', { name })}</Text>
      <Text>{t('accounts.password.username', { username })}</Text>
      {admissionNo ? <Text>{t('accounts.password.admissionNo', { admissionNo })}</Text> : null}
      <View className="rounded-md bg-subtle p-3">
        <Text
          selectable
          accessibilityLabel={t('accounts.password.a11y', {
            password: password.split('').join(' '),
          })}
          className="font-mono text-heading"
        >
          {password}
        </Text>
      </View>
      <Text variant="small" tone="secondary">
        {t('accounts.password.once', { name })}
      </Text>
      {emailedTo ? (
        <Text variant="small" tone="secondary">
          {t('accounts.password.emailed', { email: emailedTo })}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        <Button
          label={t('accounts.password.copy')}
          icon={Copy}
          variant="secondary"
          onPress={() => {
            void Clipboard.setStringAsync(password).then(() =>
              toast.show(t('accounts.password.copied')),
            );
          }}
        />
        {actions ?? <Button label={t('accounts.password.done')} variant="ghost" onPress={onDone} />}
      </View>
    </Card>
  );
}
