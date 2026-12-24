import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The centre this device signs in to (SaaS, unit S03). One shared app
 * serves every centre: the person types their centre's code once (or the
 * web address {code}.{app domain} picks it), and the sign-in page shows that
 * centre's name and colour. Usernames are unique within a centre only.
 */
export interface CentreSummary {
  code: string;
  name: string;
  brandPrimary: string | null;
  brandAccent: string | null;
  status: string;
}

interface CentreState {
  centre: CentreSummary | null;
  setCentre: (centre: CentreSummary) => void;
  clearCentre: () => void;
}

export const useCentre = create<CentreState>()(
  persist(
    (set) => ({
      centre: null,
      setCentre: (centre) => set({ centre }),
      clearCentre: () => set({ centre: null }),
    }),
    { name: 'centre', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

/** The centre code in a web address like {code}.{appDomain}, or null. */
export function centreCodeFromHost(hostname: string, appDomain: string): string | null {
  const host = hostname.toLowerCase();
  const suffix = `.${appDomain.toLowerCase()}`;
  if (!host.endsWith(suffix)) return null;
  const code = host.slice(0, -suffix.length);
  if (!/^[a-z0-9][a-z0-9-]{2,29}$/.test(code) || ['www', 'app'].includes(code)) return null;
  return code;
}
