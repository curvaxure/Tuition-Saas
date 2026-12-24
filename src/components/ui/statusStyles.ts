import {
  CalendarClock,
  CalendarOff,
  Check,
  CircleAlert,
  Clock,
  type LucideIcon,
} from 'lucide-react-native';

import type { IconTone } from './Icon';
import type { TextTone } from './Text';

export type Status =
  | 'present'
  | 'paid'
  | 'approved'
  | 'marked'
  | 'absent'
  | 'rejected'
  | 'needsSubstitute'
  | 'late'
  | 'pending'
  | 'notYet'
  | 'notSubmitted'
  | 'onLeave'
  | 'cancelled'
  | 'upcoming';

interface StatusStyle {
  tone: IconTone & TextTone;
  icon: LucideIcon;
}

const success: StatusStyle = { tone: 'success', icon: Check };
const error: StatusStyle = { tone: 'error', icon: CircleAlert };
const waiting: StatusStyle = { tone: 'warning', icon: Clock };
const off: StatusStyle = { tone: 'muted', icon: CalendarOff };

/**
 * The only mapping from a status to its colour and icon: green done, red
 * needs action, amber waiting, blue coming up, grey off.
 */
export const STATUS_STYLES: Record<Status, StatusStyle> = {
  present: success,
  paid: success,
  approved: success,
  marked: success,
  absent: error,
  rejected: error,
  needsSubstitute: error,
  late: { tone: 'warning', icon: Clock },
  pending: waiting,
  notYet: waiting,
  notSubmitted: waiting,
  onLeave: off,
  cancelled: off,
  upcoming: { tone: 'info', icon: CalendarClock },
};
