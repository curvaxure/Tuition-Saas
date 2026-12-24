import { Stack } from 'expo-router';

// Me is the first screen; the student's own pages (My attendance) open on
// top of it. The shell's top bar is the header, so the stack draws none.
export const unstable_settings = { anchor: 'index' };

export default function StudentMeLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
