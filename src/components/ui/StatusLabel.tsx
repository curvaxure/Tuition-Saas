import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icon } from './Icon';
import { STATUS_STYLES, type Status } from './statusStyles';
import { Text } from './Text';

export interface StatusLabelProps {
  status: Status;
  /** Overrides the word, e.g. "Graded 18/20"; colour and icon still come from status. */
  label?: string;
}

/**
 * Style B: icon + coloured word, no background. The only way to show a
 * status. Canvas .st: 16 px icon, 6 gap, 14/18 semibold word.
 */
export function StatusLabel({ status, label }: StatusLabelProps) {
  const { t } = useTranslation();
  const { tone, icon } = STATUS_STYLES[status];
  const word = label ?? t(`status.${status}`);
  return (
    <View accessible accessibilityLabel={word} className="flex-row items-center gap-1.5">
      <Icon icon={icon} size={16} tone={tone} />
      <Text variant="label" tone={tone} numberOfLines={1}>
        {word}
      </Text>
    </View>
  );
}
