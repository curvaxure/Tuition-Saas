// Addresses of the public website (route group app/(site)/) and the pages it
// links to.
export const SITE_ROUTES = {
  home: '/',
  features: '/features',
  pricing: '/pricing',
  demo: '/demo',
  contact: '/contact',
  terms: '/terms',
  privacy: '/privacy',
  refund: '/refund',
  signIn: '/sign-in',
  signup: '/signup',
} as const;

export type SitePage = 'home' | 'features' | 'pricing' | 'demo' | 'contact' | 'legal';

export type LegalTab = 'terms' | 'privacy' | 'refund';
