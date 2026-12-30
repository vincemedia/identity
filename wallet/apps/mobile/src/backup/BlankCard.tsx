import { msg } from '../i18n/format';
import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { TextButton } from '@/components/ui';

// A fixed, blank asset. This export has no access to the wallet or its words.
export function BlankCard() {
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');

  async function save() {
    setStatus('saving');
    try {
      const asset = await Asset.fromModule(require('../../assets/Assert-Recovery-Card.pdf')).downloadAsync();
      if (!asset.localUri) throw new Error('Card unavailable');
      const bytes = await new File(asset.localUri).bytes();
      const folder = await Directory.pickDirectoryAsync();
      const output = folder.createFile('Assert-Recovery-Card.pdf', 'application/pdf');
      output.write(bytes);
      if ((await output.bytes()).length !== bytes.length) throw new Error('Incomplete file');
      setStatus('saved');
    } catch (e) {
      setStatus(e instanceof Error && /cancel/i.test(e.message) ? 'idle' : 'failed');
    }
  }

  return (
    <View className="items-center">
      {status === 'saved' ? <Text accessibilityLiveRegion="polite" className="text-center text-callout text-muted-foreground">{msg("Blank PDF saved. Print it and fill it in by hand.")}</Text> : <TextButton disabled={status === 'saving'} onPress={() => void save()}
        label={status === 'saving' ? msg("Saving…") : msg("Save a blank card to print")} />}
      {status === 'failed' && <Text accessibilityRole="alert" className="text-center text-callout text-muted-foreground">{msg("Couldn’t save the blank card. Plain paper works too.")}</Text>}
    </View>
  );
}
