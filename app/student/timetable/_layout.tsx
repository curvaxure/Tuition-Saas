import { Stack } from 'expo-router';

// The week is the first screen; lecture details open on top of it. The
// shell's top bar is the header, so the stack draws none.
export const unstable_settings = { anchor: 'index' };

export default function StudentTimetableLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
