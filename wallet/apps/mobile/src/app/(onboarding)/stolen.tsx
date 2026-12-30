import { msg } from '../../i18n/format';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Group } from '@/components/Group';
import { InfoButton } from '@/components/InfoButton';
import { CircleCheck } from '@/components/icons';
import { TextButton } from '@/components/ui';
import { Illustration } from '@/components/welcome/slides';
import { EmergencyAction } from '@/recovery/EmergencyAction';
import { RecoveryPage } from '@/recovery/RecoveryUI';
import { emptySafety } from '@/recovery/safetyProgress';
import { useSafety } from '@/recovery/useSafety';

const tasks = [
  { title: msg("Lock the lost phone"), body: msg("From a safe device, use Apple’s Find My or Google’s Find Hub. Mark the phone as lost.") },
  { title: msg("Block your SIM"), body: msg("Ask your phone company to block the SIM or eSIM so nobody can receive your sign-in codes.") },
  { title: msg("Sign out the lost phone"), body: msg("Start with email. In each app or website’s security settings, sign out the missing phone. Contact support if you can’t.") },
  { title: msg("Pause or replace cards"), body: msg("Contact each issuer through its official website or phone number. Ask it to pause the old card and help you get a new one.") },
];

export default function Stolen() {
  const { data: { phone }, ready, failed, update } = useSafety();
  const done = phone.filter(Boolean).length;
  return (
    <RecoveryPage guide art={<View className="w-full max-w-[190px] self-center"><Illustration scene="lost" compact /></View>}
      title={msg("Lost your phone?")}
      body={msg("Lock it first. Restoring Assert won’t lock it for you.")}
      info={{ title: msg("What gets saved?"), body: msg("Only your check marks stay on this device. Anyone who opens this guide here can see them. Marking a step doesn’t contact anyone or change a setting.") }}
      secondary={{ label: msg("Someone may have my 24 words"), onPress: () => router.push('/(onboarding)/exposed') }}
      primary={{ label: msg("Back to recovery"), onPress: () => router.canGoBack() ? router.back() : router.replace('/(onboarding)/recover') }}>
      <View className="gap-1">
        <View className="min-h-11 flex-row items-center justify-between px-1">
          <Text accessibilityLiveRegion="polite" className="flex-1 text-callout font-semibold text-muted-foreground">{ready ? msg("{done} of {length} done", { done: String(done), length: String(tasks.length) }) : msg("Your checklist")}</Text>
          {!!done && <TextButton tone="quiet" label={msg("Clear check marks")} onPress={() => update({ phone: emptySafety().phone })} />}
        </View>
        <Group>
          {tasks.map(({ title, body }, i) => <View key={title} className="flex-row items-center px-3">
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: phone[i], disabled: !ready }}
              disabled={!ready} className="min-h-14 flex-1 flex-row items-center gap-3 px-1 py-3 active:opacity-70"
              onPress={() => update({ phone: phone.map((value, j) => i === j ? !value : value) })}>
              {phone[i] ? <CircleCheck size={23} className="text-positive" /> : <View className="size-6 rounded-full border-2 border-border" />}
              <Text className="flex-1 text-body font-medium text-foreground">{title}</Text>
            </Pressable>
            <InfoButton title={title} body={body} />
          </View>)}
        </Group>
      </View>
      <Text accessibilityLiveRegion="polite" className="text-center text-footnote text-muted-foreground">
        {failed ? msg("Couldn’t save progress reliably. Keep your own list.") : msg("Tick what you’ve done. Saved only on this device.")}
      </Text>
      <EmergencyAction />
    </RecoveryPage>
  );
}
