import { msg } from '../../../i18n/format';
import { WordTimeout } from '@/backup/WordTimeout';
import { router } from 'expo-router';
import { useContext, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { ReviewContext } from '@/backup/review';
import { GROUP_SIZE, range, START, answer, buildQuiz, type CheckState } from '@/backup/quiz';
import { dropWords, pendingQuiz } from '@/backup/session';
import { Illustration } from '@/components/welcome/slides';
import { ListChecks } from '@/components/icons';
import { OnboardingStep } from '@/components/OnboardingStep';
import { confirmBackupQuiz, revealBackupPhrase } from '@/platform/wallet';
import { unlockMessage } from '@/onboarding/restore';
import { haptic } from '@/platform/haptics';
import { usePrivateScreen } from '@/backup/usePrivateScreen';

export default function Check() {
  const review = useContext(ReviewContext);
  const [quiz, setQuiz] = useState(pendingQuiz);
  const [error, setError] = useState<string>();
  useEffect(() => { dropWords(); }, []);
  const [state, setState] = useState<CheckState>(START);
  const [busy, setBusy] = useState(false);
  const still = useReducedMotion();
  const revision = useRef(0);
  const expire = () => {
    revision.current++;
    setQuiz(null);
    setState(START);
  };
  const session = usePrivateScreen(expire);
  const request = () => {
    const current = revision.current;
    const focused = session();
    return () => focused() && current === revision.current;
  };

  const q = quiz?.[state.step];
  useEffect(() => {
    if (review && quiz && q) review.mark({ positions: quiz.map(item => item.index), index: q.index });
  }, [review, quiz, q]);

  // Start a fresh attempt with the same positions, including any missed one.
  const retry = async () => {
    const target = review?.read();
    if (!target || busy) return;
    const active = request();
    setBusy(true);
    setError(undefined);
    try {
      const phrase = await revealBackupPhrase();
      if (active()) {
        setQuiz(buildQuiz(phrase.split(' '), { positions: target.positions }));
        setState(START);
      }
    } catch (e) {
      if (active()) setError(unlockMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    const active = request();
    setBusy(true);
    setError(undefined);
    try {
      await confirmBackupQuiz(active);
      if (active()) {
        void haptic.success();
        router.replace('/backup/done');
      }
    } catch {
      if (active()) setError(msg("Couldn’t save your check. Try again."));
    } finally {
      setBusy(false);
    }
  };

  if (!quiz || !q) {
    return (
      <OnboardingStep icon={ListChecks} back="close" title={msg("Your words are hidden")}
        body={msg("Review your paper, then start the check again.")}
        primary={{ label: msg("Review my words"), onPress: () => router.back() }} />
    );
  }

  const { step } = state;
  const failed = state.status === 'failed';
  if (failed) return (
    <OnboardingStep icon={ListChecks} back="close" art={<Illustration scene="key" compact />}
      title={msg("Check word {value1} again", { value1: String(q.index + 1) })}
      body={msg("That didn’t match. Let’s check your paper.")}
      primary={{ label: msg("Review words {range}", { range: String(range(Math.floor(q.index / GROUP_SIZE))) }), disabled: busy, onPress: () => router.back() }}
      secondary={{ label: msg("Try again"), disabled: busy, onPress: () => void retry() }}>
      {error && <Text accessibilityRole="alert" className="text-body text-destructive">{error}</Text>}
      <WordTimeout hide={expire} />
    </OnboardingStep>
  );

  const pick = async (word: string) => {
    if (busy || state.status !== 'asking') return;
    const next = answer(quiz, state, word);
    setState(next);
    if (next.status === 'failed') {
      void haptic.error();
      return;
    }
    void haptic.select();
    if (next.status !== 'passed') return;
    await save();
  };

  return (
    <OnboardingStep
      icon={ListChecks}
      back="close"
      title={msg("What’s word {value1}?", { value1: String(q.index + 1) })}
      body={msg("Choose the word on your paper.")}
      primary={state.status === 'passed' ? { label: msg("Finish checking"), busy, onPress: () => void save() } : undefined}
      secondary={{ label: msg("Review my words"), disabled: busy, onPress: () => router.back() }}
    >
      <View accessibilityLabel={msg("Question {value1} of {value2}", { value1: String(step + 1), value2: String(quiz.length) })} className="flex-row gap-1.5">
        {quiz.map((_, i) => (
          <View key={i} className={i < step ? 'h-1 flex-1 rounded-full bg-positive' : i === step ? 'h-1 flex-1 rounded-full bg-bolt' : 'h-1 flex-1 rounded-full bg-border'} />
        ))}
      </View>
      {error && <Text accessibilityRole="alert" className="text-body text-destructive">{error}</Text>}
      <Animated.View key={`${step}-${q.index}`} entering={still ? undefined : FadeIn.duration(220)} className="gap-3">
        <View className="gap-2">
          {q.choices.map(c => (
            <Pressable key={c} accessibilityRole="button" accessibilityLabel={c}
              accessibilityState={{ disabled: busy || state.status !== 'asking' }}
              disabled={busy || state.status !== 'asking'} onPress={() => void pick(c)}
              className="min-h-16 items-center justify-center rounded-2xl border border-border bg-card px-4 py-3 active:bg-secondary">
              <Text className="text-headline font-semibold text-foreground">{c}</Text>
            </Pressable>
          ))}
        </View>
      </Animated.View>
      <WordTimeout key={step} hide={expire} />
    </OnboardingStep>
  );
}
