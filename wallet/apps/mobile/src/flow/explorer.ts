import { msg } from '../i18n/format';
import type { Chain } from '../config';

export const TESTNET_LABEL = msg("Test ID · For testing only");

export function txUrl(chain: Chain, txid: string): string {
  return `https://${chain === 'test' ? 'test.' : ''}whatsonchain.com/tx/${txid}`;
}
