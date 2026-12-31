import { Card } from '@/components/ui/Card';
import { FitText } from '@/components/ui/FitText';
import { Text } from '@/components/ui/Text';

import { Sparkline } from './Sparkline';

export interface StatChange {
  /** "▲ 12 vs Nov". */
  text: string;
  /** Whether the move is good news (colour); null = neutral. */
  good: boolean | null;
}

/**
 * One headline number with its change vs the previous period and a small
 * trend line. The value and the change are always in words; the colour
 * only repeats them.
 */
export function StatCard({
  label,
  value,
  sub,
  change = null,
  trend = [],
}: {
  label: string;
  value: string;
  sub?: string;
  change?: StatChange | null;
  trend?: (number | null)[];
}) {
  return (
    <Card className="min-w-0 flex-1 gap-1">
      <Text variant="small" tone="secondary">
        {label}
      </Text>
      <FitText variant="display" maxSize={28}>
        {value}
      </FitText>
      {change ? (
        <Text
          variant="caption"
          tone={change.good === null ? 'secondary' : change.good ? 'success' : 'error'}
        >
          {change.text}
        </Text>
      ) : null}
      {sub ? (
        <Text variant="caption" tone="muted">
          {sub}
        </Text>
      ) : null}
      {trend.filter((point) => point !== null).length > 1 ? <Sparkline values={trend} /> : null}
    </Card>
  );
}
