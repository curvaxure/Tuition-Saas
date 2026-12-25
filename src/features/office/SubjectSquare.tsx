import { createElement } from 'react';
import { View } from 'react-native';

import { subjectGlyph } from '@/components/SubjectArt';
import { cn } from '@/lib/cn';
import { SUBJECT_INK, subjectColour } from '@/theme/subjects';

/**
 * Canvas .subj in office lists: the subject's colour with its drawing in
 * white; 36 (radius 12) in phone rows, 24 in web tables.
 */
export function SubjectSquare({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <View
      aria-hidden
      className={cn(
        'items-center justify-center',
        size === 'sm' ? 'h-6 w-6 rounded-md' : 'h-9 w-9 rounded-lg',
      )}
      style={{ backgroundColor: subjectColour(name) }}
    >
      {createElement(subjectGlyph(name), {
        size: size === 'sm' ? 12 : 17,
        color: SUBJECT_INK,
        strokeWidth: 2,
      })}
    </View>
  );
}
