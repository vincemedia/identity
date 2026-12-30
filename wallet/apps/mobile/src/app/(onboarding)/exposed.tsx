import { msg } from '../../i18n/format';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Group } from '@/components/Group';
import { InfoButton } from '@/components/InfoButton';
import { Sheet } from '@/components/Sheet';
import { Illustration } from '@/components/welcome/slides';
import { CircleCheck, KeyRound, IdCard, ShieldAlert, ShieldQuestion, Timer, ListChecks, LifeBuoy } from '@/components/icons';
import { Button, TextButton } from '@/components/ui';
import { signInHelp } from '@/i18n';
import { useSafety } from '@/recovery/useSafety';
import { maxRows } from '@/recovery/safetyProgress';
import { EmergencyAction } from '@/recovery/EmergencyAction';
import { RecoveryPage } from '@/recovery/RecoveryUI';

const requested = [msg("Not started"), msg("I asked"), msg("Confirmed")] as const;
const checklists = {
  signIns: {
    label: msg("App or website"),
    add: msg("Track another app or website"),
    tasks: [
      { title: msg("Block my old wallet key"), states: requested },
      { title: msg("Sign out other devices"), states: requested },
      { title: msg("Try my new sign-in"), states: [msg("Not started"), msg("Testing"), msg("I signed in")] },
    ],
  },
  cards: {
    label: msg("ID card"),
    add: msg("Track another card"),
    tasks: [
      { title: msg("Pause or cancel my old card"), states: requested },
      { title: msg("Get a replacement card"), states: [msg("Not started"), msg("I asked"), msg("Received")] },
    ],
  },
} as const;
type Kind = keyof typeof checklists;
const icons = [ShieldQuestion, Timer, CircleCheck] as const;
const newChecklist = (kind: Kind) => checklists[kind].tasks.map(() => 0);

function Checklist({ kind, rows, update }: { kind: Kind; rows: number[][]; update: (rows: number[][]) => void }) {
  const { label, tasks, add } = checklists[kind];
  return (
    <View className="gap-2">
      {rows.map((row, i) => {
        const name = label + ' ' + (i + 1);
        return (
          <View key={i} className="gap-1 rounded-2xl bg-card p-4">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text accessibilityRole="header" className="font-heading text-headline text-foreground">{name}</Text>
              <Text className="text-footnote font-medium text-muted-foreground">{msg("{length} of {length1} done", { length: String(row.filter(v => v === 2).length), length1: String(tasks.length) })}</Text>
            </View>
            {tasks.map(({ title, states }, j) => {
              const value = row[j] ?? 0;
              const next = (value + 1) % states.length;
              const Icon = icons[value] ?? ShieldQuestion;
              return (
                <Pressable key={title} accessibilityRole="button"
                  accessibilityLabel={name + '. ' + title + '. ' + states[value]}
                  accessibilityHint={msg("Change checklist status to {next}", { next: String(states[next]) })}
                  className="min-h-[52px] flex-row items-center gap-3 rounded-xl px-1 py-2 active:bg-secondary"
                  onPress={() => update(rows.map((item, k) => k === i ? item.map((v, t) => t === j ? next : v) : item))}>
                  <Icon size={20} className={value === 2 ? 'text-positive' : 'text-muted-foreground'} />
                  <View className="flex-1 gap-1">
                    <Text className="text-callout font-semibold text-foreground">{title}</Text>
                    <Text accessibilityLiveRegion="polite" className="text-footnote text-bolt">{states[value]}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        );
      })}
      {rows.length < maxRows && <Button variant="secondary" label={add} onPress={() => update([...rows, newChecklist(kind)])} />}
    </View>
  );
}

const pages = {
  signIns: {
    title: msg("Protect your sign-ins"),
    body: msg("Before you sign in again, ask each app or website to block your old wallet key and sign out other devices."),
    art: 'lost',
  },
  cards: {
    title: msg("Pause your cards"),
    body: msg("If you have ID cards in Assert, ask each issuer to pause or cancel the old card and help you get a new one."),
    art: 'cards',
  },
  key: {
    title: msg("Start with a new key"),
    body: msg("Create a separate wallet on a phone you trust. Save and check the new words. Your old words still work, so don’t reuse them."),
    art: 'key',
  },
} as const;

export default function Exposed() {
  const [tracking, showTracker] = useState(false);
  const { data: { signIns, cards }, ready, failed, update } = useSafety();
  const setSignIns = (rows: number[][]) => update({ signIns: rows });
  const setCards = (rows: number[][]) => update({ cards: rows });
  const [usedElsewhere, choose] = useState<boolean>();
  const [step, go] = useState(0);
  const leave = () => router.canGoBack() ? router.back() : router.replace('/(onboarding)/recover');

  if (usedElsewhere === undefined) return (
    <RecoveryPage guide key="question" back={leave} art={<Illustration scene="key" compact />}
      title={msg("Have you used Assert elsewhere?")}
      body={msg("Anyone with your 24 words can open your wallet. Think of apps or websites where you used Assert to sign in or prove who you are.")}
      primary={{ label: msg("Yes, or I’m not sure"), onPress: () => choose(true) }}
      secondary={{ label: msg("I haven’t used Assert elsewhere"), onPress: () => choose(false) }}>
      <Group inset={46}>
        <InfoButton rowIcon={LifeBuoy} {...signInHelp} />
        <InfoButton rowIcon={ShieldAlert} title={msg("Will a new PIN help?")}
          body={msg("A new PIN protects only this phone. Anyone with your words can still open your wallet on another phone. Restoring your wallet or deleting the app won’t stop them. Never share your words, even with support.")} />
      </Group>
    </RecoveryPage>
  );

  const path = usedElsewhere ? ['signIns', 'cards', 'key'] as const : ['cards', 'key'] as const;
  const current = path[step]!;
  const page = pages[current];
  const next = path[step + 1];
  const showSignIns = usedElsewhere && current !== 'cards';
  const showCards = current !== 'signIns';
  const changed = (rows: number[][]) => rows.length > 1 || rows[0]?.some(Boolean);
  return (
    <RecoveryPage guide key={current} back={() => step === 0 ? choose(undefined) : go(step - 1)} title={page.title}
      headerEnd={
        <Pressable accessibilityRole="button" accessibilityHint={msg("Open the optional security checklist")} accessibilityState={{ expanded: tracking }}
          disabled={!ready} onPress={() => showTracker(true)} className="min-h-[44px] shrink flex-row items-center gap-2 rounded-full px-3 active:bg-secondary">
          <ListChecks size={19} className="text-bolt" />
          <Text className="shrink text-callout font-semibold text-bolt">{msg("Track my progress")}</Text>
        </Pressable>
      }
      art={<View className="items-center gap-4">
        <Illustration scene={page.art} compact />
        <Text className="text-footnote font-semibold text-bolt">{msg("Step {value1} of {length}", { value1: String(step + 1), length: String(path.length) })}</Text>
      </View>}
      body={page.body}
      primary={next ? { label: msg("Next · {title}", { title: String(pages[next].title) }), onPress: () => go(step + 1) }
        : { label: msg("Back to recovery"), onPress: leave }}>
      {current === 'signIns' && <>
        <Text textBreakStrategy="balanced" className="text-center text-callout font-medium text-foreground">{msg("Use a safe device. If someone monitors your sign-ins, alerts could put you at risk.")}</Text>
        <Group inset={46}>
          <InfoButton rowIcon={LifeBuoy} title={msg("Sample message for support")}
            body={msg("Use the official app or website to contact support.\n\n“Someone may have my recovery words. Please block my old wallet key and sign out all other devices. Can you confirm both steps and tell me how to sign back in safely?”\n\nNever share your 24 words, even with support.")} />
          <InfoButton rowIcon={ShieldQuestion} {...signInHelp} />
        </Group>
      </>}
      {current === 'cards' && <>
        <Group inset={46}>
          <InfoButton rowIcon={IdCard} title={msg("How do I pause a card?")}
            body={msg("In Recovery, open More recovery options, then My ID cards. Choose a card and tap Check card status. If you can’t pause it there, contact the issuer through its official website.")} />
          <InfoButton rowIcon={ShieldAlert} title={msg("Will all copies stop working?")}
            body={msg("Some places accept cards offline. Ask each service what they check. Assert can’t cancel a card you signed yourself.")} />
        </Group>
        <EmergencyAction />
      </>}
      {current === 'key' && <>
        {usedElsewhere && <Group inset={46}>
          <InfoButton rowIcon={KeyRound} title={msg("How do I sign in again?")}
            body={msg("Ask each app or website how to switch to your new wallet. Keep your old records until you’ve tested every new sign-in.")} />
        </Group>}
        <EmergencyAction fresh />
      </>}
      <Sheet open={tracking} onClose={() => showTracker(false)} title={msg("Security checklist")}
        body={msg("Tap a step to update its status. This optional checklist won’t contact anyone or make changes for you.")}>
        <View className="gap-4">
          <Text className="text-callout text-muted-foreground">{failed ? msg("Couldn’t save progress reliably. Keep your own list.") : msg("Only check marks stay here. Anyone using this guide on this phone can see them.")}</Text>
          {showSignIns && <Checklist kind="signIns" rows={signIns} update={setSignIns} />}
          {showCards && <Checklist kind="cards" rows={cards} update={setCards} />}
          <Button size="lg" label={msg("Back to guide")} onPress={() => showTracker(false)} />
          {((showSignIns && changed(signIns)) || (showCards && changed(cards))) &&
            <TextButton tone="quiet" label={msg("Reset this checklist")} onPress={() => {
              if (showSignIns) setSignIns([newChecklist('signIns')]);
              if (showCards) setCards([newChecklist('cards')]);
            }} />}
        </View>
      </Sheet>
    </RecoveryPage>
  );
}
