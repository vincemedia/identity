import { msg } from '../../i18n/format';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Group } from '@/components/Group';
import { Details } from '@/components/Section';
import { LifeBuoy, ShieldCheck, Smartphone } from '@/components/icons';
import { Body, Field } from '@/components/ui';
import { messages, searchHelp } from '@/i18n';
import { Choice, RecoveryPage } from '@/recovery/RecoveryUI';

export default function Help() {
  const [query, search] = useState('');
  const topics = searchHelp(query);
  return <RecoveryPage title={messages.help} body={msg("Search on this phone. Leave out personal details.")}>
    <Field placeholder={messages.search} accessibilityLabel={messages.search} value={query} onChangeText={search}
      autoCorrect={false} autoComplete="off" maxLength={100} returnKeyType="search" />
    <View className="gap-2">
      {topics.map(([title, answer]) => <Details key={title} title={title!} icon={LifeBuoy}>
        <View className="px-4 pb-3"><Body>{answer}</Body></View>
      </Details>)}
      {!topics.length && <Body tone="muted">{msg("Try “chip”, “words” or “issuer”.")}</Body>}
    </View>
    <Group>
      <Choice title={msg("Lost or stolen phone")} icon={Smartphone} onPress={() => router.push('/(onboarding)/stolen')} />
      <Choice title={msg("Recovery and access")} icon={LifeBuoy} onPress={() => router.push('/recovery-progress')} />
      <Choice title={msg("Privacy")} icon={ShieldCheck} onPress={() => router.push('/privacy')} />
    </Group>
  </RecoveryPage>;
}
