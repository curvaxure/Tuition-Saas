// Web: plans are bought here, on Razorpay's hosted page in a new tab (no
// Razorpay script on our pages).
export const CAN_BUY_HERE = true;

export async function openPaymentPage(url: string): Promise<void> {
  window.open(url, '_blank', 'noopener');
  return Promise.resolve();
}
