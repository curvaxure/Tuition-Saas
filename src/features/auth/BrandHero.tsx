import { BookOpen, GraduationCap, PenLine, Sparkles } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from '@/components/ui';
import { inkOn } from '@/theme/contrast';
import { useTheme } from '@/theme/ThemeProvider';

// The canvas sign-in header (design/canvas/Auth-SignIn.dc.html): a 280-high
// band with a big yellow blob, three floating line icons, the dark logo tile
// with a yellow cap and the centre's name under it. The icons sit above the
// name's row and the name keeps clear of the sides, so a long name wraps
// instead of running under them (e2e RW-2, 360 and 390 px). Name and icons
// lie on the blob, so their ink is picked for the blob's colour, not the
// theme (white ink on the yellow in dark mode, e2e RW-1).
export function BrandHero({ name, accent }: { name: string; accent?: string | null }) {
  const { colors } = useTheme();
  const yellow = accent ?? colors['--accent-primary'];
  const ink = inkOn(yellow);
  return (
    <View className="relative h-hero w-full overflow-hidden" aria-hidden={false}>
      <View
        importantForAccessibility="no-hide-descendants"
        style={{
          position: 'absolute',
          width: 520,
          height: 400,
          left: '50%',
          marginLeft: -260,
          top: -150,
          backgroundColor: yellow,
          borderTopLeftRadius: 230,
          borderTopRightRadius: 300,
          borderBottomLeftRadius: 250,
          borderBottomRightRadius: 190,
          transform: [{ rotate: '6deg' }],
        }}
      />
      <View
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', left: 28, top: 96, opacity: 0.9 }}
      >
        <BookOpen size={30} color={ink} strokeWidth={1.8} />
      </View>
      <View
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', right: 44, top: 60 }}
      >
        <PenLine size={26} color={ink} strokeWidth={1.8} />
      </View>
      <View
        importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', right: 72, top: 112 }}
      >
        <Sparkles size={22} color={ink} strokeWidth={1.8} />
      </View>
      <View className="absolute left-0 right-0 top-16 items-center gap-3 px-8">
        <View
          className="h-19 w-19 items-center justify-center rounded-sheet bg-on-accent"
          style={{
            shadowColor: '#1C1A17',
            shadowOpacity: 0.25,
            shadowRadius: 15,
            shadowOffset: { width: 0, height: 14 },
            elevation: 8,
          }}
        >
          <GraduationCap size={40} color={yellow} strokeWidth={1.8} />
        </View>
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          className="text-center font-extrabold text-plan tracking-page"
          style={{ color: ink }}
        >
          {name}
        </Text>
      </View>
    </View>
  );
}
