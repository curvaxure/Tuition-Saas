import { Stack } from 'expo-router';

// Plan and billing is the first screen; Change plan, an invoice and the
// payment result open over it (the shell's top bar is the header).
export const unstable_settings = { anchor: 'index' };

export default function StaffBillingLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
