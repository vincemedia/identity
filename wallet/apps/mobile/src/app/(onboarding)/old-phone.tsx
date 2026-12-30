import { msg } from '../../i18n/format';
import { router } from 'expo-router';
import { Group } from '@/components/Group';
import { InfoButton } from '@/components/InfoButton';
import { CheckCheck, KeyRound, Smartphone } from '@/components/icons';
import { RecoveryArt } from '@/recovery/RecoveryArt';
import { RecoveryPage } from '@/recovery/RecoveryUI';

export default function OldPhone() {
  return (
    <RecoveryPage guide
      title={msg("Bring your wallet here")}
      art={<RecoveryArt scene="phones" />}
      body={msg("On your old phone, open Recovery → Move to a new phone. Save the encrypted file you receive here.")}
      primary={{ label: msg("Choose identity file"), onPress: () => router.push('/(onboarding)/restore-file') }}
      secondary={{ label: msg("Use only my 24 words"), onPress: () => router.push('/(onboarding)/restore') }}
    >
      <Group inset={46}>
        <InfoButton rowIcon={Smartphone} title={msg("How do I get the file?")}
          body={msg("From your old phone, choose Send encrypted file. Use AirDrop or Quick Share to send it to yourself. You can also use a private folder both phones can open. Keep the old phone until everything works here.")} />
        <InfoButton rowIcon={KeyRound} title={msg("Find your 24 words")}
          body={msg("Your words bring back the wallet key. You also need the file for your ID and cards. Write the words down in private. Never send them or take a screenshot.")} />
        <InfoButton rowIcon={CheckCheck} title={msg("Check both phones match")}
          body={msg("On the old phone, tap Show comparison code. Scan it with this phone, or compare every group of letters and numbers by hand. Stop if any group is different.")} />
      </Group>
    </RecoveryPage>
  );
}
