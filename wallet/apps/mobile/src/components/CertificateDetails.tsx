import { msg } from '../i18n/format';
import { localDay } from '@/i18n';
import { IssuerPanel } from '@/recovery/IssuerPanel';
import { issuerWarnings } from '@/platform/identityIntent';
import { digest } from '@/recovery/identityFile';
import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { CheckRow } from '@/components/CheckRow';
import { DidDetails } from '@/components/DidDetails';
import { DocumentGrid } from '@/components/DocumentGrid';
import { Group } from '@/components/Group';
import { waitForCards } from '@/identity/home';
import { BadgeCheck, IdCard, ScanFace } from '@/components/icons';
import { Illustration } from '@/components/welcome/slides';
import { OnboardingStep } from '@/components/OnboardingStep';
import { Details } from '@/components/Section';
import { StatusBadge, StatusCard } from '@/components/StatusCard';
import { Button, Card, Screen } from '@/components/ui';
import { decryptOwnFields, listPassportCertificates } from '@/certificate/decrypt';
import { documentCells, documentChecks, faceChecks, levelSummary, type DocCell, type DocCheck, type LevelSummary } from '@/certificate/detail';
import { faceCheckEnabled } from '@/config';
import { loadFaceCheck, type FaceCheckRecord } from '@/face/faceCheckStore';
import { heldCard, expiryLabel, expiryState } from '@/identity/card';
import { loadCardPhoto } from '@/identity/photoChoice';
import { knownCertifierKeys } from '@/platform/certifierStore';
import { didStoreForWallet } from '@/platform/didStore';
import { withWalletSession } from '@/platform/wallet';

type Loaded = {
  /** Signed by the holder's own wallet (Settings > Testing): the DID is a local did:key from the certificate. */
  selfSigned: boolean;
  issuer: string;
  warning?: string;
  title: string;
  did: string | null;
  issuanceTxid: string | null;
  documentTxid: string | null;
  summary: LevelSummary;
  cells: DocCell[];
  checks: null | { optical: DocCheck[]; chip: DocCheck[] };
  /** The passport's expiry (YYYY-MM-DD) and how it reads, for the expiry notice. */
  expires: string | null;
  goodUntil: string | null;
};

/**
 * One passport certificate, laid out after the prototype's documents/[id] screen
 * (components/result/assertion-result.tsx): what it is worth, the document's details, every
 * check with what it means, then the DID and serial. The fields are encrypted for the holder:
 * decrypted here, held in component state only, and dropped when the screen unmounts.
 */
export function CertificateDetails({ serial, inline }: {
  serial: string;
  inline?: { close: () => void; update: (warning: string | undefined, unchecked: boolean) => void };
}) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The opt-in face check's result, and whether a card photo is here to check against. On focus,
  // so a check run from this screen shows when it comes back.
  const [face, setFace] = useState<{ record: FaceCheckRecord | null; photo: boolean }>({ record: null, photo: false });
  useFocusEffect(
    useCallback(() => {
      let live = true;
      Promise.all([loadFaceCheck(serial), loadCardPhoto(serial)]).then(
        ([record, photo]) => live && setFace({ record, photo: photo !== null }),
        () => undefined
      );
      return () => {
        live = false;
      };
    }, [serial])
  );

  useEffect(() => {
    let cancelled = false;
    void waitForCards(withWalletSession(async wallet => {
      const cert = (await listPassportCertificates(wallet)).find((c) => c.serialNumber === serial);
      if (cert === undefined) throw new Error('missing');
      const fields = await decryptOwnFields(wallet, cert);
      if (!fields.givenNames && !fields.surname) throw new Error('Missing passport details');
      const card = heldCard(fields, cert, await knownCertifierKeys().catch(() => []));
      const { selfSigned } = card;
      const state = selfSigned ? null : await (await didStoreForWallet(wallet)).load();
      const done = state?.stage === 'done' ? state : null;
      const warning = (await issuerWarnings(cert.subject).catch(() => undefined))?.[digest(serial)];
      if (!cancelled) {
        setData({
          issuer: cert.certifier, warning,
          selfSigned,
          title: card.document,
          did: selfSigned ? (fields.holderDid ?? null) : (done?.did ?? null),
          issuanceTxid: done?.issuanceTxid ?? null,
          documentTxid: done?.documentTxid ?? null,
          summary: levelSummary(fields, card.issuerUnchecked),
          cells: documentCells(fields),
          checks: card.issuerUnchecked ? null : documentChecks(fields, new Date()),
          expires: card.expires,
          goodUntil: card.expires ? localDay(card.expires, card.goodUntil) : card.goodUntil,
        });
      }
    })).catch(() => {
      if (!cancelled) { cancelled = true; setError(msg("We couldn't open this card.")); }
    });
    return () => {
      cancelled = true;
    };
  }, [serial, attempt]);

  if (error !== null) {
    if (inline) return <View className="gap-3">
      <Text accessibilityRole="alert" className="text-body text-destructive">{error}</Text>
      <Button label={msg("Try again")} onPress={() => { setError(null); setAttempt(value => value + 1); }} />
      <Button variant="secondary" label={msg("Back to My ID")} onPress={inline.close} />
    </View>;
    return <OnboardingStep icon={IdCard} art={<Illustration scene="cards" compact />}
      title={error} body={msg("Try again. If the card is still missing, check your identity file or contact the issuer.")}
      primary={{ label: msg("Try again"), onPress: () => { setError(null); setAttempt(value => value + 1); } }}
      secondary={{ label: msg("Back to Identity"), onPress: () => router.navigate('/') }}
    />;
  }

  const content = (
    <>
      {data === null && <StatusCard status="working" title={msg("Opening your card")} />}
      {data !== null && (
        <View className="gap-3">
          <ExpiryNotice expires={data.expires} goodUntil={data.goodUntil} />
          {!data.selfSigned && <IssuerPanel key={serial} serial={serial} issuer={data.issuer} unchecked={!data.checks} warning={data.warning}
            onWarning={warning => {
              setData(value => value && { ...value, warning });
              inline?.update(warning, !data.checks);
            }} />}
          {!data.warning && data.checks && <Summary summary={data.summary} />}

          <Details icon={IdCard} title={msg("Passport details")}>
            <DocumentGrid cells={data.cells} />
            <Text className="px-1 text-caption text-muted-foreground">{msg("Keep your recovery words and encrypted copies private.")}</Text>
          </Details>

          {data.checks && <Details icon={IdCard} title={msg("Document and chip checks")}>
            <Group title={msg("Printed details")}>
              {data.checks.optical.map((c) => (
                <CheckRow key={c.label} check={c} />
              ))}
            </Group>
            <Group title={msg("Passport chip")}>
              <ChipSummary checks={data.checks.chip} />
              {data.checks.chip.map((c) => (
                <CheckRow key={c.label} check={c} />
              ))}
            </Group>
          </Details>}

          {(faceCheckEnabled() || face.record !== null) && (
            <Details icon={ScanFace} title={msg("Face check")}>
              <Group footer={msg("Checked on this phone and kept as your own result. It doesn’t change your card.")}>
                {faceChecks(face.record).map((c) => (
                  <CheckRow key={c.label} check={c} />
                ))}
              </Group>
              {faceCheckEnabled() && face.photo && (
                <Button
                  label={face.record === null ? msg("Check it's you") : msg("Check again")}
                  variant="secondary"
                  onPress={() => router.push({ pathname: '/flow/face-check', params: { serial: encodeURIComponent(serial) } })}
                />
              )}
            </Details>
          )}

          <Details icon={BadgeCheck} title={msg("Certificate and digital ID")}>
            <DidDetails
              did={data.did}
              local={data.selfSigned}
              issuanceTxid={data.issuanceTxid}
              documentTxid={data.documentTxid}
              serial={serial}
            />
          </Details>
        </View>
      )}
    </>
  );
  return inline ? content : (
    <Screen back title={data?.title ?? msg("Passport certificate")}>
      <Stack.Screen options={{ headerShown: false }} />
      {content}
    </Screen>
  );
}

/** Keep the source of the check visible before disclosing detailed fields. */
function Summary({ summary: s }: { summary: LevelSummary }) {
  return (
    <Card>
      <Text textBreakStrategy="balanced" className="font-heading text-headline font-semibold text-foreground">{s.title}</Text>
      <Text textBreakStrategy="balanced" className="text-footnote text-muted-foreground">{s.meaning}</Text>
      <Text textBreakStrategy="balanced" className="text-footnote text-muted-foreground">{s.evidence}</Text>
      {s.goodUntil !== null && <Text textBreakStrategy="balanced" className="text-footnote text-muted-foreground">{s.goodUntil}</Text>}
    </Card>
  );
}

/** The chip protocols at a glance, as on the prototype. The rows below carry what each one means. */
function ChipSummary({ checks }: { checks: DocCheck[] }) {
  return (
    <View className="flex-row flex-wrap justify-between gap-y-3 p-4" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {checks.map((c) => (
        <View key={c.code} className="items-center gap-1.5">
          <StatusBadge status={c.status} />
          <Text className="text-caption font-semibold tracking-wide text-muted-foreground">{c.code}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * Near or past the passport's expiry: say so, and what to do about it (renew the passport, then
 * scan the new one), before the holder finds out from someone else.
 */
function ExpiryNotice({ expires, goodUntil }: { expires: string | null; goodUntil: string | null }) {
  const state = expiryState(expires, new Date());
  if (state === null || state.kind === 'valid') return null;
  return (
    <StatusCard
      status={state.kind === 'expired' ? 'fail' : 'warning'}
      title={expiryLabel(state, goodUntil)}
      text={
        state.kind === 'expired'
          ? msg("This certificate is about a passport that is no longer valid. Once you have a new passport, scan it to get a new certificate.")
          : msg("Once you have renewed your passport, scan the new one to get a new certificate.")
      }
    />
  );
}
