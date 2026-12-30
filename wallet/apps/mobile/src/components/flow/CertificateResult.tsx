import { msg } from '../../i18n/format';
import { useState, type ReactNode } from 'react';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import { useDiscreet } from '@/identity/discreet';
import { exitFlow } from '@/flow/exitFlow';
import type { IdentityCardData } from '@/identity/card';
import { IdentityCard } from '../home/IdentityCard';
import { BadgeCheck } from '../icons';
import { OnboardingStep } from '../OnboardingStep';
import { Details } from '../Section';
import { Body, Button, Screen, TextButton } from '../ui';
import { Illustration } from '../welcome/slides';

export function CertificateResult({ card, photo, children, first = false, preview = false }: {
  first?: boolean;
  preview?: boolean;
  card: IdentityCardData;
  photo: string | null;
  children: ReactNode;
}) {
  const discreet = useDiscreet();
  const [revealed, reveal] = useState(false);
  usePrivateScreen(() => reveal(false));
  const hidden = discreet && !revealed;
  return (
    <Screen title={msg("Saved to your wallet")}
      body={card.selfSigned
        ? msg("You signed this card on your phone. No outside service checked it.")
        : msg("The issuer checked the signature on your passport chip before issuing this card.")}
      footer={<Button size="lg" label={msg("Done")} onPress={exitFlow} />}>
      <IdentityCard confirm={!preview} card={card} photo={photo} hidden={hidden} arrival={first ? 'first' : 'issued'} />
      {discreet && <TextButton label={hidden ? msg("Show card details") : msg("Hide card details")} onPress={() => reveal(!revealed)} />}
      {!hidden && <Details icon={BadgeCheck} title={msg("Card details")}>{children}</Details>}
      <Body tone="muted">{msg("Tap this card’s badge to see what was checked.")}</Body>
    </Screen>
  );
}

export function CertificateProgress({ local = false, error, retry }: {
  local?: boolean;
  error: string | null;
  retry: () => void;
}) {
  return (
    <OnboardingStep back={false} icon={BadgeCheck} art={<Illustration scene={error ? 'cards' : 'check'} compact />}
      title={error ? msg("Certificate setup paused") : local ? msg("Signing your card") : msg("Requesting your card")}
      body={error ?? (local ? msg("Your wallet is signing the certificate on this phone.") : msg("Waiting for the verification service to issue your passport certificate."))}
      primary={error ? { label: local ? msg("Try again") : msg("Send details again"), onPress: retry } : undefined}
      secondary={error || local ? { label: msg("Cancel"), onPress: exitFlow } : undefined}
    />
  );
}
