import { msg } from '../i18n/format';
import { Text, View } from 'react-native';
import { CircleCheck, ShieldCheck, ShieldQuestion } from '@/components/icons';

export function BackupSummary({ ready, words, file, paused }: {
  ready: boolean; words: boolean; file?: boolean; paused: boolean;
}) {
  const title = paused ? msg("Your backup needs attention") : ready ? msg("Checks up to date") : msg("Let’s check your backup");
  const Icon = ready ? ShieldCheck : ShieldQuestion;
  return (
    <View className="gap-4 rounded-3xl bg-bolt/10 p-4">
      <View className="flex-row items-center gap-3">
        <Icon size={28} className="text-bolt" />
        <Text className="flex-1 font-heading text-headline text-foreground">{title}</Text>
      </View>
      <View className="flex-row gap-3">
        <Check label={msg("All 24 words")} done={words} />
        {file !== undefined && <Check label={msg("File opened")} done={file} />}
      </View>
    </View>
  );
}

function Check({ label, done }: { label: string; done: boolean }) {
  return (
    <View accessible accessibilityLabel={label + (done ? msg(", checked") : msg(", needs checking"))} className="flex-1 flex-row items-center gap-2">
      {done ? <CircleCheck size={18} className="text-positive" /> : <View className="size-4 rounded-full border border-muted-foreground" />}
      <Text className="shrink text-callout font-medium text-foreground">{label}</Text>
    </View>
  );
}
