import { msg } from '../../../i18n/format';
import { useCallback, useContext } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { Text, View } from 'react-native';
import { ReviewContext } from '@/backup/review';
import { BlankCard } from '@/backup/BlankCard';
import { dropWords, setAfterBackup } from '@/backup/session';
import { EyeOff, LifeBuoy, PenLine, ShieldCheck } from '@/components/icons';
import { Illustration } from '@/components/welcome/slides';
import { OnboardingStep } from '@/components/OnboardingStep';
import { backupInfo } from '@/recovery/topics';

export default function BackupIntro() {
  const review = useContext(ReviewContext);
  useFocusEffect(useCallback(() => { dropWords(); review?.clear(); }, [review]));
  return (
    <OnboardingStep
      icon={LifeBuoy}
      art={<Illustration scene="key" compact />}
      back="close"
      title={msg("Save your 24 words")}
      info={backupInfo}
      body={msg("You’ll need them to open your wallet on a new phone. Assert can’t reset them.")}
      primary={{ label: msg("I’m ready"), onPress: () => router.push('/backup/reveal') }}
      secondary={{ label: msg("Do this later"), onPress: () => { setAfterBackup(null); router.back(); } }}
    >
      <View className="gap-3">
        <Tip icon={PenLine} text={msg("Grab a pen and paper.")} />
        <Tip icon={EyeOff} text={msg("Find a private spot. Use headphones with a screen reader.")} />
        <Tip icon={ShieldCheck} text={msg("No photos or digital copies.")} />
      </View>
      <BlankCard />
    </OnboardingStep>
  );
}

function Tip({ icon: Icon, text }: { icon: typeof LifeBuoy; text: string }) {
  return (
    <View className="flex-row items-center gap-3">
      <View className="size-9 items-center justify-center rounded-xl bg-bolt/10">
        <Icon className="text-bolt" size={17} />
      </View>
      <Text className="flex-1 text-callout font-medium text-foreground">{text}</Text>
    </View>
  );
}
