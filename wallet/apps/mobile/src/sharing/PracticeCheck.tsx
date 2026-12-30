import { msg } from '../i18n/format';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, Switch, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { InfoButton } from '@/components/InfoButton';
import { CircleCheck, EyeOff, Globe, ShieldCheck } from '@/components/icons';
import { usePalette } from '@/components/welcome/motion';
import { haptic } from '@/platform/haptics';
import { RecoveryPage, Tip } from '@/recovery/RecoveryUI';
import { CinemaArt } from './CinemaArt';
import type { Decision } from './history';

type PracticeDecision = Extract<Decision, 'age' | 'extra' | 'declined'>;

export function PracticeCheck({ decision, decide, back, note }: {
  decision?: PracticeDecision;
  decide: (choice: PracticeDecision) => void;
  back: () => void;
  note: ReactNode;
}) {
  const [extra, setExtra] = useState(false);
  const { height, width, fontScale } = useWindowDimensions();
  const compact = height < 720 || height < width || fontScale > 1.25;
  const reviewing = decision === undefined;
  const declined = decision === 'declined';
  const title = reviewing ? msg("Are you over 18?") : declined ? msg("You declined")
    : decision === 'extra' ? msg("Age and nationality") : msg("Age only");
  const body = reviewing ? msg("Choose what to show using made-up details. Nothing will be sent.")
    : declined ? msg("The cinema would get no answers.") : msg("Here’s what the cinema would see.");

  return (
    <RecoveryPage key={decision ?? 'request'} practice guide title={title} body={body} back={back}
      primary={reviewing
        ? { label: extra ? msg("Preview both answers") : msg("Preview age only"), onPress: () => decide(extra ? 'extra' : 'age') }
        : { label: msg("Done"), onPress: back }}
      secondary={reviewing
        ? { label: msg("Decline"), onPress: () => decide('declined') }
        : { label: msg("Sharing history"), onPress: () => router.push('/sharing-history') }}>
      <View className="overflow-hidden rounded-3xl bg-card">
        <View className={compact ? 'flex-row items-center justify-center gap-2 px-3 py-3' : 'items-center gap-2 px-4 py-5'}>
          <CinemaArt compact={compact} />
          <Text className={compact
            ? 'shrink font-heading text-headline font-semibold text-foreground'
            : 'text-center font-heading text-title font-semibold text-foreground'}>{msg("Example Cinema")}</Text>
        </View>
        <Perforation />
        <View className={compact ? 'px-4 pb-2' : 'px-5 pb-3'}>
          {declined ? (
            <View className="min-h-16 flex-row items-center justify-center gap-2">
              <EyeOff size={20} className="text-muted-foreground" />
              <Text className="shrink text-body font-semibold text-foreground">{msg("No answers selected")}</Text>
            </View>
          ) : (
            <>
              <Answer icon={CircleCheck} label={msg("Over 18")} value={msg("Yes")} hint={reviewing ? msg("Required") : undefined} />
              {(reviewing || decision === 'extra') && <View className="h-px bg-border" />}
              {reviewing ? (
                <Pressable accessibilityRole="switch" accessibilityState={{ checked: extra }}
                  accessibilityLabel={msg("Include Canadian nationality, optional")}
                  onPress={() => { void haptic.select(); setExtra(value => !value); }}
                  className="rounded-2xl active:bg-secondary/60">
                  <Answer icon={Globe} label={msg("Nationality")} hint={msg("Canadian · Optional")}
                    value={<View pointerEvents="none">
                      <Switch accessible={false} value={extra} trackColor={{ true: '#0644FF' }} thumbColor="#FFFFFF" />
                    </View>} />
                </Pressable>
              ) : decision === 'extra' && <Answer icon={Globe} label={msg("Nationality")} value={msg("Canadian")} />}
            </>
          )}
        </View>
      </View>
      {note}
      {reviewing ? (
        compact ? <InfoButton showTitle title={msg("What stays private?")}
          body={msg("The cinema wouldn’t see your birthday, passport number, address or photo. You choose whether to include your nationality.")} /> :
          <Tip icon={EyeOff} title={msg("Stays private")} body={msg("Your birthday, passport number, address and photo.")} />
      ) : (
        <Tip icon={ShieldCheck} title={msg("Nothing was sent")}
          body={msg("This was a practice run with made-up details.")}
          info={{ title: msg("What gets saved?"), body: msg("Sharing history lists your last 20 choices on this phone and when you made them. You can clear the list at any time.") }} />
      )}
    </RecoveryPage>
  );
}

function Answer({ icon: Icon, label, value, hint }: {
  icon: typeof Globe; label: string; value: ReactNode; hint?: string;
}) {
  const { width, fontScale } = useWindowDimensions();
  const stack = typeof value === 'string' && (width - 140) / fontScale < 180;
  const answer = typeof value === 'string'
    ? <Text className="text-body font-semibold text-foreground">{value}</Text> : value;
  return (
    <View className="min-h-16 flex-row items-center gap-3 py-3">
      <View aria-hidden className="size-9 items-center justify-center rounded-full bg-bolt/10">
        <Icon size={20} strokeWidth={1.8} className="text-bolt" />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="text-body text-foreground">{label}</Text>
        {hint && <Text className="text-footnote text-muted-foreground">{hint}</Text>}
        {stack && answer}
      </View>
      {!stack && answer}
    </View>
  );
}

function Perforation() {
  const { border } = usePalette();
  return (
    <View aria-hidden className="h-5 flex-row items-center gap-2">
      <View className="-ml-2.5 size-5 rounded-full bg-background" />
      <View className="flex-1">
        <Svg height={2} width="100%">
          <Line x1="0" x2="100%" y1="1" y2="1" stroke={border} strokeWidth={1.5} strokeDasharray="5 5" />
        </Svg>
      </View>
      <View className="-mr-2.5 size-5 rounded-full bg-background" />
    </View>
  );
}
