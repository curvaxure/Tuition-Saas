import { Stack } from 'expo-router';

// The list opens first when the More item is tapped; a notification opens
// a report on top of it.
export const unstable_settings = { anchor: 'index' };

export default function StaffChatReportsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
