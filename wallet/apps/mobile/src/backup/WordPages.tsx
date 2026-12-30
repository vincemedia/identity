import { msg } from '../i18n/format';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useContext, useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { EyeOff, KeyRound, X } from '@/components/icons';
import { OnboardingStep } from '@/components/OnboardingStep';
import { Button, Screen } from '@/components/ui';
import { Illustration } from '@/components/welcome/slides';
import { unlockMessage } from '@/onboarding/restore';
import { haptic } from '@/platform/haptics';
import { revealBackupPhrase } from '@/platform/wallet';
import { HoldToReveal } from './HoldToReveal';
import { buildQuiz, GROUP_SIZE, GROUPS, range } from './quiz';
import { ReviewContext } from './review';
import { prepareQuiz } from './session';
import { usePrivateScreen } from './usePrivateScreen';
import { WordTimeout } from './WordTimeout';

const safety = {
  title: msg("Keep your words safe"),
  body: msg("Anyone with these words can use your wallet. Never share them, even with Assert. Don’t take a photo or save them in your notes.\n\nWrite each number and word in order. A word can appear twice. Use headphones with a screen reader."),
};

export function WordPages({ setup = false }: { setup?: boolean }) {
  const review = useContext(ReviewContext);
  const [words, setWords] = useState<string[] | null>(null);
  const [page, setPage] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [focusWord, setFocusWord] = useState<number>();
  const [forward, setForward] = useState(true);
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const still = useReducedMotion();
  const { width, fontScale } = useWindowDimensions();
  const single = width < 360 || fontScale > 1.15;
  const opening = useRef(false);
  const hide = () => setWords(null);
  const session = usePrivateScreen(hide);

  useFocusEffect(useCallback(() => {
    const target = review?.read();
    if (!target) return;
    setFocusWord(target.index);
    setPage(Math.floor(target.index / GROUP_SIZE));
    setFurthest(GROUPS - 1);
    setStarted(true);
  }, [review]));

  async function reveal(restart = false) {
    if (opening.current) return;
    opening.current = true;
    const active = session();
    setBusy(true);
    setError(undefined);
    try {
      const phrase = (await revealBackupPhrase()).split(' ');
      if (!active()) return;
      if (phrase.length !== GROUP_SIZE * GROUPS) throw new Error('Invalid word count');
      if (restart) {
        setPage(0);
        setFurthest(0);
        setFocusWord(undefined);
      }
      setStarted(true);
      setWords(phrase);
      void haptic.hold();
    } catch (e) {
      if (active()) setError(unlockMessage(e));
    } finally {
      setBusy(false);
      opening.current = false;
    }
  }

  if (!words) return (
    <OnboardingStep icon={KeyRound} back={setup ? 'close' : true} info={safety}
      art={<Illustration scene="key" compact />}
      title={started ? msg("Your words are hidden") : msg("Ready to write?")}
      body={started
        ? (focusWord !== undefined && Math.floor(focusWord / GROUP_SIZE) === page
          ? msg("Check word {value1} against your paper.", { value1: String(focusWord + 1) })
          : msg("Continue with words {range}.", { range: String(range(page)) }))
        : msg("Find a private spot. Anyone with these words can use your wallet.")}
      footerControl={started ? undefined : <HoldToReveal busy={busy} onDone={() => void reveal()} />}
      primary={started ? { label: msg("Show words {range}", { range: String(range(page)) }), busy, onPress: () => void reveal() } : undefined}
      secondary={started && page > 0 ? { label: msg("Start again"), disabled: busy, onPress: () => void reveal(true) } : undefined}>
      {error && <Text accessibilityRole="alert" className="text-body text-destructive">{error}</Text>}
    </OnboardingStep>
  );

  function move(next: number) {
    if (page === next || next < 0 || next >= GROUPS) return;
    setForward(next > page);
    setFurthest(prev => Math.max(prev, next));
    setPage(next);
  }
  const last = page === GROUPS - 1;
  const checking = setup && focusWord !== undefined && Math.floor(focusWord / GROUP_SIZE) === page;
  const finish = last || checking;
  const first = page * GROUP_SIZE;
  const columns = single ? 1 : 2;
  const enter = forward ? FadeInRight : FadeInLeft;
  return (
    <Screen
      toolbar={<>
        <Pressable accessibilityRole="button" accessibilityLabel={msg("Close")} onPress={() => { hide(); router.back(); }}
          className="size-11 items-center justify-center rounded-full bg-secondary active:opacity-70">
          <X size={19} className="text-foreground" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={msg("Hide words")} onPress={hide}
          className="min-h-11 flex-row items-center gap-2 rounded-full bg-bolt/10 px-4 active:opacity-70">
          <EyeOff size={17} className="text-bolt" />
          <Text className="text-callout font-semibold text-bolt">{msg("Hide words")}</Text>
        </Pressable>
      </>}
      title={msg("Words {range}", { range: String(range(page)) })}
      body={checking ? msg("Check word {value1} on your paper.", { value1: String(focusWord + 1) }) : msg("Write each number and word in order.")}
      footer={<>
        <WordTimeout key={page} hide={hide} />
        <View className="flex-row items-stretch gap-3">
          {page > 0 && <View className="flex-1"><Button size="lg" variant="secondary" label={msg("Previous")} onPress={() => move(page - 1)} /></View>}
          <View style={{ flex: 1.25 }}>
            <Button size="lg" label={!finish ? msg("Next six") : setup ? msg("Check my words") : msg("Done")} onPress={() => {
              if (!finish) return move(page + 1);
              if (!setup) { hide(); router.back(); return; }
              prepareQuiz(buildQuiz(words, { positions: review?.read()?.positions }));
              hide();
              router.push('/backup/check');
            }} />
          </View>
        </View>
      </>}>
      <View className="gap-2">
        <View className="flex-row gap-1">
          {Array.from({ length: GROUPS }, (_, i) => (
            <Pressable key={i} accessibilityRole="button" accessibilityLabel={msg("Words {range}", { range: String(range(i)) })}
              accessibilityState={{ selected: i === page, disabled: i > furthest }}
              disabled={i > furthest} onPress={() => move(i)} className="min-h-11 flex-1 justify-center gap-2 active:opacity-60">
              <Text maxFontSizeMultiplier={1.4} className={i === page ? 'text-center text-footnote font-semibold text-bolt' : 'text-center text-footnote text-muted-foreground'}>
                {range(i)}
              </Text>
              <View className={i === page ? 'h-1 rounded-full bg-bolt' : i < page ? 'h-1 rounded-full bg-bolt/30' : 'h-1 rounded-full bg-border'} />
            </Pressable>
          ))}
        </View>
        <Animated.View key={page} entering={still ? undefined : enter.withInitialValues({ transform: [{ translateX: forward ? 12 : -12 }] }).duration(180)} style={{ gap: 10 }}>
          {Array.from({ length: GROUP_SIZE / columns }, (_, row) => (
            <View key={row} className="flex-row gap-2">
              {Array.from({ length: columns }, (_, col) => {
                const index = first + row * columns + col;
                return (
                  <View key={index} accessible accessibilityLabel={msg("Word {position}, {word}", { position: index + 1, word: words[index]! })}
                    className={`min-h-16 flex-1 flex-row items-center gap-2 rounded-2xl border px-3 py-3 ${focusWord === index ? 'border-bolt bg-bolt/10' : 'border-border bg-card'}`}>
                    <Text className="w-7 text-center text-callout font-semibold text-bolt" maxFontSizeMultiplier={1.3}>{index + 1}</Text>
                    <Text selectable={false} className="shrink text-body font-semibold text-foreground">{words[index]}</Text>
                  </View>
                );
              })}
            </View>
          ))}
        </Animated.View>
      </View>
      <Text className="text-center text-footnote text-muted-foreground">{msg("Never share these words, even with Assert.")}</Text>
    </Screen>
  );
}
