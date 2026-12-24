import { Stack } from 'expo-router';

// The tab's first screen; its own pages open on top of it. Each page
// draws its own canvas top bar, so the stack draws none.
export const unstable_settings = { anchor: 'index' };

export default function ParentStackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
