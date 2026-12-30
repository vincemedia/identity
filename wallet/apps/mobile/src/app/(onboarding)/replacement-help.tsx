import { msg } from '../../i18n/format';
import { router } from 'expo-router';
import { Group } from '@/components/Group';
import { InfoButton } from '@/components/InfoButton';
import { IdCard, KeyRound, ShieldAlert, Smartphone } from '@/components/icons';
import { Illustration } from '@/components/welcome/slides';
import { EmergencyAction } from '@/recovery/EmergencyAction';
import { Choice, RecoveryPage } from '@/recovery/RecoveryUI';

export default function ReplacementHelp() {
  return (
    <RecoveryPage guide art={<Illustration scene="cards" compact />} title={msg("Replace a missing ID")}
      body={msg("Scanning your passport again won’t bring back your wallet or restore access to other apps.")}>
      <Group inset={46}>
        <InfoButton rowIcon={Smartphone} title={msg("Look for a saved copy")}
          body={msg("Check your old phone or identity file. Keep Assert installed. If you started a request, try again on the same phone.")} />
        <InfoButton rowIcon={IdCard} title={msg("Ask for a replacement")}
          body={msg("Replace a lost passport first. Contact the group that gave you your digital ID through their official website. Ask about any open requests, how to pause the old ID and what proof you need for a new one.")} />
        <InfoButton rowIcon={KeyRound} title={msg("Check where you use Assert")}
          body={msg("If you used Assert to sign in to an app or website, ask its support team how to get back in. You may lose access for good. Never share your 24 words or identity file.")} />
      </Group>
      <EmergencyAction />
      <Group>
        <Choice icon={ShieldAlert} title={msg("Someone may have my words")} onPress={() => router.push('/(onboarding)/exposed')} />
        <Choice icon={Smartphone} title={msg("My phone was stolen")} onPress={() => router.push('/(onboarding)/stolen')} />
      </Group>
    </RecoveryPage>
  );
}
