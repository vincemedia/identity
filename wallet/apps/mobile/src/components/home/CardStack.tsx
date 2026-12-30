import { msg } from '../../i18n/format';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, cubicBezier, useReducedMotion } from 'react-native-reanimated';
import { haptic } from '@/platform/haptics';
import type { Held } from '@/identity/home';
import { CertificateDetails } from '../CertificateDetails';
import { ChevronRight, IdCard } from '../icons';
import { settle } from './CardMotion';
import { IdentityCard, cardStatus } from './IdentityCard';

const switchMs = 380;
const move = LinearTransition.duration(switchMs).easing(settle);
const reveal = FadeIn.delay(75).duration(260).easing(settle);
const glide = cubicBezier(0.22, 0.75, 0.22, 1);

export function CardStack({ cards, active, hidden, enter, expanded, select, toggle }: {
  cards: Held[];
  active: Held;
  hidden: boolean;
  enter: boolean;
  expanded: boolean;
  select: (serial: string) => void;
  toggle: () => void;
}) {
  const reduced = useReducedMotion();
  const still = reduced || hidden;
  const [leaving, setLeaving] = useState<string>();
  useEffect(() => {
    if (!leaving) return;
    // Keep the outgoing face only while its slot folds down. Never snapshot a credential.
    const timer = setTimeout(() => setLeaving(undefined), switchMs);
    return () => clearTimeout(timer);
  }, [leaving]);
  // Issuer replies must update the visible card immediately. Dropped with the listing on blur.
  const [updates, setUpdates] = useState(new Map<string, { warning?: string; issuerUnchecked: boolean }>());
  return (
    <View collapsable={false}>
      {[...cards].reverse().map(({ serial, card, issuer, photo }, i) => {
        const front = active.serial === serial;
        if (expanded && !front) return null;
        const receding = !still && !expanded && serial === leaving && !front;
        const update = updates.get(serial);
        const shown = update ? { ...card, ...update } : card;
        return (
          <Animated.View key={serial} layout={still ? undefined : move}
            className={receding ? 'overflow-hidden rounded-3xl bg-card' : undefined}
            style={still ? undefined : {
              transform: [{ scale: front ? 1 : 0.975 }, { translateY: front ? 0 : -2.5 }],
              transitionProperty: 'transform', transitionDuration: switchMs, transitionTimingFunction: glide,
            }}>
            {!front && <Pressable accessibilityRole="button" accessibilityState={{ expanded: false }}
              accessibilityHint={msg("Expand this card")} onPress={() => {
                void haptic.select();
                setLeaving(still ? undefined : active.serial);
                select(serial);
              }}
              className="mt-1 min-h-16 flex-row items-center gap-3 rounded-3xl border border-border bg-card px-5 pt-4 pb-8 -mb-5 active:opacity-70"
              style={i === cards.length - 1 ? { marginBottom: 0, paddingBottom: 16 } : undefined}>
              <IdCard className="text-bolt" size={22} />
              <View className="min-w-0 flex-1">
                <Text className="text-body font-semibold text-foreground">{hidden ? msg("Passport") : card.document} · {cards.length - i}</Text>
                <Text className="text-footnote text-muted-foreground">{cardStatus(shown).name}</Text>
              </View>
              <ChevronRight className="text-muted-foreground" size={18} />
            </Pressable>}
            {(front || receding) && <Animated.View pointerEvents={front ? 'auto' : 'none'} aria-hidden={!front}
              style={{
                position: front ? 'relative' : 'absolute', top: 0, left: 0, right: 0,
                opacity: front ? 1 : 0, transitionProperty: 'opacity', transitionDuration: still ? 0 : 240,
                transitionTimingFunction: glide,
              }}>
              <IdentityCard card={shown} issuer={issuer} photo={photo} hidden={hidden} expanded={expanded}
                arrival={leaving ? 'select' : enter ? 'enter' : 'still'} onOpen={toggle} />
            </Animated.View>}
            {front && expanded && !hidden && <Animated.View entering={still ? undefined : reveal} className="mt-5">
              <CertificateDetails key={active.serial} serial={active.serial} inline={{
                close: toggle,
                update: (warning, unchecked) => setUpdates(prev => new Map(prev).set(active.serial, {
                  warning, issuerUnchecked: !!warning || unchecked,
                })),
              }} />
            </Animated.View>}
          </Animated.View>
        );
      })}
    </View>
  );
}
