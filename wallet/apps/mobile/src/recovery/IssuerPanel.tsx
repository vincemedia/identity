import { msg, displayDate } from '../i18n/format';
import { AuthFetch } from '@bsv/sdk';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import { Sheet } from '@/components/Sheet';
import { ShieldQuestion } from '@/components/icons';
import { Body, Button, TextButton } from '@/components/ui';
import { chain } from '@/config';
import { listPassportCertificates } from '@/certificate/decrypt';
import { shortSerial } from '@/certificate/display';
import { requireCertifier } from '@/platform/certifierStore';
import { rememberWarning } from '@/platform/identityIntent';
import { withIdentityRecords } from '@/platform/wallet';
import { askIssuer, issuerLabels, type Action, type IssuerState } from './issuerStatus';
import { Tip } from './RecoveryUI';

export function IssuerPanel({ serial, issuer, unchecked, warning, onWarning }: {
  serial: string; issuer: string; unchecked: boolean; warning?: string; onWarning: (value?: string) => void;
}) {
  const [result, setResult] = useState<{ state: IssuerState; time: number }>();
  const [confirm, setConfirm] = useState<Action>();
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState(false);
  const running = useRef(false);
  const session = usePrivateScreen(() => { setConfirm(undefined); setResult(undefined); fail(false); });
  async function send(action: Action) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setConfirm(undefined);
    fail(false);
    setResult(undefined);
    const live = session();
    try {
      const state = await withIdentityRecords(msg("Check with your issuer"), live, async (wallet, _db, active) => {
        const target = await requireCertifier();
        const subject = (await wallet.getPublicKey({ identityKey: true })).publicKey;
        const held = (await listPassportCertificates(wallet)).find(c => c.serialNumber === serial);
        if (!held || held.subject !== subject || issuer === subject || target.identityKey !== issuer ||
            held.certifier !== issuer || !active()) throw new Error();
        const response = await askIssuer(new AuthFetch(wallet), target, chain(), serial, action);
        await rememberWarning(subject, serial, response);
        return response;
      });
      if (live()) {
        setResult({ state, time: Date.now() });
        if (state !== 'unknown') onWarning(state === 'issued' ? undefined : issuerLabels[state]);
      }
    } catch { if (live()) fail(true); }
    finally { running.current = false; setBusy(false); }
  }
  const state = result?.state;
  const message = state === 'replacement-requested' ? msg("Contact the issuer to prove who you are and finish getting a new card.")
    : state === 'paused' ? msg("Ask your issuer before using this card again.")
    : state === 'replaced' || state === 'revoked' ? msg("Stop using this card.")
    : state === 'issued' ? msg("Each service decides whether to accept this card.")
    : unchecked ? msg("We can read the saved details, but can’t confirm who issued this card. Check with the issuer before using it.")
    : msg("This phone can read the card. Only the issuer can say if it still works.");
  return <View className="gap-3 rounded-3xl bg-card p-5">
    <Tip icon={ShieldQuestion} title={state ? issuerLabels[state] : unchecked ? msg("Issuer not confirmed") : msg("Check with your issuer")}
      body={message} info={{ title: msg("What can the issuer do?"), body: msg("A pause affects this card on every phone where services check with this issuer. Offline copies may still work. Your wallet key still works. Pausing a card won’t sign you out of apps or websites.\n\nOlder cards and some issuers don’t support these checks. If you can’t get an answer, contact the issuer directly.") }} />
    {warning && (!state || state === 'unknown') && <Body tone="error">{msg("Last warning · {warning}", { warning: String(warning) })}</Body>}
    {result && <Body tone="muted">{msg("Reply received {displayDate}", { displayDate: String(displayDate(result.time, 'both')) })}</Body>}
    {error && <Body tone="error">{msg("No confirmed reply. Check again or contact the issuer. A request may have gone through.")}</Body>}
    <Button label={result ? msg("Check again") : msg("Check card status")} variant="secondary" busy={busy} onPress={() => setConfirm('check')} />
    {state === 'issued' && <TextButton label={msg("Pause this card")} onPress={() => setConfirm('pause')} />}
    {(state === 'issued' || state === 'paused') && <TextButton label={msg("Ask for a replacement")} onPress={() => setConfirm('replace')} />}
    <Sheet open={!!confirm} onClose={() => setConfirm(undefined)}
      title={confirm === 'check' ? msg("Ask the issuer?") : confirm === 'pause' ? msg("Pause on all phones?") : msg("Pause and ask for a new card?")}
      body={msg("Assert shares your wallet ID and card number {shortSerial} with its issuer.", { shortSerial: String(shortSerial(serial)) }) +
        (confirm === 'check' ? msg(" Your passport details stay here.") : msg(" This affects every copy where services check with the issuer. Only the issuer can turn it back on. Your old wallet key still works."))}>
      <Button label={confirm === 'check' ? msg("Check now") : confirm === 'pause' ? msg("Pause card") : msg("Pause and request")} onPress={() => confirm && void send(confirm)} />
      <TextButton label={msg("Cancel")} onPress={() => setConfirm(undefined)} />
    </Sheet>
  </View>;
}
