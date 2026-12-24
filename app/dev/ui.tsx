import { Redirect } from 'expo-router';

import { UiGalleryScreen } from '@/features/dev/UiGalleryScreen';

// Hidden UI kit gallery, development builds only.
export default function UiGalleryRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <UiGalleryScreen />;
}
