import { msg } from '../../i18n/format';
import { router } from 'expo-router';
import { View } from 'react-native';
import { Group } from '@/components/Group';
import { Details } from '@/components/Section';
import { Eye, EyeOff, IdCard, KeyRound, ListChecks, ShieldCheck, Smartphone } from '@/components/icons';
import { Body } from '@/components/ui';
import { setDiscreet, useDiscreet } from '@/identity/discreet';
import { Choice, RecoveryPage } from '@/recovery/RecoveryUI';

export default function Privacy() {
  const hidden = useDiscreet();
  return <RecoveryPage title={msg("Privacy")} body={msg("Choose what’s visible when you open Assert.")}>
    <Group>
      <Choice icon={hidden ? EyeOff : Eye} title={hidden ? msg("Show card details") : msg("Hide card details")}
        detail={hidden ? msg("Hidden on Home and in Settings") : msg("Visible on Home and in Settings")} onPress={() => void setDiscreet(!hidden)} />
      <Choice icon={ListChecks} title={msg("Sharing history")} detail={msg("Review one-time decisions")} onPress={() => router.push('/sharing-history')} />
    </Group>
    <View className="gap-2">
      <Details icon={Smartphone} title={msg("On this phone")}>
        <Body>{msg("Your wallet keeps your keys and cards here. If you chose a passport photo, you can remove it in Settings. Hiding details doesn’t lock the wallet or hide them on other screens.")}</Body>
      </Details>
      <Details icon={KeyRound} title={msg("In your saved file")}>
        <Body>{msg("Your encrypted file can include ID records, signed cards, past requests and removal history. Keep it separate from the 24 words that unlock it. Copies outside Assert stay where you saved them.")}</Body>
      </Details>
      <Details icon={IdCard} title={msg("With a verification service")}>
        <Body>{msg("If you ask a service to issue your card, it sees the passport code lines and signed chip data. It keeps your wallet ID, card number and request status. Signing on this phone skips that service.")}</Body>
      </Details>
      <Details icon={Eye} title={msg("In public")}>
        <Body>{msg("A digital ID published on the network leaves a permanent record. Others can link activity that uses the same ID. Your passport photo, name and recovery words aren’t published with it.")}</Body>
      </Details>
      <Details icon={ShieldCheck} title={msg("When you show a card")}>
        <Body>{msg("Each live check needs your approval. The service can link both wallets. The other phone gets a one-time result. It can keep a copy of what it saw.")}</Body>
      </Details>
    </View>
  </RecoveryPage>;
}
