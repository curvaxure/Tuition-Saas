// Native: plans are bought on the website (no in-app purchase), so the
// Change plan screen shows "Open the website" in place of the pay button.
import * as WebBrowser from 'expo-web-browser';

export const CAN_BUY_HERE = false;

/** Razorpay's page in the in-app browser ("Keep my plan" mandates). */
export async function openPaymentPage(url: string): Promise<void> {
  await WebBrowser.openBrowserAsync(url);
}
