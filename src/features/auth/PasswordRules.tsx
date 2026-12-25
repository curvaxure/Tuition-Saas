import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Icon, Text } from '@/components/ui';
import { cn } from '@/lib/cn';

import { PASSWORD_RULES } from './changePasswordSchema';

interface PasswordRulesProps {
  value: string;
}

/**
 * Live checklist under the new-password field (canvas Auth-ChangePassword):
 * a warm-grey card headed "Your password needs", one row per rule with a
 * 22 px round check (yellow with an ink edge and tick once met) and a
 * 14 px semibold label, green when met and muted until then.
 */
export function PasswordRules({ value }: PasswordRulesProps) {
  const { t } = useTranslation();

  return (
    <Card tone="subtle" accessibilityLabel={t('auth.passwordRulesTitle')}>
      <Text variant="caption" tone="secondary" className="font-bold">
        {t('auth.passwordRulesTitle')}
      </Text>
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
            <View
              className={cn(
                'h-5.5 w-5.5 items-center justify-center rounded-full border-2',
                met ? 'border-ink bg-accent' : 'border-strong bg-surface',
              )}
            >
              {met ? <Icon icon={Check} size={16} tone="onAccent" /> : null}
            </View>
            <Text variant="label" tone={met ? 'success' : 'muted'}>
              {label}
            </Text>
          </View>
        );
      })}
    </Card>
  );
}
