import { getClientConfig } from '@/lib/clientConfig';
import { centreCodeFromHost } from '@/stores/centre';

/**
 * On the web the product's own address shows the website; a centre's own
 * address ({code}.{app domain}) goes straight to its sign-in page.
 */
export function showsWebsite(): boolean {
  if (typeof window === 'undefined') return true;
  return centreCodeFromHost(window.location.hostname, getClientConfig().appDomain) === null;
}
