import { BookOpen, GraduationCap, PenLine, Sparkles } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

// The canvas sign-in header (design/canvas/Auth-SignIn.dc.html): a 280-high
// band with a big yellow blob, three floating line icons, the dark logo tile
// with a yellow cap and the centre's name under it.
export function BrandHero({ name, accent }: { name: string; accent?: string | null }) {
  const { colors } = useTheme();
  const ink = colors['--text-primary'];
  const yellow = accent ?? colors['--accent-primary'];
  return (
    <View className="relative h-[280px] w-full overflow-hidden" aria-hidden={false}>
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
        style={{ position: 'absolute', left: 36, top: 150, opacity: 0.9 }}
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
        style={{ position: 'absolute', right: 92, top: 176 }}
      >
        <Sparkles size={22} color={ink} strokeWidth={1.8} />
      </View>
      <View className="absolute left-0 right-0 top-[64px] items-center gap-3">
        <View
          className="h-19 w-[76px] items-center justify-center rounded-sheet bg-[#1C1A17]"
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
          className="text-center font-extrabold text-[22px] leading-[28px] tracking-[-0.3px]"
        >
          {name}
        </Text>
      </View>
    </View>
  );
}
