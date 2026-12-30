import { StyleSheet, View } from 'react-native';
import Animated, { css } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { EASE_OUT, enter, usePalette, useStill } from '@/components/welcome/motion';

const slide = css.keyframes({
  from: { opacity: 0, transform: [{ translateX: -16 }, { translateY: 6 }, { rotate: '-6deg' }] },
  to: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }] },
});

// A small admission ticket and popcorn. The answers are always native text below the art.
export function CinemaArt({ compact }: { compact: boolean }) {
  const still = useStill();
  const { bolt } = usePalette();
  return (
    <View pointerEvents="none" aria-hidden
      style={{ width: compact ? 96 : 222, maxWidth: '100%', aspectRatio: 220 / 116 }}>
      <Svg viewBox="0 0 220 116">
        <Ellipse cx="110" cy="102" rx="72" ry="5" fill={bolt} opacity={0.09} />
        <Path d="M12 75Q42 2 117 21T208 71" stroke={bolt} strokeWidth="1.5" strokeDasharray="2 5" opacity={0.28} fill="none" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, !still && {
        animationName: slide, animationDelay: 80, animationDuration: 520, animationTimingFunction: EASE_OUT, animationFillMode: 'both',
      }]}>
        <Svg viewBox="0 0 220 116">
          <Defs>
            <LinearGradient id="ticket" x2="0.85" y2="1">
              <Stop stopColor="#5EABFF" /><Stop offset="0.54" stopColor="#1853FC" /><Stop offset="1" stopColor="#1231B9" />
            </LinearGradient>
          </Defs>
          <G transform="translate(85 53) rotate(13)">
            <Path d="M-51 -31H51Q57 -31 57 -25V-8A8 8 0 0 0 57 8V25Q57 31 51 31H-51Q-57 31 -57 25V8A8 8 0 0 0 -57 -8V-25Q-57 -31 -51 -31Z"
              fill="url(#ticket)" stroke="#1641BD" strokeWidth="1" />
            <Rect x="-43" y="-24" width="64" height="48" rx="4" fill="none" stroke="#BAD8FF" strokeWidth="1.5" />
            <Path d="M30 -30V30" stroke="#BFDAFF" strokeDasharray="3 4" strokeWidth="2" />
            <Path d="M-16 -12Q-19 -14 -19 -10V10Q-19 14 -16 12L2 2Q5 0 2 -2Z" fill="#FFFFFF" />
            <Path d="M39 -20H46M39 -14H46M39 -8H46M39 8H46M39 14H46M39 20H46" stroke="#C9E2FF" strokeWidth="2" />
          </G>
        </Svg>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, enter(still, 0, 420)]}>
        <Svg viewBox="0 0 220 116">
          <Defs>
            <LinearGradient id="carton" x2="1" y2="0">
              <Stop stopColor="#C6DEFF" /><Stop offset="0.38" stopColor="#FFFFFF" /><Stop offset="1" stopColor="#9BBFFF" />
            </LinearGradient>
            <LinearGradient id="corn" x2="0.2" y2="1">
              <Stop stopColor="#FFF8D6" /><Stop offset="1" stopColor="#FFBD40" />
            </LinearGradient>
          </Defs>
          <G transform="translate(147 70) rotate(-10)">
            <Path d="M-32 -24Q0 -32 32 -24L21 26H-21Z" fill="#183EAF" />
            {[[0, -37], [-16, -33], [15, -33], [24, -23], [-23, -22], [-7, -24], [9, -23]].map(([x, y]) => (
              <G key={x} transform={'translate(' + x + ' ' + y + ')'}>
                <Path d="M-10 3Q-14 -4 -7 -6Q-5 -14 3 -10Q10 -12 10 -4Q16 3 8 7Q5 12 -1 8Q-9 12 -10 3Z"
                  fill="url(#corn)" stroke="#ECA133" strokeWidth="1" />
                <Path d="M-4 -1Q0 -6 3 -2" stroke="#EEAA36" strokeWidth="1.7" strokeLinecap="round" fill="none" />
              </G>
            ))}
            <Path d="M-32 -19Q0 -13 32 -19L23 28Q0 34 -23 28Z" fill="url(#carton)" stroke="#729DF8" />
            <Path d="M-31 -18L-21 -17L-15 29L-23 27Z M-13 -16L-4 -16L-3 30H-10Z M5 -16L14 -16L10 30H3Z M22 -17L31 -18L23 27L16 29Z"
              fill="#164EEC" />
            <Path d="M-32 -19Q0 -13 32 -19" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" fill="none" />
          </G>
          <Path d="M55 8Q56 17 64 18Q56 19 55 28Q54 19 46 18Q54 17 55 8ZM190 35Q191 42 198 43Q191 44 190 51Q189 44 182 43Q189 42 190 35Z" fill="#FFB120" />
          <Circle cx="33" cy="81" r="3" fill="#6BA8FF" />
        </Svg>
      </Animated.View>
    </View>
  );
}
