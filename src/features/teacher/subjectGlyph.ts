import {
  Atom,
  BookMarked,
  BookOpen,
  Dna,
  FlaskConical,
  Globe,
  Languages,
  Monitor,
  Sigma,
  type LucideIcon,
} from 'lucide-react-native';

import type { SubjectKind } from '@/theme/subjects';

/** The main picture of each subject kind (the first of SubjectArt's three). */
export const SUBJECT_GLYPH: Record<SubjectKind, LucideIcon> = {
  maths: Sigma,
  physics: Atom,
  chemistry: FlaskConical,
  biology: Dna,
  science: FlaskConical,
  english: BookOpen,
  language: Languages,
  social: Globe,
  computer: Monitor,
  general: BookMarked,
};
