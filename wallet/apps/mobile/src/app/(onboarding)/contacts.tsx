import { msg, displayDate } from '../../i18n/format';
import { getRandomValues } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { toast } from '@/components/Toast';
import { Group } from '@/components/Group';
import {
  CheckCheck,
  CircleCheck,
  CreditCard,
  HandHeart,
  KeyRound,
  ShieldAlert,
  Smartphone,
  UserRoundPlus,
  UsersRound,
} from '@/components/icons';
import { Body, Spinner, TextButton } from '@/components/ui';
import { haptic } from '@/platform/haptics';
import { getState, setState, PRACTICE } from '@/platform/secureStore';
import { RecoveryArt } from '@/recovery/RecoveryArt';
import { practiceInfo } from '@/recovery/topics';
import { Choice, RecoveryPage, Tip } from '@/recovery/RecoveryUI';
import { PracticeScanner, QR, SampleCard } from '@/recovery/PracticeVisuals';
import {
  digits,
  encode,
  expired,
  format,
  lifetime,
  practiceDetail,
  removePracticeHelper,
  readReply,
  readRequest,
  type Practice,
  type Request,
} from '@/recovery/practice';
import { trialEnabled } from '@/config';
import { CardEntry } from '@/recovery/CardEntry';

const sample = () => digits(getRandomValues(new Uint32Array(1))[0]);

function newRequest(action: Request['action'], card: string): Request {
  return { action, card, check: sample(), until: Date.now() + lifetime };
}

type Stage =
  | { page: 'home' | 'help' | 'read' | 'enter' | 'done' }
  | { page: 'card' | 'confirm' | 'solo'; card: string; solo: boolean }
  | { page: 'show' | 'scan' | 'consent'; request: Request }
  | { page: 'reply'; request: Request; id: string }
  | { page: 'problem'; message: string; retry?: Stage; helping?: boolean };

export default function Contacts() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const [stage, go] = useState<Stage>({ page: mode === 'help' ? 'help' : 'home' });
  const [reviewTime, setReviewTime] = useState(Date.now);
  const [data, setData] = useState<Practice>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const request = 'request' in stage ? stage.request : undefined;
  const isHelping = stage.page === 'read' || stage.page === 'consent' || stage.page === 'reply' || stage.page === 'help';
  useEffect(() => {
    let live = true;
    getState(PRACTICE)
      .then((raw) => {
        if (live) setData(raw ? (JSON.parse(raw) as Practice) : { helping: [] });
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!request) return;
    const timeout = setTimeout(
      () => go({ page: 'problem', message: expired, helping: isHelping }),
      Math.max(0, request.until - Date.now())
    );
    return () => clearTimeout(timeout);
  }, [request, isHelping]);

  async function save(next: Practice, target: Stage) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      if (next !== data) await setState(PRACTICE, JSON.stringify(next));
      if (stage.page === 'scan' && stage.request.action === 'invite') toast(msg("Practice contact paired"));
      if (next.mine?.last && next.mine.last > reviewTime) setReviewTime(next.mine.last);
      setData(next);
      void haptic.success();
      go(target);
    } catch {
      go({ page: 'problem', helping: isHelping, message: msg("Couldn’t save practice on this phone. Check that you have a screen lock and try again.") });
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const home = () => {
    if (!saving.current) go({ page: 'home' });
  };
  const help = () => go({ page: 'help' });
  const start = (solo: boolean) => go({ page: 'card', card: sample(), solo });
  const ask = (action: Request['action'], card: string) =>
    go({
      page: 'show',
      request: newRequest(action, card),
    });
  const common = { practice: true, back: home };
  if (failed)
    return (
      <RecoveryPage
        practice
        title={msg("Practice unavailable")}
        body={msg("Couldn’t open the sample cards on this phone.")}
        primary={{
          label: msg("Try again"),
          onPress: () => {
            setFailed(false);
            retry((n) => n + 1);
          },
        }}
      />
    );
  if (!data)
    return (
      <View className="flex-1 justify-center bg-background">
        <Spinner />
      </View>
    );

  const { mine, helping } = data;
  function forget(next: Practice, action: 'reset' | 'remove' | 'leave') {
    const title = {
      reset: msg("Reset your practice plan?"),
      remove: msg("Remove this practice contact?"),
      leave: msg("Stop helping with this card?"),
    };
    Alert.alert(title[action], msg("This only clears the sample data here. Other phones keep their own copies. Nobody is notified."), [
      { text: msg("Cancel"), style: 'cancel' },
      {
        text: action === 'reset' ? msg("Reset") : msg("Remove"),
        style: 'destructive',
        onPress: () => void save(next, { page: action === 'leave' ? 'help' : 'home' }),
      },
    ]);
  }

  switch (stage.page) {
    case 'home':
      return (
        <RecoveryPage
          key="home"
          practice
          title={msg("Recovery contacts")}
          info={practiceInfo}
          body={
            mine
              ? mine.helpers.length === 0
                ? msg("Card checked. Meet someone you trust to practice. You still need your 24 words for your wallet.")
                : msg("Try your sample card with a contact. Only your 24 words can bring back your wallet key.")
              : msg("Practice with a friend or on your own. The sample card can’t open your wallet. You still need your 24 words.")
          }
          primary={
            mine
              ? {
                  label: mine.helpers.length ? msg("Practice recovery") : msg("Invite a contact"),
                  onPress: () => (mine.helpers.length ? go({ page: 'enter' }) : ask('invite', mine.card)),
                }
              : { label: msg("Set up with someone"), onPress: () => start(false) }
          }
          secondary={
            mine
              ? { label: msg("Reset practice plan"), onPress: () => forget({ helping }, 'reset') }
              : { label: msg("Try it on my own"), onPress: () => start(true) }
          }
        >
          <Text className="text-callout font-semibold text-foreground">{msg("Never give your 24 words to a helper.")}</Text>
          {mine ? (
            <Group
              title={msg("Your practice plan")}
              footer={
                mine.last
                  ? msg("Last practice · {displayDate}", { displayDate: String(displayDate(mine.last)) })
                  : msg("No practice runs yet.")
              }
            >
              <Choice
                icon={CreditCard}
                title={msg("Card ending in {value1}", { value1: String(mine.card.slice(-4)) })}
                detail={msg("View your sample number")}
                onPress={() => go({ page: 'card', card: mine.card, solo: false })}
              />
              {mine.helpers.map((id) => (
                <Choice
                  key={id}
                  icon={CircleCheck}
                  title={msg("Contact · {value1}", { value1: String(id.slice(-4)) })}
                  detail={practiceDetail(mine.practiced?.[id], reviewTime)}
                  value={msg("Remove")}
                  onPress={() =>
                    forget(
                      { helping, mine: removePracticeHelper(mine, id) },
                      'remove'
                    )
                  }
                />
              ))}
              {mine.helpers.length === 1 && (
                <Choice
                  icon={UserRoundPlus}
                  title={msg("Invite a second person")}
                  detail={msg("Either person can help with your card.")}
                  onPress={() => ask('invite', mine.card)}
                />
              )}
            </Group>
          ) : (
            <SampleCard />
          )}
          <Group>
            {trialEnabled() && <Choice icon={ShieldAlert} title={msg("Assisted recovery trial")} detail={msg("Test a disposable key on three phones")} onPress={() => router.push('/(onboarding)/assisted-trial')} />}
            {!mine && (
              <Choice
                icon={CreditCard}
                title={msg("I have a sample card")}
                detail={msg("Try it on another phone")}
                onPress={() => go({ page: 'enter' })}
              />
            )}
            <Choice
              icon={HandHeart}
              title={msg("Help someone")}
              value={helping.length ? String(helping.length) : undefined}
              onPress={help}
            />
          </Group>
        </RecoveryPage>
      );
    case 'card': {
      const existing = mine?.card === stage.card;
      return (
        <RecoveryPage
          key="card"
          {...common}
          title={existing ? msg("Your sample card") : msg("Keep the card separate")}
          body={msg("Write this number on paper. Keep it away from your phone and your 24 words.")}
          primary={{
            label: existing ? msg("Done") : msg("I’ve written it down"),
            onPress: () => (existing ? home() : go({ ...stage, page: 'confirm' })),
          }}
        >
          <SampleCard number={stage.card} />
          <Tip
            icon={ShieldAlert}
            title={msg("Keep it private")}
            info={{ title: msg("Why keep the card separate?"), body: msg("Imagine losing your phone. You need to find the paper without it. Even both contacts together still need the card for this exercise.") }}
            body={msg("Someone who takes your card and tricks one helper could finish the practice.")}
          />
        </RecoveryPage>
      );
    }
    case 'confirm':
    case 'enter': {
      const confirm = stage.page === 'confirm';
      return (
        <CardEntry
          expected={confirm ? stage.card : mine?.card}
          back={() => (confirm ? go({ ...stage, page: 'card' }) : home())}
          busy={busy}
          confirm={confirm}
          onContinue={(card) => {
            if (!confirm) ask('practice', card);
            else if (stage.solo) go({ ...stage, page: 'solo' });
            else void save({ helping, mine: { card, helpers: [] } }, { page: 'home' });
          }}
        />
      );
    }
    case 'solo':
      return (
        <RecoveryPage
          key="solo"
          {...common}
          title={msg("Who could help?")}
          art={<RecoveryArt scene="helpers" />}
          body={msg("You have your card, but your first contact is away. What would you do?")}
          secondary={{ label: msg("End practice"), onPress: home }}
        >
          <Group>
            <Choice
              icon={Smartphone}
              title={msg("Send a screenshot")}
              detail={msg("Ask for approval by message")}
              onPress={() =>
                go({
                  page: 'problem',
                  message:
                    msg("A forwarded image could be from another phone. Meet in person and check the request on the phone you’ll use."),
                  retry: stage,
                })
              }
            />
            <Choice
              icon={UsersRound}
              title={msg("Meet the second contact")}
              detail={msg("Compare both phones in person")}
              onPress={() => go({ page: 'done' })}
            />
            <Choice
              icon={KeyRound}
              title={msg("Share my 24 words")}
              onPress={() =>
                go({
                  page: 'problem',
                  message: msg("Anyone with the words can restore your key. Never give them to a helper."),
                  retry: stage,
                })
              }
            />
          </Group>
        </RecoveryPage>
      );
    case 'show': {
      const invite = stage.request.action === 'invite';
      return (
        <RecoveryPage
          key="show"
          {...common}
          title={invite ? msg("Invite someone nearby") : msg("Meet your helper")}
          body={
            invite
              ? msg("Pick someone who knows you and can say no under pressure. Ask them to open Restore or help → Help someone and scan here.")
              : msg("Ask a paired contact to open Help someone and scan here. Never share your recovery words.")
          }
          primary={{ label: msg("Scan their reply"), onPress: () => go({ ...stage, page: 'scan' }) }}
          secondary={{ label: msg("Cancel request"), onPress: home }}
        >
          <QR value={encode(stage.request)} />
          <CheckNumber request={stage.request} />
        </RecoveryPage>
      );
    }
    case 'help':
      return (
        <RecoveryPage
          key="help"
          practice
          back={mode === 'help' ? exit : home}
          title={msg("Help someone")}
          art={!helping.length && <RecoveryArt scene="helpers" />}
          body={msg("Meet in person. Scan their phone, then decide if you want to help. You don’t need a wallet.")}
          primary={{ label: msg("Scan their code"), onPress: () => go({ page: 'read' }) }}
          secondary={{ label: msg("Cancel"), onPress: mode === 'help' ? exit : home }}
        >
          <Tip
            icon={ShieldAlert}
            title={msg("Only scan a live request")}
            body={msg("Decline screenshots, messages or unexpected calls. Never ask for their card or recovery words.")}
          />
          {helping.length > 0 && (
            <Group title={msg("Cards you help with")} footer={msg("Select a card to stop helping on this phone.")}>
              {helping.map((h) => (
                <Choice
                  key={h.card}
                  icon={HandHeart}
                  title={msg("Sample card · {value1}", { value1: String(h.card.slice(-4)) })}
                  detail={msg("Your contact number · {value1}", { value1: String(h.id.slice(-4)) })}
                  onPress={() => forget({ ...data, helping: helping.filter((item) => item !== h) }, 'leave')}
                />
              ))}
            </Group>
          )}
        </RecoveryPage>
      );
    case 'read':
    case 'scan': {
      const reply = stage.page === 'scan';
      return (
        <RecoveryPage
          key="scanner"
          practice
          back={() => (reply ? go({ ...stage, page: 'show' }) : help())}
          title={reply ? msg("Scan their reply") : msg("Scan their request")}
          body={msg("Center the QR code on the other phone in the frame.")}
          secondary={{ label: msg("Cancel"), onPress: reply ? home : help }}
        >
          <PracticeScanner
            onScan={(raw) => {
              const result = reply ? readReply(raw, stage.request, data, Date.now()) : readRequest(raw, data, Date.now());
              if (typeof result === 'string') {
                void haptic.error();
                go({ page: 'problem', message: result, helping: !reply, retry: result === expired && reply ? undefined : stage });
              } else if ('next' in result) {
                void save(result.next, { page: stage.page === 'scan' && stage.request.action === 'invite' ? 'home' : 'done' });
              } else go({ page: 'consent', request: result });
            }}
          />
          {reply && <TextButton label={msg("Show my code again")} onPress={() => go({ ...stage, page: 'show' })} />}
        </RecoveryPage>
      );
    }
    case 'consent': {
      const invite = stage.request.action === 'invite';
      return (
        <RecoveryPage
          key="consent"
          practice
          back={help}
          title={invite ? msg("Be a practice contact?") : msg("Help them practice?")}
          body={
            invite
              ? msg("This phone saves the sample number. Remove it in Help someone. Pair again if you change phones.")
              : msg("You paired with this sample card before. This reply only completes a practice run.")
          }
          primary={{
            label: msg("The numbers match"),
            busy,
            onPress: () => {
              if (stage.request.until <= Date.now()) {
                go({ page: 'problem', message: expired, helping: true });
                return;
              }
              const card = stage.request.card;
              const previous = helping.find((h) => h.card === card);
              const id = previous?.id ?? sample();
              void save(previous ? data : { ...data, helping: [...helping, { card, id }] }, {
                page: 'reply',
                request: stage.request,
                id,
              });
            },
          }}
          secondary={{ label: msg("Decline"), onPress: help, disabled: busy }}
        >
          <CheckNumber request={stage.request} />
          <Tip
            icon={CheckCheck}
            title={msg("Do you recognize them?")}
            body={msg("Only continue if they’re here, you can see both screens and they’re using their own phone.")}
          />
        </RecoveryPage>
      );
    }
    case 'reply':
      return (
        <RecoveryPage
          key="reply"
          practice
          back={help}
          title={msg("Show them your reply")}
          body={msg("Ask them to tap Scan their reply and point their phone here. Wait until they see confirmation.")}
          primary={{ label: msg("Done"), onPress: help }}
        >
          <QR value={encode(stage.request, stage.id)} />
          <Body tone="muted">{msg("Your contact number ends in {value1}. No wallet data was shared.", { value1: String(stage.id.slice(-4)) })}</Body>
        </RecoveryPage>
      );
    case 'problem': {
      const leave = stage.helping ? help : home;
      const retryStage = stage.retry;
      return (
        <RecoveryPage
          key="problem"
          practice
          back={leave}
          title={msg("Practice paused")}
          body={stage.message}
          primary={retryStage
            ? { label: msg("Try again"), onPress: () => go(retryStage) }
            : { label: stage.helping ? msg("Back to helping") : msg("Back to contacts"), onPress: leave }}
          secondary={retryStage ? { label: msg("End practice"), onPress: leave } : undefined}
        />
      );
    }
    case 'done':
      return (
        <RecoveryPage
          key="done"
          {...common}
          title={msg("Practice complete")}
          body={msg("Your wallet hasn’t changed. This practice run didn’t make a backup.")}
          art={<RecoveryArt scene="complete" />}
          primary={{ label: msg("Done"), onPress: home }}
        >
          <Tip
            icon={KeyRound}
            title={msg("Keep your 24 words safe")}
            body={msg("Only your words can bring back your wallet key. Never give them to a helper.")}
          />
        </RecoveryPage>
      );
  }
}

function CheckNumber({ request }: { request: Request }) {
  return (
    <View className="items-center gap-1">
      <Text className="text-footnote text-muted-foreground">{msg("Compare on both phones")}</Text>
      <Text className="text-title font-semibold text-foreground" accessibilityLabel={request.check.split('').join(' ')}>
        {format(request.check)}
      </Text>
      <Text className="text-footnote text-muted-foreground">{msg("Expires at {displayDate}", { displayDate: String(displayDate(request.until, 'time')) })}</Text>
    </View>
  );
}
