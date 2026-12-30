import { msg } from '../i18n/format';
import { useEffect, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { BadgeCheck, CircleCheck, EyeOff, ShieldCheck, Smartphone } from '@/components/icons';
import { RecoveryPage } from '@/recovery/RecoveryUI';
import { RecoveryArt } from '@/recovery/RecoveryArt';
import { QR } from '@/recovery/PracticeVisuals';

export const requestLabel = (id: string) => id.slice(0, 8).toUpperCase();

function Line({ icon: Icon, title, detail }: { icon: typeof EyeOff; title: string; detail: string }) {
  return (
    <View className="flex-row items-start gap-3">
      <View className="size-10 items-center justify-center rounded-full bg-bolt/10"><Icon size={20} className="text-bolt" /></View>
      <View className="flex-1 gap-1">
        <Text className="text-body font-semibold text-foreground">{title}</Text>
        <Text className="text-callout text-muted-foreground">{detail}</Text>
      </View>
    </View>
  );
}

function RequestBadge({ id }: { id: string }) {
  return (
    <View className="flex-row items-center justify-center gap-2 self-center rounded-full bg-bolt/10 px-5 py-2">
      <Smartphone size={17} className="text-bolt" />
      <Text selectable={false} className="text-center text-headline font-semibold tracking-widest text-bolt">{requestLabel(id)}</Text>
    </View>
  );
}

export function Disclosure({ host, serial }: { host: string; serial?: string }) {
  return (
    <View className="gap-4 rounded-3xl bg-card p-5">
      <Line icon={BadgeCheck} title={serial ? msg("They get one answer") : msg("You get one answer")}
        detail={msg("Whether the card is on file and isn’t paused.")} />
      <View className="h-px bg-border" />
      <Line icon={EyeOff} title={msg("Kept private")} detail={msg("Name, age, passport number and photo.")} />
      <Line icon={ShieldCheck} title={host} detail={serial
        ? msg("The issuer sees both wallet IDs and your card number · {serial}", { serial: String(serial) })
        : msg("The issuer sees both wallet IDs and the card number.")} />
    </View>
  );
}

export function PendingRequest({ id, value, deadline, busy, onCancel, check, restart, leave, note }: {
  id: string; value: string; deadline: number; busy: boolean; onCancel: () => void;
  check: () => void; restart: () => void; leave: boolean; note: ReactNode;
}) {
  const [now, setNow] = useState(Date.now);
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);
  if (!seconds) return <RecoveryPage title={msg("This code has expired")} body={msg("Create a new code to try again.")}
    back={onCancel} primary={{ label: msg("New request"), busy, onPress: restart }} secondary={{ label: msg("Done"), onPress: onCancel, disabled: busy }} />;
  return (
    <RecoveryPage guide title={msg("Compare both phones")} body={msg("Ask them to scan and match the code. Then check their answer.")} back={onCancel}
      primary={{ label: msg("Check result"), busy, onPress: check }}
      secondary={{ label: leave ? msg("Leave request") : msg("Cancel request"), disabled: busy, onPress: onCancel }}>
      <View className="items-center gap-3 rounded-3xl bg-card p-4">
        <QR value={value} label={msg("One-time card request")} />
        <RequestBadge id={id} />
        <Text className="text-callout font-medium text-muted-foreground" style={{ fontVariant: ['tabular-nums'] }}>
          {msg("{time} left", { time: Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0') })}</Text>
      </View>
      {note}
    </RecoveryPage>
  );
}

export function ReceiptCard({ id, host, verified }: { id: string; host: string; verified: boolean }) {
  return (
    <View className="items-center gap-3 rounded-3xl bg-card px-4 py-5">
      {verified && <RecoveryArt scene="complete" />}
      <View className="flex-row items-center gap-2">
        {verified && <CircleCheck size={18} className="text-positive" />}
        <Text className="shrink text-center text-body font-semibold text-foreground">{host}</Text>
      </View>
      <RequestBadge id={id} />
    </View>
  );
}

export function ConsentPage({ host, id, serial, back, approve, decline, busy, note }: {
  host: string; id: string; serial: string; back: () => void; approve: () => void; decline: () => void;
  busy: boolean; note?: ReactNode;
}) {
  return <RecoveryPage guide title={msg("Share card status?")} back={back}
    body={msg("Match this code in person. Assert can’t identify the other wallet’s owner.")}
    info={{ title: msg("What does approval mean?"), body: msg("They can collect one answer and keep it. This doesn’t prove your age or confirm who’s holding the phone.") }}
    primary={{ label: msg("Unlock and share once"), busy, onPress: approve }}
    secondary={{ label: msg("Decline"), disabled: busy, onPress: decline }}>
    <RequestBadge id={id} />
    <Disclosure host={host} serial={serial} />
    <Text className="text-center text-callout text-muted-foreground">{msg("They can keep the result.")}</Text>{note}
  </RecoveryPage>;
}
