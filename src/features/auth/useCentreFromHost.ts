import { useEffect } from 'react';
import { Platform } from 'react-native';

import { getClientConfig } from '@/lib/clientConfig';
import { lookupCentre } from '@/services/centreApi';
import { centreCodeFromHost, useCentre } from '@/stores/centre';

/**
 * On the web, a centre's own address ({code}.{app domain}) picks the centre,
 * so its people never type the code (SaaS, unit S03).
 */
export function useCentreFromHost(): void {
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const code = centreCodeFromHost(window.location.hostname, getClientConfig().appDomain);
    if (!code || useCentre.getState().centre?.code === code) return;
    lookupCentre(code)
      .then((found) => {
        if (found) useCentre.getState().setCentre(found);
      })
      .catch(() => undefined);
  }, []);
}
