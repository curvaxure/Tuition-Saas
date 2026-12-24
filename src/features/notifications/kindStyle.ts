import {
  ArrowLeftRight,
  Bell,
  CalendarOff,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  IndianRupee,
  ListChecks,
  Megaphone,
  MessageCircleQuestion,
  ShieldCheck,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';

import type { IconTone } from '@/components/ui';

export interface KindStyle {
  icon: LucideIcon;
  tone: IconTone;
  /** Tinted circle behind the icon (Tailwind background token). */
  tint: string;
}

const style = (icon: LucideIcon, tone: IconTone, tint: string): KindStyle => ({ icon, tone, tint });

const MONEY_IN = style(IndianRupee, 'success', 'bg-success-soft');
const MONEY_DUE = style(IndianRupee, 'warning', 'bg-warning-soft');

/** Exact kinds first, then the kind's first word (fee_, leave_, exam_ ...). */
const BY_KIND: Record<string, KindStyle> = {
  fee_reminder: MONEY_DUE,
  late_fee: MONEY_DUE,
  fee_reversed: MONEY_IN,
  refund_recorded: MONEY_IN,
  pay_recorded: style(Wallet, 'success', 'bg-success-soft'),
  announcement_rejected: style(Megaphone, 'error', 'bg-error-soft'),
  report_card: style(GraduationCap, 'success', 'bg-success-soft'),
  problem_report: style(TriangleAlert, 'error', 'bg-error-soft'),
  data_request: style(ShieldCheck, 'info', 'bg-info-soft'),
  transfer: style(ArrowLeftRight, 'info', 'bg-info-soft'),
};

const BY_GROUP: Record<string, KindStyle> = {
  fee: MONEY_DUE,
  leave: style(CalendarOff, 'info', 'bg-info-soft'),
  teacher: style(CalendarOff, 'info', 'bg-info-soft'),
  assignment: style(ClipboardList, 'accent2', 'bg-accent2-soft'),
  quiz: style(ListChecks, 'accent2', 'bg-accent2-soft'),
  doubt: style(MessageCircleQuestion, 'accent', 'bg-accent-soft'),
  announcement: style(Megaphone, 'accent2', 'bg-accent2-soft'),
  exam: style(GraduationCap, 'success', 'bg-success-soft'),
  attendance: style(ClipboardCheck, 'warning', 'bg-warning-soft'),
};

const OTHER = style(Bell, 'secondary', 'bg-subtle');

/** Icon and colour for a notification kind, so the inbox reads at a glance. */
export function kindStyle(kind: string): KindStyle {
  return BY_KIND[kind] ?? BY_GROUP[kind.split('_')[0] ?? ''] ?? OTHER;
}
