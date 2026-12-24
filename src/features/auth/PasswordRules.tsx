import { Check, Circle } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon, Text } from '@/components/ui';

import { PASSWORD_RULES } from './changePasswordSchema';

interface PasswordRulesProps {
  value: string;
}

/**
 * Live checklist under the new-password field: each rule turns green
 * with a tick once the typed password meets it, and stays grey until then.
 */
export function PasswordRules({ value }: PasswordRulesProps) {
  const { t } = useTranslation();

  return (
    <View className="gap-1" accessibilityLabel={t('auth.passwordRulesTitle')}>
      {PASSWORD_RULES.map((rule) => {
        const met = rule.test(value);
        const label = t(rule.key);
        return (
          <View
            key={rule.key}
            className="flex-row items-center gap-2"
            accessible
            accessibilityLabel={t(met ? 'auth.ruleMet' : 'auth.ruleNotMet', { rule: label })}
          >
            <Icon icon={met ? Check : Circle} size={16} tone={met ? 'success' : 'muted'} />
            <Text variant="small" tone={met ? 'success' : 'secondary'}>
              {label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
