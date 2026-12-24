import { Stack } from 'expo-router';

// The list is the first screen: without this, native opened whichever
// screen came first (the admission form) when the tab was tapped.
export const unstable_settings = { anchor: 'index' };

// List, profile and admission share the Students tab; the shell's top bar
// is the header, so the stack draws none.
export default function StaffStudentsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
