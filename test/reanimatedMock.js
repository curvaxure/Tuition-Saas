// Minimal Reanimated stand-in for Jest. Reanimated 4.7's own mock loads the
// native initializer, which throws outside a device. Covers only the APIs
// the app uses; add more here when a component needs them.
const { View, Text, Image, ScrollView } = require('react-native');

const Animated = { View, Text, Image, ScrollView, createAnimatedComponent: (c) => c };

module.exports = {
  __esModule: true,
  default: Animated,
  ...Animated,
  useSharedValue: (value) => ({ value }),
  useAnimatedStyle: (updater) => updater(),
  useReducedMotion: () => false,
  withTiming: (value) => value,
  withRepeat: (value) => value,
  withSequence: (...values) => values[values.length - 1],
  cancelAnimation: () => undefined,
};
