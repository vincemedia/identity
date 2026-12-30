import { msg } from '../../i18n/format';
import { router } from 'expo-router';
import { Group } from '@/components/Group';
import { InfoButton } from '@/components/InfoButton';
import { KeyRound, LifeBuoy, Smartphone } from '@/components/icons';
import { Illustration } from '@/components/welcome/slides';
import { RecoveryPage } from '@/recovery/RecoveryUI';

export default function UnlockHelp() {
  return (
    <RecoveryPage guide art={<Illustration scene="lost" compact />} title={msg("Can’t unlock Assert?")}
      body={msg("Keep Assert installed and your screen lock on. Resetting this phone could erase your only key.")}
      primary={{ label: msg("I have my 24 words"), onPress: () => router.push('/(onboarding)/restore') }}
      secondary={{ label: msg("Other recovery options"), onPress: () => router.dismissTo('/(onboarding)/recover') }}>
      <Group inset={46}>
        <InfoButton rowIcon={Smartphone} title={msg("Try your phone passcode")}
          body={msg("Wait for any timer to end. If face or fingerprint unlock fails, look for a passcode option. Some older Android phones need a fingerprint.")} />
        <InfoButton rowIcon={KeyRound} title={msg("Forgot your passcode?")}
          body={msg("Assert can’t reset it. Ask your phone maker for help before you reset anything.")} />
        <InfoButton rowIcon={LifeBuoy} title={msg("Check another phone")}
          body={msg("Look for another phone that opens your wallet, or use your 24 words on a phone you trust. Without either, nobody can get your key back. Practice contacts can’t unlock it.")} />
      </Group>
    </RecoveryPage>
  );
}
