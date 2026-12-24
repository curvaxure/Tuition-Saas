import { Stack } from 'expo-router';

// The day's board is the first screen; a lecture's sheet opens on top.
// The shell's top bar is the header, so the stack draws none.
export const unstable_settings = { anchor: 'index' };

export default function StaffAttendanceLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
