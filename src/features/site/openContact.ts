import { router } from 'expo-router';
import { Linking } from 'react-native';

import { getClientConfig } from '@/lib/clientConfig';

import { SITE_ROUTES } from './routes';
import { showsWebsite } from './showLanding';

/**
 * "Talk to us": the website's contact page. Where this app shows the website
 * (the product's own web address) it opens in place, so it works before the
 * owner sets the real domain; in the apps and on a centre's own address it
 * opens the website's contact page in the browser.
 */
export function openContactPage(): void {
  if (showsWebsite()) {
    router.push(SITE_ROUTES.contact);
    return;
  }
  void Linking.openURL(`https://${getClientConfig().appDomain}${SITE_ROUTES.contact}`);
}
