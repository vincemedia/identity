import { Mnemonic, Utils } from '@bsv/sdk'

/** Messages never include the phrase or any word of it. */
export class InvalidPhrase extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InvalidPhrase'
  }
}

const WORDS = 24

/**
 * The 32-byte root key is the BIP-39 entropy itself (English wordlist, 24
 * words). This is an encoding of the key, not a seed derivation.
 */
export function rootKeyToPhrase(rootKeyHex: string): string {
  if (!/^[0-9a-fA-F]{64}$/.test(rootKeyHex)) throw new Error('root key must be 32 bytes of hex')
  return Mnemonic.fromEntropy(Utils.toArray(rootKeyHex, 'hex')).toString()
}

/** Inverse of {@link rootKeyToPhrase}. Throws {@link InvalidPhrase} on a bad word, count or checksum. */
export function phraseToRootKey(phrase: string): string {
  const words = phrase.trim().toLowerCase().split(/\s+/)
  if (words.length !== WORDS) throw new InvalidPhrase(`expected ${WORDS} words, got ${words.length}`)
  let entropy: number[]
  try {
    entropy = new Mnemonic(words.join(' ')).toEntropy()
  } catch {
    // The SDK's message can quote the offending word; do not pass it on.
    throw new InvalidPhrase('phrase has an unknown word or a bad checksum')
  }
  return Utils.toHex(entropy)
}

/** One position per page, in writing order. */
export function pickConfirmationIndices(rand: () => number): number[] {
  return Array.from({ length: 4 }, (_, page) => page * 6 + Math.min(5, Math.floor(rand() * 6)))
}
