import { msg } from '../../i18n/format';
import { router, useFocusEffect } from 'expo-router';
import { useState, useCallback, useRef } from 'react';
import { Text } from 'react-native';
import { usePrivateScreen } from '@/backup/usePrivateScreen';
import type { WalletInterface } from '@bsv/sdk';
import { listPassportCertificates } from '@/certificate/decrypt';
import { shortSerial } from '@/certificate/display';
import { Group } from '@/components/Group';
import { IdCard, ListChecks, PlayCircle, ScanLine, ShieldCheck } from '@/components/icons';
import { Body, Spinner } from '@/components/ui';
import { chain } from '@/config';
import { serviceAuth } from '@/flow/setupCheck';
import type { Held } from '@/identity/home';
import { useHeldCertificates } from '@/identity/useHeldCertificates';
import type { Certifier } from '@/issuer/certifierChoice';
import { loadCertifier, requireCertifier } from '@/platform/certifierStore';
import { withIdentityRecords, withWalletSession } from '@/platform/wallet';
import { ConsentPage, Disclosure, PendingRequest, ReceiptCard } from '@/sharing/Presentation';
import { PracticeScanner } from '@/recovery/PracticeVisuals';
import { RecoveryArt } from '@/recovery/RecoveryArt';
import { Choice, RecoveryPage, Tip } from '@/recovery/RecoveryUI';
import { PracticeCheck } from '@/sharing/PracticeCheck';
import { history, type Decision, labels } from '@/sharing/history';
import { eligible, exchange, readRequest, requestCode, type Request } from '@/sharing/request';

type Stage = 'home' | 'demo' | 'choose' | 'scan' | 'review' | 'create' | 'pending';
const waiting = msg("Waiting for the other phone to approve.");


export default function Share() {
  const [stage, go] = useState<Stage>('home');
  const [service, configure] = useState<Certifier | null>();
  const [card, select] = useState<Held>();
  const [deadline, setDeadline] = useState(0);
  const [id, identify] = useState('');
  const [message, report] = useState('');
  const [receipt, finish] = useState<Decision>();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const reset = useCallback(() => {
    go('home'); select(undefined); identify(''); report(''); finish(undefined);
  }, []);
  const session = usePrivateScreen(reset);
  useFocusEffect(useCallback(() => {
    let live = true;
    void loadCertifier().then(value => { if (live) configure(value); }, () => { if (live) configure(null); });
    return () => { live = false; configure(undefined); };
  }, []));
  const host = service && new URL(service.url).hostname;

  async function record(decision: Decision, reference?: string) {
    const active = session();
    finish(decision);
    report('');
    try { await history({ decision, id: reference }); }
    catch { if (active()) report(msg("Couldn’t save this receipt on your phone.")); }
  }

  async function send(request: Request) {
    if (running.current || !service) return;
    const active = session();
    running.current = true;
    setBusy(true);
    report('');
    let attempted = false;
    try {
      const run = async (wallet: WalletInterface, live: () => boolean) => {
        const current = await requireCertifier();
        if (service.url !== current.url || service.identityKey !== current.identityKey) throw new Error();
        if (request.action === 'confirm') {
          const { publicKey } = await wallet.getPublicKey({ identityKey: true });
          const held = (await listPassportCertificates(wallet)).find(c => c.serialNumber === request.serial);
          if (!card || !eligible(card) || card.serial !== request.serial || !held ||
              held.subject !== publicKey || held.certifier !== current.identityKey || held.certifier === publicKey) throw new Error();
        }
        if (!live()) throw new Error();
        if (request.action === 'create') setDeadline(Date.now() + 120_000);
        attempted = true;
        return exchange(serviceAuth(wallet, current), current, chain(), request);
      };
      const result = request.action === 'confirm'
        ? await withIdentityRecords(msg("Approve one card check"), active, (wallet, _db, live) => run(wallet, live))
        : await withWalletSession(wallet => run(wallet, active));
      if (!active()) return;
      if (request.action === 'create') { identify(result.id); go('pending'); }
      else if (request.action === 'cancel') reset();
      else if (request.action === 'confirm') await record('approved', result.id);
      else if (result.state === 'confirmed') await record('received', result.id);
      else report(waiting);
    } catch {
      if (!active()) return;
      if (request.action === 'confirm') {
        if (attempted) await record('uncertain', id);
        else report(msg("No answer sent. Unlock to approve or decline this request."));
      }
      else report(request.action === 'create' ? msg("The service couldn’t start a check. It may not support this yet.")
        : msg("No result. The request may have ended or the service may be offline. Codes expire in two minutes."));
    } finally { running.current = false; setBusy(false); }
  }
  const note = message ? <Text accessibilityLiveRegion="polite" className="text-center text-callout text-foreground">{message}</Text> : null;
  const back = () => { if (!running.current) reset(); };
  if (receipt === 'age' || receipt === 'extra' || receipt === 'declined' || (stage === 'demo' && !receipt)) return <PracticeCheck
    decision={receipt}
    decide={decision => void record(decision)} back={back} note={note}
  />;
  if (receipt) {
    const declined = receipt === 'refused';
    const description = declined ? msg("You declined. No answer was sent.")
      : receipt === 'uncertain' ? msg("The other phone may still get a result. Check with them before trying again.")
      : receipt === 'received' ? msg("The issuer reports a card with no pause for the responding wallet. This doesn’t identify the person, check their age or confirm the passport is current.")
      : msg("The other wallet can check the answer once. It won’t see your name, age, card number or photo.");
    return <RecoveryPage guide title={labels[receipt]} body={description}
      back={back} primary={{ label: msg("Done"), onPress: back }} secondary={{ label: msg("Sharing history"), onPress: () => router.push('/sharing-history') }}>
      <ReceiptCard id={id} host={host ?? ''} verified={receipt === 'received' || receipt === 'approved'} />
      {note}
    </RecoveryPage>;
  }
  if (stage === 'choose') return <ChooseCard back={back} choose={item => { select(item); go('scan'); }} />;
  if (stage === 'scan' && service) return <RecoveryPage title={msg("Scan their request")} body={msg("Use the code on the other phone. You’ll review it before anything is sent.")} back={back}
    secondary={message ? { label: msg("Scan again"), onPress: () => report('') } : undefined}>
    {message ? note : <PracticeScanner onScan={raw => {
      const request = readRequest(raw, chain(), service);
      if (!request) { report(msg("Use an Assert request from the same verification service.")); return; }
      identify(request); go('review');
    }} />}
  </RecoveryPage>;
  if (stage === 'review' && card && host) return <ConsentPage host={host} id={id} serial={shortSerial(card.serial)}
    back={back} busy={busy} note={note}
    approve={() => void send({ action: 'confirm', id, serial: card.serial })} decline={() => void record('refused', id)} />;
  if (stage === 'create' && host) return <RecoveryPage guide title={msg("Check a card")} back={back}
    body={msg("This checks card status only. It can’t verify age, passport expiry or who’s holding the phone.")}
    primary={{ label: msg("Create QR code"), busy, onPress: () => void send({ action: 'create' }) }}>
    <Disclosure host={host} />{note}
  </RecoveryPage>;
  if (stage === 'pending' && service) {
    const leave = !!message && message !== waiting;
    return <PendingRequest id={id} value={requestCode(chain(), service, id)} deadline={deadline} busy={busy} note={note}
      leave={leave} check={() => void send({ action: 'redeem', id })}
      onCancel={() => { if (!busy) { if (leave || Date.now() >= deadline) back(); else void send({ action: 'cancel', id }); } }}
      restart={() => { report(''); go('create'); }} />;
  }
  return <RecoveryPage title={msg("Use a card")} art={service ? <RecoveryArt scene="phones" /> : <RecoveryArt scene="helpers" />} body={msg("You decide what to show, one request at a time.")}>
    {service === undefined ? <Spinner /> : service ? <Group title={msg("Live checks · {host}", { host: String(host) })}>
      <Choice icon={ScanLine} title={msg("Show my card status")} detail={msg("Scan a request from another phone")} onPress={() => go('choose')} />
      <Choice icon={ShieldCheck} title={msg("Check someone’s card")} detail={msg("Create a one-time request")} onPress={() => go('create')} />
    </Group> : <Tip icon={ShieldCheck} title={msg("Live checks unavailable")} body={msg("Both phones need the same verification service. You can still try a sample request.")} />}
    <Group title={msg("Explore")}>
      <Choice icon={PlayCircle} title={msg("Try an age check")} detail={msg("Practice with made-up details")} onPress={() => go('demo')} />
      <Choice icon={IdCard} title={msg("Other providers")} detail={msg("Preview")} onPress={() => router.push('/previews/providers')} />
    </Group>
    <Group><Choice icon={ListChecks} title={msg("Sharing history")} onPress={() => router.push('/sharing-history')} /></Group>
  </RecoveryPage>;
}

function ChooseCard({ choose, back }: { choose: (item: Held) => void; back: () => void }) {
  const [attempt, retry] = useState(0);
  const listing = useHeldCertificates(attempt);
  const cards = listing && listing !== 'failed' ? listing.cards.filter(c => eligible(c)) : [];
  return <RecoveryPage title={msg("Choose a card")} body={msg("Use a current passport card issued by your selected service.")} back={back}
    secondary={listing === 'failed' ? { label: msg("Try again"), onPress: () => retry(n => n + 1) } : undefined}>
    {!listing ? <Spinner /> : listing === 'failed' ? <Body>{msg("Couldn’t read this wallet.")}</Body> :
      cards.length ? <Group>{cards.map(item => <Choice key={item.serial} title={item.card.document} icon={IdCard}
        detail={item.issuer + ' · ' + shortSerial(item.serial)} onPress={() => choose(item)} />)}</Group> :
        <Body tone="muted">{msg("No eligible cards here. Check your card’s issuer, status and expiry on Home.")}</Body>}
  </RecoveryPage>;
}
