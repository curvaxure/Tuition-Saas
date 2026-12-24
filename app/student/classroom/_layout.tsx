import { Stack } from 'expo-router';

// The subject list is the first screen; a subject's page opens on top of
// it. The shell's top bar is the header, so the stack draws none.
export const unstable_settings = { anchor: 'index' };

export default function StudentClassroomLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
