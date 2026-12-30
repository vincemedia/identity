import { msg } from '../i18n/format';
import * as Clipboard from 'expo-clipboard';
import { copiedToast } from './Toast';
import { Text, View } from 'react-native';
import { chain } from '@/config';
import { TESTNET_LABEL } from '@/flow/explorer';
import { TxLink } from './TxLink';
import { Card, Label, TextButton, Value } from './ui';

/** What a self-signed certificate's DID is, wherever it is shown. */
export const LOCAL_DID_NOTE = msg("This ID was made on your phone. It isn’t on a public register.");

/**
 * The DID a certificate is bound to, in a card: the DID itself, what kind it is (a local did:key,
 * or on testnet the testnet label), its creating and publishing transactions when known, and the
 * certificate's serial number when there is one. Used by the DID step, both success screens and
 * the document screen.
 */
export function DidDetails({
  did,
  local,
  issuanceTxid,
  documentTxid,
  serial,
}: {
  /** null when this phone doesn't have it (a certificate from before the DID was kept). */
  did: string | null;
  /** A local did:key from a self-signed certificate. */
  local?: boolean;
  issuanceTxid?: string | null;
  documentTxid?: string | null;
  serial?: string;
}) {
  const note = local === true ? LOCAL_DID_NOTE : chain() === 'test' ? TESTNET_LABEL : null;
  return (
    <Card>
      <View className="gap-0.5">
        <Label>{local === true ? msg("ID on this phone") : msg("Digital ID number")}</Label>
        {did === null ? <Text textBreakStrategy="balanced" className="text-callout text-muted-foreground">{msg("Not available on this phone.")}</Text> : <Value>{__DEV__ ? did : did.replace(/^did:(bsv|key):/, '')}</Value>}
        {note !== null && <Text className="text-caption text-muted-foreground">{note}</Text>}
        {did && !__DEV__ && <TextButton label={msg("Copy full ID")} onPress={async () => {
          await Clipboard.setStringAsync(did);
          copiedToast(msg("Full ID copied"));
        }} />}
        {__DEV__ && issuanceTxid != null && <TxLink label={msg("Created")} txid={issuanceTxid} />}
        {__DEV__ && documentTxid != null && <TxLink label={msg("Published")} txid={documentTxid} />}
      </View>
      {serial !== undefined && (
        <View className="gap-0.5">
          <Label>{msg("Serial number")}</Label>
          <Value small>{serial}</Value>
        </View>
      )}
    </Card>
  );
}
