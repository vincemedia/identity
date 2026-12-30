import { msg } from '../../../i18n/format';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Easing, I18nManager, Pressable, Text, View } from 'react-native';
import Animated, { cubicBezier } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Settings, ShieldCheck } from '@/components/icons';
import { usePalette, useStill } from '@/components/welcome/motion';
import { haptic } from '@/platform/haptics';
import { SelectedTab } from '@/components/TabPage';
import { glideCurve, tabTiming } from '@/components/tabMotion';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TABS: Record<string, { label: string; icon: typeof ShieldCheck }> = {
  index: { label: msg("Identity"), icon: ShieldCheck },
  settings: { label: msg("Settings"), icon: Settings },
};

/**
 * The tab bar, ported from prototype/components/shell/bottom-nav.tsx with only the tabs 0.1 can
 * fill; Handles, Documents and Activity join as their screens arrive. The passport flow screens
 * sit in the (main) stack above this group, so the camera and chip steps never have a tab bar
 * under them.
 */
export default function TabsLayout() {
  const still = useStill();
  return (
    <View className="flex-1 bg-background">
      <Tabs
        layout={({ state, children }) => (
          <SelectedTab.Provider value={state.routes[state.index].name}>{children}</SelectedTab.Provider>
        )}
        screenOptions={{
          headerShown: false,
          lazy: false,
          animation: still ? 'none' : 'fade',
          transitionSpec: still ? undefined : {
            animation: 'timing', config: { duration: tabTiming.body, easing: Easing.bezier(...glideCurve) },
          },
          // Keep the outgoing tab attached for the crossfade. The glide reaches
          // 91% at about 140ms, when the outgoing content should be invisible.
          sceneStyleInterpolator: ({ current }) => ({
            sceneStyle: { opacity: current.progress.interpolate({
              inputRange: [-0.91, 0, 0.91], outputRange: [0, 1, 0], extrapolate: 'clamp',
            }) },
          }),
        }}
        tabBar={props => <TabBar {...props} />}
      />
    </View>
  );
}

const glide = cubicBezier(...glideCurve);

// One glow travels with the selection. Its own width is exactly one tab,
// so percentage translations stay aligned on rotation and on tablets.
function TabGlow({ index, count }: { index: number; count: number }) {
  const { bolt } = usePalette();
  const still = useStill();
  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden
      style={{
        position: 'absolute',
        start: 0,
        alignItems: 'center',
        justifyContent: 'flex-end',
        top: 0,
        bottom: -10,
        width: `${100 / count}%`,
        transform: [{ translateX: `${index * (I18nManager.isRTL ? -100 : 100)}%` }],
        transitionProperty: still ? 'none' : 'transform',
        transitionDuration: tabTiming.body,
        transitionTimingFunction: glide,
      }}
    >
      <View style={{ width: '100%', maxWidth: 116, height: 66 }}>
        <Svg width="100%" height="100%" viewBox="0 0 120 66" preserveAspectRatio="none">
          <Defs>
            {/* The same stops on each side of the line give it a soft, short lower edge. */}
            {['100%', '0%'].map((cy, i) => (
              <RadialGradient key={cy} id={i ? 'tabFalloff' : 'tabGlow'} cx="50%" cy={cy} rx="50%" ry="100%">
                <Stop offset="0" stopColor={bolt} stopOpacity={0.22} />
                <Stop offset="0.35" stopColor={bolt} stopOpacity={0.14} />
                <Stop offset="0.7" stopColor={bolt} stopOpacity={0.04} />
                <Stop offset="1" stopColor={bolt} stopOpacity={0} />
              </RadialGradient>
            ))}
            <LinearGradient id="tabEdge" x1="0%" x2="100%" y1="0%" y2="0%">
              <Stop offset="0" stopColor={bolt} stopOpacity={0} />
              <Stop offset="0.28" stopColor={bolt} />
              <Stop offset="0.72" stopColor={bolt} />
              <Stop offset="1" stopColor={bolt} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width={120} height={56} fill="url(#tabGlow)" />
          <Rect width={120} height={10} y={56} fill="url(#tabFalloff)" />
          <Path d="M32 55 Q42 53.6 52 53.6 H68 Q78 53.6 88 55 Q78 56.4 68 56.4 H52 Q42 56.4 32 55Z" fill="url(#tabEdge)" />
        </Svg>
      </View>
    </Animated.View>
  );
}

function TabBar({ state, navigation }: TabBarProps) {
  const { bottom } = useSafeAreaInsets();
  const still = useStill();
  const routes = state.routes.filter(route => TABS[route.name] !== undefined);
  const selected = routes.indexOf(state.routes[state.index]);
  return (
    <View className="border-t border-border bg-background px-6" style={{ paddingBottom: bottom }}>
      {/* Keep the highlight attached to the label on devices with a gesture area. */}
      <View className="w-full max-w-[400px] flex-row self-center">
        {selected >= 0 && <TabGlow index={selected} count={routes.length} />}
        {routes.map((route, i) => {
          const tab = TABS[route.name];
          const active = selected === i;
          const Icon = tab.icon;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: active }}
              onPress={() => {
                const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!active && !e.defaultPrevented) {
                  void haptic.select();
                  navigation.navigate(route.name);
                }
              }}
              className="min-h-[68px] flex-1 items-center justify-center gap-1.5 pb-2 pt-3"
            >
              <Animated.View style={still ? undefined : {
                transform: [{ scale: active ? 1 : 0.96 }],
                transitionProperty: 'transform', transitionDuration: tabTiming.icon, transitionTimingFunction: glide,
              }}>
                <Icon className={active ? 'text-bolt' : 'text-muted-foreground'} size={23} strokeWidth={active ? 2.3 : 1.8} />
              </Animated.View>
              {/* Capped: past this the labels collide and the bar grows over the content. */}
              <Text maxFontSizeMultiplier={1.3} className={active ? 'text-caption font-semibold text-foreground' : 'text-caption font-medium text-muted-foreground'}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
