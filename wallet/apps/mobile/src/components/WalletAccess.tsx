import { msg } from '../i18n/format';
import type { ReactNode } from 'react';
import { StatusBar, Text, View, useColorScheme, useWindowDimensions } from 'react-native';
import { KeyRound } from './icons';
import { InfoButton } from './InfoButton';
import { Page } from './Page';
import { useShortAndWide, WIDE_COLUMN_MAX } from './layout';
import { BackButton, Button, TextButton } from './ui';
import { AssertLogo } from './welcome/AssertLogo';
import { SetupActivity } from './welcome/CreatingWallet';
import { Illustration } from './welcome/slides';

type Action = { label: string; onPress: () => void };
type AccessProps = {
  onBack?: () => void;
  title: string;
  body: string;
  busy?: boolean;
  inTab?: boolean;
  children?: ReactNode;
} & ({
  scene: 'creating';
  primary?: never;
  secondary?: never;
} | {
  scene: 'unlock' | 'paused' | 'setup';
  primary: Action & { disabled?: boolean };
  secondary: Action & { tone?: 'quiet' | 'destructive'; disabled?: boolean };
});

/** Only generic art and instructions are visible before the device check succeeds. */
export function WalletAccessPage({ scene, onBack, title, body, primary, secondary, busy, inTab, children }: AccessProps) {
  const dark = useColorScheme() === 'dark';
  const wide = useShortAndWide();
  const { height, fontScale } = useWindowDimensions();
  const compact = height < 620 || fontScale > 1.5;
  return (
    <Page
      edges={inTab ? ['top'] : undefined}
      max={WIDE_COLUMN_MAX}
      className="px-6 pb-4"
      contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 24 }}
      header={onBack ? (
        <View className="flex-row items-center justify-between pt-4">
          <BackButton onPress={onBack} />
          <AssertLogo />
          <View className="size-9" />
        </View>
      ) : compact ? undefined : (
        <View className="items-center pt-8">
          <AssertLogo />
        </View>
      )}
      footer={scene === 'creating' ? (
        <View className="flex-row items-center justify-center gap-2 py-3">
          <KeyRound size={16} className="text-muted-foreground" />
          <Text className="shrink text-center text-footnote text-muted-foreground">{msg("Your wallet key is created on this phone.")}</Text>
        </View>
      ) : (
        <View className="w-full max-w-[420px] gap-1 self-center pt-3">
          <Button size="lg" {...primary} busy={busy} />
          <TextButton tone="quiet" disabled={busy} {...secondary} />
        </View>
      )}
    >
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <View className={wide ? 'flex-row items-center gap-8' : 'items-center gap-5'}>
        <View className={wide ? 'flex-1' : 'w-full'}>
          <Illustration scene={scene} compact={compact || (scene !== 'unlock' && height < 740)} />
        </View>
        <View className={wide ? 'flex-1 gap-3' : 'w-full max-w-[360px] gap-3'}>
          <Text
            accessibilityRole="header"
            accessibilityState={scene === 'creating' ? { busy: true } : undefined}
            textBreakStrategy="balanced"
            className="text-center font-heading text-display text-foreground"
          >
            {title}
          </Text>
          <Text
            accessibilityLiveRegion="polite"
            textBreakStrategy="balanced"
            className="text-center text-headline text-muted-foreground"
          >
            {body}
          </Text>
          {children}
        </View>
      </View>
    </Page>
  );
}

export function SettingUpWalletScreen() {
  return (
    <WalletAccessPage
      scene="creating"
      title={msg("Setting up your wallet")}
      body={msg("Your phone may ask you to unlock it more than once.")}
    >
      <SetupActivity />
    </WalletAccessPage>
  );
}

export function UnlockScreen({ busy, message, onUnlock, onHelp }: {
  busy: boolean;
  message?: string;
  onUnlock: () => void;
  onHelp: () => void;
}) {
  return (
    <WalletAccessPage
      scene="unlock"
      title={msg("Unlock your wallet")}
      body={message ?? msg("Use your screen lock to continue.")}
      busy={busy}
      primary={{ label: message ? msg("Try again") : msg("Unlock"), onPress: onUnlock }}
      secondary={{ label: msg("Can’t unlock?"), onPress: onHelp }}
    />
  );
}

/** Only startup and restore can resume saved work. A retry elsewhere just retries the current check. */
export function SetupPausedScreen({ onCheck, retryOnly, secondary, busy, inTab, children }: {
  onCheck: () => void;
  retryOnly?: boolean;
  secondary: Action;
  busy?: boolean;
  inTab?: boolean;
  children?: ReactNode;
}) {
  return (
    <WalletAccessPage
      scene="paused"
      title={busy ? msg("Checking your wallet") : msg("Setup paused")}
      body={busy ? msg("Keep Assert open. Unlock your phone if asked.")
        : retryOnly ? msg("If this keeps happening, close and reopen Assert. Keep the app installed.")
        : msg("We’ll check which wallet is ready on this phone. Keep Assert installed.")}
      busy={busy}
      inTab={inTab}
      primary={{ label: retryOnly ? msg("Try again") : msg("Check saved wallet"), onPress: onCheck }}
      secondary={secondary}
    >
      {!busy && (
        <InfoButton showTitle title={msg("Why keep Assert installed?")}
          body={msg("Removing Assert could erase your only wallet key. If you saved your 24 words, keep them private. You can use them to restore your key on another trusted phone.")} />
      )}
      {children}
    </WalletAccessPage>
  );
}

export function ReviewSetupScreen({ busy, message, onKeep, onDiscard }: {
  busy: boolean;
  message?: string;
  onKeep: () => void;
  onDiscard: () => void;
}) {
  return (
    <WalletAccessPage
      scene="paused"
      title={msg("Discard this setup?")}
      body={msg("This removes the unfinished wallet key from this phone. Any previous wallet and its records stay here.")}
      primary={{ label: msg("Keep setup"), disabled: busy, onPress: onKeep }}
      secondary={{ label: msg("Discard unfinished setup"), tone: 'destructive', disabled: busy, onPress: onDiscard }}
    >
      <Text textBreakStrategy="balanced" className="text-center text-footnote text-muted-foreground">{msg("Assert sets aside any unused encrypted setup file. Keep your written backup.")}</Text>
      {message && <Text accessibilityLiveRegion="polite" className="text-center text-body text-destructive">{message}</Text>}
    </WalletAccessPage>
  );
}
