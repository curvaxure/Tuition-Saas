// The single Supabase client. Only src/services/ may import this file or
// @supabase/supabase-js (architecture.md, invariant 3).
import { createClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database.types';

import { refreshWhileActive, sessionStorage } from './sessionStorage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY is missing. Copy .env.example to .env.',
  );
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    storage: sessionStorage,
    autoRefreshToken: true,
    persistSession: true,
    // No OAuth or magic links: sessions never arrive in the URL.
    detectSessionInUrl: false,
  },
});

refreshWhileActive(supabase);
