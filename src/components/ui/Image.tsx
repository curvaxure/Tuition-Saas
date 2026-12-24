import { Image as ExpoImage } from 'expo-image';
import { cssInterop } from 'nativewind';

// expo-image with NativeWind classes (size and radius from the tokens).
cssInterop(ExpoImage, { className: 'style' });

export const Image = ExpoImage;
