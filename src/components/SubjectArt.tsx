import {
  Atom,
  BookMarked,
  BookOpen,
  Calculator,
  CodeXml,
  Compass,
  Cpu,
  Divide,
  Dna,
  Feather,
  FlaskConical,
  Globe,
  Landmark,
  Languages,
  Leaf,
  Lightbulb,
  Magnet,
  MessageSquareText,
  Microscope,
  Monitor,
  Orbit,
  PenLine,
  Pi,
  Ruler,
  Scroll,
  Sigma,
  Sprout,
  TestTubes,
  Triangle,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/lib/cn';
import { SUBJECT_INK, subjectColour, subjectKind, type SubjectKind } from '@/theme/subjects';

/** Three pictures per subject, drawn large and faint on its banner. */
const ART: Record<SubjectKind, [LucideIcon, LucideIcon, LucideIcon]> = {
  maths: [Sigma, Pi, Triangle],
  physics: [Atom, Magnet, Zap],
  chemistry: [FlaskConical, TestTubes, Atom],
  biology: [Dna, Leaf, Microscope],
  science: [FlaskConical, Orbit, Sprout],
  english: [BookOpen, Feather, PenLine],
  language: [Languages, MessageSquareText, Feather],
  social: [Globe, Landmark, Scroll],
  computer: [Monitor, CodeXml, Cpu],
  general: [BookMarked, Lightbulb, Ruler],
};

/** Extra small marks for maths: a compass, a ruler and a calculator. */
const MATHS_EXTRA: LucideIcon[] = [Compass, Divide, Calculator];

/**
 * The coloured banner of a subject, like a Google Classroom class card:
 * its colour, big faint drawings on the right and the name in white.
 * `size` "card" for the Classroom grid, "page" for the top of a subject.
 */
export function SubjectBanner({
  name,
  subtitle,
  size = 'card',
}: {
  name: string;
  subtitle?: string;
  size?: 'card' | 'page';
}) {
  const kind = subjectKind(name);
  const [big, middle, small] = ART[kind];
  const page = size === 'page';
  const extra = kind === 'maths' ? MATHS_EXTRA[name.length % MATHS_EXTRA.length] : undefined;
  return (
    <View
      className={cn('overflow-hidden', page ? 'min-h-24 rounded-2xl p-6' : 'h-24 p-4')}
      style={{ backgroundColor: subjectColour(name) }}
    >
      <View pointerEvents="none" aria-hidden className="absolute inset-0">
        <View
          className="absolute rounded-full"
          style={{
            width: page ? 220 : 140,
            height: page ? 220 : 140,
            right: page ? -40 : -36,
            top: page ? -90 : -60,
            backgroundColor: SUBJECT_INK,
            opacity: 0.08,
          }}
        />
        <View
          className="absolute rounded-full"
          style={{
            width: 64,
            height: 64,
            right: page ? 200 : 104,
            bottom: -28,
            backgroundColor: SUBJECT_INK,
            opacity: 0.06,
          }}
        />
        <View className="absolute" style={{ right: page ? 32 : 12, top: page ? 12 : 10 }}>
          <Art icon={big} size={page ? 88 : 60} opacity={0.3} />
        </View>
        <View className="absolute" style={{ right: page ? 140 : 76, bottom: page ? 10 : 8 }}>
          <Art icon={middle} size={page ? 44 : 30} opacity={0.24} />
        </View>
        <View className="absolute" style={{ right: page ? 120 : 64, top: page ? 14 : 10 }}>
          <Art icon={small} size={page ? 28 : 20} opacity={0.2} />
        </View>
        {extra && page ? (
          <View className="absolute" style={{ right: 230, top: 18 }}>
            <Art icon={extra} size={24} opacity={0.18} />
          </View>
        ) : null}
      </View>
      <View className={cn('gap-1', page ? 'max-w-reading' : 'pr-24')}>
        <RNText
          numberOfLines={page ? 2 : 1}
          className={page ? 'font-bold text-display' : 'font-semibold text-title'}
          style={{ color: SUBJECT_INK }}
        >
          {name}
        </RNText>
        {subtitle ? (
          <RNText numberOfLines={1} className="font-sans text-small" style={{ color: SUBJECT_INK }}>
            {subtitle}
          </RNText>
        ) : null}
      </View>
    </View>
  );
}

function Art({ icon: Glyph, size, opacity }: { icon: LucideIcon; size: number; opacity: number }) {
  return (
    <View style={{ opacity }}>
      <Glyph size={size} color={SUBJECT_INK} strokeWidth={1.5} />
    </View>
  );
}

/**
 * A Classroom-style card: the subject banner on top, then a line about what
 * is inside. Cards sit in a grid (one per row on phones).
 */
export function SubjectCard({
  name,
  subtitle,
  detail,
  onPress,
  accessibilityLabel,
}: {
  name: string;
  subtitle?: string;
  detail: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="w-full overflow-hidden rounded-2xl border border-default bg-surface hover:bg-subtle active:bg-subtle tablet:w-72"
    >
      <SubjectBanner name={name} subtitle={subtitle} />
      <View className="min-h-14 justify-center px-4 py-3">
        <Text variant="small" tone="secondary" numberOfLines={2}>
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

/** A small square in the subject's colour with its main picture, for lists. */
export function SubjectBadge({ name, muted = false }: { name: string; muted?: boolean }) {
  const [Glyph] = ART[subjectKind(name)];
  return (
    <View
      aria-hidden
      className={cn('h-10 w-10 items-center justify-center rounded-md', muted && 'opacity-50')}
      style={{ backgroundColor: subjectColour(name) }}
    >
      <Glyph size={20} color={SUBJECT_INK} strokeWidth={2} />
    </View>
  );
}

/** The subject's first drawing, for small coloured squares drawn elsewhere (office tables). */
export function subjectGlyph(name: string): LucideIcon {
  return ART[subjectKind(name)][0];
}
