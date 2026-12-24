import 'i18next';

import type { resources } from '@/lib/i18n';

// Typed t(): unknown keys fail the typecheck.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: (typeof resources)['en'];
  }
}
