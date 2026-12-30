import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, {
  Easing, interpolate, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { cardPose, cardTiming, type Arrival } from '@/identity/cardMotion';
import { haptic } from '@/platform/haptics';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

type Finish = 'pearl' | 'silver' | 'blue' | 'matte';
type Touch = { onPressIn: () => void; onPressOut: () => void };

const finishes = {
  pearl: { paper: '#FFFFFF', tint: '#BCD8FA', shadow: 'rgba(27,38,64,0.18)' },
  silver: { paper: '#DFE7F5', tint: '#A8C6E5', shadow: 'rgba(20,40,90,0.24)' },
  blue: { paper: '#1646DE', tint: '#55E7FF', shadow: 'rgba(23,76,210,0.32)' },
  matte: { paper: '#DFE7F5', tint: 'transparent', shadow: 'rgba(27,38,64,0.16)' },
};

export const settle = Easing.out(Easing.cubic);

// One clock keeps the paper, its shadow, the glint and the badge in sync.
export function CardMotion({ arrival, hidden, finish, paper, sample, confirm, children }: {
  arrival: Arrival;
  hidden?: boolean;
  finish: Finish;
  paper: ReactNode;
  sample?: ReactNode;
  confirm?: boolean;
  children: (touch: Touch, badge: (content: ReactNode) => ReactNode) => ReactNode;
}) {
  const reduced = useReducedMotion();
  const still = reduced || !!hidden;
  // A re-render, a status change or revealing a hidden card must never replay its entrance.
  const [start] = useState(still ? 'still' : arrival);
  const first = start === 'first';
  const issued = first || start === 'issued';
  const { delay, duration, distance } = cardTiming(start);
  const [landed, setLanded] = useState(start === 'still');
  const confirmed = useRef(false);
  const clock = useSharedValue(start === 'still' ? 1 : 0);
  const pressure = useSharedValue(0);
  useEffect(() => {
    if (still) {
      clock.set(1);
      pressure.set(0);
    } else if (start !== 'still') {
      clock.set(withTiming(1, { duration: duration + delay, easing: Easing.linear }, finished => {
        if (finished) scheduleOnRN(setLanded, true);
      }));
    }
  }, [clock, pressure, still, start, duration, delay]);

  useEffect(() => {
    if (!confirm || confirmed.current || (!landed && !still)) return;
    confirmed.current = true;
    if (AppState.currentState === 'active') void haptic.success();
  }, [confirm, landed, still]);

  const touch = {
    onPressIn: () => { if (!still) pressure.set(withTiming(1, { duration: 90, easing: settle })); },
    onPressOut: () => { if (!still) pressure.set(withTiming(0, { duration: 250, easing: settle })); },
  };
  // Read shared values directly in each worklet so frame updates also reach the badge and reflection.
  const progress = useDerivedValue(() => Math.max(0, (clock.get() * (duration + delay) - delay) / duration));
  const pose = useDerivedValue(() => cardPose(progress.get(), pressure.get(), distance));
  const face = useAnimatedStyle(() => ({
    opacity: Math.min(1, progress.get() * (first ? 5 : 12)),
    transform: [{ translateY: pose.get().translateY }, { scale: pose.get().scale }],
  }));
  const shadow = useAnimatedStyle(() => ({
    opacity: pose.get().shadow,
    transform: [{ translateY: -3 * pressure.get() }],
  }));
  const sheen = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      opacity: interpolate(t, [0, 0.12, 0.46, 0.94, 1], [0, 0, 1, 0, 0]),
      transform: [{ translateX: `${t * 200 - 100}%` as const }],
    };
  });
  const seal = useAnimatedStyle(() => ({ opacity: interpolate(progress.get(), [0.64, 0.94], [0, 1], 'clamp') }));
  const retreat = useAnimatedStyle(() => {
    const t = Math.min(1, clock.get() * 2);
    return { opacity: 1 - t * t, transform: [{ scale: 1 - 0.055 * t }, { translateY: 7 * t }] };
  });
  const { paper: color, shadow: shade, tint } = finishes[finish];
  return (
    <View>
      {first && !still && !landed && <Animated.View pointerEvents="none" aria-hidden
        className="absolute inset-0 overflow-hidden rounded-3xl bg-white" style={retreat}>{sample}</Animated.View>}
      <Animated.View style={still ? undefined : face}>
        <Animated.View pointerEvents="none" aria-hidden className="absolute inset-0 rounded-3xl"
          style={[{ backgroundColor: color, boxShadow: '0px 1px 3px rgba(27,38,64,0.07), 0px 12px 26px -13px ' + shade }, !still && shadow]} />
        <View className="rounded-3xl" style={{ backgroundColor: color }}>
          {paper}
          {!still && !landed && finish !== 'matte' && (
            <View pointerEvents="none" aria-hidden style={StyleSheet.absoluteFill} className="overflow-hidden rounded-3xl">
              <Animated.View style={[StyleSheet.absoluteFill, sheen]}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="reflection" x1="0%" y1="35%" x2="100%" y2="65%">
                      <Stop offset="0" stopColor={tint} stopOpacity={0} />
                      <Stop offset="0.35" stopColor={tint} stopOpacity={0.14} />
                      <Stop offset="0.5" stopColor="white" stopOpacity={finish === 'blue' ? 0.12 : 0.48} />
                      <Stop offset="0.62" stopColor={tint} stopOpacity={0.18} />
                      <Stop offset="1" stopColor={tint} stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill="url(#reflection)" />
                </Svg>
              </Animated.View>
            </View>
          )}
          {children(touch, content => <Animated.View style={issued && !still && !landed ? seal : undefined}>{content}</Animated.View>)}
        </View>
      </Animated.View>
    </View>
  );
}
