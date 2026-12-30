import { msg } from '../../../i18n/format';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { setAfterBackup, takeAfterBackup } from '@/backup/session';
import { InfoButton } from '@/components/InfoButton';
import { RecoveryArt } from '@/recovery/RecoveryArt';
import { Button, Screen, TextButton } from '@/components/ui';

export default function Done() {
  // Only an explicit tap on the scan button should resume the pending scan.
  const [after] = useState(takeAfterBackup);
  return (
    <Screen
      title={msg("Four words checked")}
      body={msg("Keep your paper somewhere safe, away from your phone.")}
      toolbar={<View className="flex-1 items-end"><ViewInfo /></View>}
      art={<RecoveryArt scene="ready" />}
      footer={
        <>
          <Button size="lg" label={after === 'scan' ? msg("Scan my passport") : msg("Done")} onPress={() => {
            setAfterBackup(after);
            router.dismissTo('/');
          }} />
          <TextButton label={msg("Check all 24 words")} onPress={() => router.dismissTo('/check-backup')} />
        </>
      }
    />
  );
}

function ViewInfo() {
  return (
    <InfoButton title={msg("Why check all 24 words?")}
      body={msg("You checked one word from each group. Check all 24 to catch other mistakes on your paper. This won’t change your wallet.\\n\\nTo get your ID and certificates back, you’ll also need your saved identity file. Store it separately.")} />
  );
}
