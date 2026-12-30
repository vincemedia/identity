import { useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useLayoutEffect, useState, type ReactNode, type Ref } from 'react';
import { I18nManager, View, type ScrollView } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Page } from './Page';
import { Title } from './ui';
import { useStill } from './welcome/motion';
import { glideCurve, tabOffset, tabTiming, type WalletTab } from './tabMotion';

// Selection comes from the tab navigator. Pushing a sheet or opening another route
// must not send the underlying tab sliding offscreen.
export const SelectedTab = createContext<string>('index');
const CardOffset = createContext<{ body: SharedValue<number>; card: SharedValue<number> } | null>(null);
const glide = Easing.bezier(...glideCurve);
const refresh = FadeIn.duration(tabTiming.refresh).easing(glide);

export function TabPage({ tab, title, leading, actions, children, scrollRef, refreshing = false }: {
  tab: WalletTab;
  title: string;
  leading?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  scrollRef?: Ref<ScrollView>;
  refreshing?: boolean;
}) {
  const active = useContext(SelectedTab) === tab;
  const still = useStill();
  const side = tabOffset(tab, I18nManager.isRTL);
  const heading = useSharedValue(active ? 0 : side * 8);
  const body = useSharedValue(active ? 0 : side * 20);
  const card = useSharedValue(active ? 0 : side * 20);
  // Keep the content tall enough to retain the scroll offset while the wallet is
  // re-read. Only a measurement survives, never the contents of the old view.
  const [height, setHeight] = useState(0);

  useLayoutEffect(() => {
    if (still) return;
    // A replacement timing starts at the current position if the user changes direction.
    // The first 140ms of the outward curve move the body about 8pt. Keep
    // travelling while transparent so a quick reversal never has to jump.
    const slide = (offset: SharedValue<number>, layer: 'title' | 'body' | 'card') => {
      const title = layer === 'title';
      const target = active ? 0 : side * (title ? 8 : 20);
      offset.set(withTiming(target, {
        duration: active ? tabTiming[layer] : title ? tabTiming.exit : tabTiming.body,
        easing: active ? glide : title ? Easing.out(Easing.quad) : Easing.bezier(0.33, 0.24, 0.67, 0.58),
      }));
    };
    slide(heading, 'title');
    slide(body, 'body');
    slide(card, 'card');
  }, [active, still, side, heading, body, card]);

  const headerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: heading.get() }] }));
  const bodyStyle = useAnimatedStyle(() => ({ transform: [{ translateX: body.get() }] }));
  return (
    <Page edges={['top']} scrollRef={scrollRef} contentContainerClassName="px-5 pb-12 pt-5"
      header={<Animated.View className="flex-row items-center gap-2 px-5 pb-2 pt-4" style={still ? undefined : headerStyle}>
        {leading}
        <View className="min-h-11 flex-1 justify-center"><Title>{title}</Title></View>
        {actions}
      </Animated.View>}>
      <CardOffset.Provider value={{ body, card }}>
        <Animated.View className="gap-7"
          onLayout={refreshing ? undefined : event => setHeight(event.nativeEvent.layout.height)}
          style={[!still && bodyStyle, refreshing && { minHeight: height }]}>
          {children}
        </Animated.View>
      </CardOffset.Provider>
    </Page>
  );
}

// The card mounts when the wallet responds. Follow the remaining movement of the
// tab, even on a late response, without starting another full card entrance.
export function TabCard({ children, onLayout }: { children: ReactNode; onLayout: () => void }) {
  const offsets = useContext(CardOffset);
  const still = useStill();
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: offsets ? offsets.card.get() - offsets.body.get() : 0 }],
  }));
  return <Animated.View onLayout={onLayout} style={still ? undefined : style}>{children}</Animated.View>;
}

// Only count the time spent waiting on the visible tab.
export function useDelayedLoading(waiting: boolean) {
  const [visible, show] = useState(false);
  useFocusEffect(useCallback(() => {
    if (!waiting) return;
    const timer = setTimeout(() => show(true), tabTiming.placeholder);
    return () => {
      clearTimeout(timer);
      show(false);
    };
  }, [waiting]));
  return waiting && visible;
}

export function Refreshed({ children, className }: { children: ReactNode; className?: string }) {
  const still = useStill();
  return <Animated.View className={className} entering={still ? undefined : refresh}>{children}</Animated.View>;
}
