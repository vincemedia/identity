import { msg } from '../i18n/format';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { TextButton } from '@/components/ui';
import { dropWords } from './session';

/** Mount only while sensitive content is visible. An explicit extension
 * gives another full interval, including for screen reader users. */
export function WordTimeout({ hide, deadline, onExtend }: { hide: () => void; deadline?: number; onExtend?: () => void }) {
  const [interval, extend] = useState(0);
  const [warnedAt, setWarnedAt] = useState<number>();
  const warning = warnedAt === (deadline ?? interval);
  const reset = useRef(hide);
  const end = useRef(0);
  useEffect(() => { reset.current = hide; }, [hide]);
  useEffect(() => {
    end.current = deadline ?? Date.now() + 120_000;
    const remaining = end.current - Date.now();
    const warn = setTimeout(() => setWarnedAt(deadline ?? interval), Math.max(0, remaining - 30_000));
    const expire = setTimeout(() => {
      dropWords();
      reset.current();
    }, Math.max(0, remaining));
    return () => {
      clearTimeout(warn);
      clearTimeout(expire);
    };
  }, [interval, deadline]);
  if (!warning) return null;
  return (
    <View className="items-center">
      <Text accessibilityLiveRegion="polite" accessibilityRole="alert"
        className="text-center text-footnote text-muted-foreground">{msg("Your words will hide soon.")}</Text>
      <TextButton label={msg("I need more time")} onPress={() => {
        if (Date.now() >= end.current) return;
        onExtend?.();
        extend(n => n + 1);
      }} />
    </View>
  );
}
