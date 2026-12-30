import { msg } from '../i18n/format';
/**
 * What the document screen shows for one certificate, after the prototype's
 * components/result/assertion-result.tsx: the level and what it rests on, the document's
 * details, and every check with a line on what it is. Pure data, no wallet access.
 *
 * The check rows are the prototype's, kept even where this app runs nothing: a check that did
 * not run shows a dash and says why, so a partial result never looks complete. Statuses come
 * from what the certificate records (paResult, chipFreshness) and its expiry date, nothing else.
 */
import { CHIP_LEVEL, SELF_SIGNED, UNCHECKED_ISSUER, cardFromFields, formatDocDate, isSelfSigned, isoDate } from '../identity/card';
import type { FaceCheckRecord } from '../face/faceCheckStore';
import type { MatchVerdict } from '../face/faceEmbed';
import { country } from './country';

export type CheckStatus = 'pass' | 'fail' | 'notChecked';

export type DocCheck = {
  label: string;
  /** Short protocol name for the chip rows (BAC, PA, ...). */
  code?: string;
  status: CheckStatus;
  /** Shown when the row is opened: what the check is, and what its result means here. */
  detail: string;
};

type Fields = Record<string, string | undefined>;

function expiryCheck(f: Fields, today: Date): DocCheck {
  const label = msg("Not expired");
  const shown = f.documentExpiry ? formatDocDate(f.documentExpiry) : null;
  if (shown === null || f.documentExpiry === undefined) {
    return { label, status: 'notChecked', detail: msg("The certificate has no date of expiry to check.") };
  }
  // A passport is valid through its date of expiry.
  return f.documentExpiry >= isoDate(today)
    ? { label, status: 'pass', detail: msg("The date of expiry, {value1}, is still to come.", { value1: String(shown) }) }
    : { label, status: 'fail', detail: msg("The passport expired on {value1}. Scan a current passport for a new certificate.", { value1: String(shown) }) };
}

export function documentChecks(f: Fields, today: Date): { optical: DocCheck[]; chip: DocCheck[] } {
  const self = isSelfSigned(f);
  const optical: DocCheck[] = [
    {
      label: msg("Document type"),
      status: 'notChecked',
      detail: msg("The page layout isn't checked. The camera only looks for the two code lines, and the details come from the chip."),
    },
    {
      label: msg("Text fields"),
      status: 'notChecked',
      detail: msg("The printed fields aren't compared with the code lines. The details on this screen come from the chip."),
    },
    {
      label: msg("Image quality"),
      status: 'notChecked',
      detail: msg("The photo of the page is only used to find the code lines, then deleted. Its quality isn't judged."),
    },
    {
      label: msg("Authenticity"),
      status: 'notChecked',
      detail: msg("Checking printed security features needs infrared and ultraviolet light, which a phone camera does not have."),
    },
    {
      label: msg("Visible digital seal"),
      status: 'notChecked',
      detail: msg("Passports do not carry a visible digital seal, so there was nothing to check."),
    },
    expiryCheck(f, today),
  ];
  const chip: DocCheck[] = [
    {
      label: msg("Basic access control"),
      code: 'BAC',
      status: 'pass',
      detail:
        msg("The key made from the code lines opened the chip, which shows the chip belongs to this photo page. The chip may have used PACE for this instead; this phone's reader doesn't say which."),
    },
    {
      label: msg("Password authenticated connection establishment"),
      code: 'PACE',
      status: 'notChecked',
      detail: msg("The newer way to open a chip. This phone's reader doesn't report whether it was used, so it isn't counted."),
    },
    {
      label: msg("Chip authentication"),
      code: 'CA',
      status: 'notChecked',
      detail: msg("Not relied on. A result the phone saw for itself can't be shown to anyone else, so a copied chip would not be noticed."),
    },
    {
      label: msg("Terminal authentication"),
      code: 'TA',
      status: 'notChecked',
      detail: msg("Terminal authentication unlocks fingerprints, which this app never asks for and is not authorised to read."),
    },
    {
      label: msg("Active authentication"),
      code: 'AA',
      status: 'notChecked',
      detail: msg("Not run yet. It would have the chip sign a fresh challenge, proving it is the original chip and not a copy."),
    },
    self
      ? {
          label: msg("Passport data checked"),
          code: 'PA',
          status: 'notChecked',
          detail: msg("No verification service checked the chip's signature. You signed this certificate yourself from what the chip returned."),
        }
      : {
          label: msg("Passport data checked"),
          code: 'PA',
          status: 'pass',
          detail:
            msg("The country that issued this passport signed its contents, and the verification service checked that signature against the data read from the chip."),
        },
  ];
  return { optical, chip };
}

export type LevelSummary = {
  title: string;
  /** null for a self-signed certificate: nobody else checked it, so it has no level. */
  level: 3 | null;
  meaning: string;
  evidence: string;
  goodUntil: string | null;
};

export function levelSummary(f: Fields, issuerUnchecked = false): LevelSummary {
  const card = cardFromFields(f);
  const common = {
    evidence: msg("Evidence: {value1}.", { value1: String(f.issuingState ? card.document : 'a passport') }),
    goodUntil: card.goodUntil === null ? null : msg("Good until {value1}, when the document expires.", { value1: String(card.goodUntil) }),
  };
  if (issuerUnchecked) return {
    ...common, level: null, title: UNCHECKED_ISSUER.name, meaning: UNCHECKED_ISSUER.meaning,
    evidence: msg("These details come from the saved certificate."),
  };
  return card.selfSigned
    ? { title: SELF_SIGNED.name, level: null, meaning: SELF_SIGNED.meaning, ...common }
    : { title: CHIP_LEVEL.name, level: CHIP_LEVEL.level, meaning: CHIP_LEVEL.meaning, ...common };
}

export type DocCell = { label: string; value: string; flag?: string };

/** The Document grid: what the certificate holds. Missing values are left out; the DID and internal fields never show. */
export function documentCells(f: Fields): DocCell[] {
  const place = (label: string, code: string | undefined): DocCell[] => {
    if (!code) return [];
    const c = country(code);
    return [c.flag === null ? { label, value: c.name } : { label, value: c.name, flag: c.flag }];
  };
  const text = (label: string, v: string | undefined): DocCell[] => (v ? [{ label, value: v }] : []);
  const date = (label: string, v: string | undefined): DocCell[] => {
    const shown = v ? formatDocDate(v) : null;
    return shown === null ? [] : [{ label, value: shown }];
  };
  return [
    { label: msg("Type"), value: msg("Passport") },
    ...place(msg("Issuing state"), f.issuingState),
    ...text(msg("Surname"), f.surname),
    ...text(msg("Given names"), f.givenNames),
    ...date(msg("Date of birth"), f.birthDate),
    ...date(msg("Date of expiry"), f.documentExpiry),
    ...place(msg("Nationality"), f.nationality),
  ];
}

/** How each face match verdict reads, wherever it is shown. */
export const FACE_OUTCOME: Record<MatchVerdict, { status: CheckStatus; title: string; text: string }> = {
  match: { status: 'pass', title: msg("It matches"), text: msg("Your face matched your passport photo.") },
  'no-match': { status: 'fail', title: msg("It doesn't match"), text: msg("Your face didn't match your passport photo.") },
  inconclusive: { status: 'notChecked', title: msg("Inconclusive"), text: msg("Inconclusive: the score fell between a match and no match.") },
};

/**
 * The prototype's "Biometric verification" rows, from the opt-in face check (src/face). Checked
 * on this phone and kept as the holder's own result: it changes no level or verdict above.
 * Both rows always show, a dash when the check wasn't run.
 */
export function faceChecks(rec: FaceCheckRecord | null): DocCheck[] {
  if (rec === null) {
    return [
      { label: msg("Liveness check"), status: 'notChecked', detail: msg("Not run. The optional face check asks you to blink, smile or turn your head, to show a live face rather than a photo.") },
      { label: msg("Face matching"), status: 'notChecked', detail: msg("Not run. The optional face check compares your face with your passport photo, on this phone.") },
    ];
  }
  const when = formatDocDate(rec.checkedAt) ?? rec.checkedAt;
  const against = rec.source === 'flow' ? msg("the photo from your passport's chip") : msg("the passport photo kept on this phone");
  const score = msg("Score {value1}, checked on this phone on {value2}, against {value3}.", { value1: String(rec.score.toFixed(2)), value2: String(when), value3: String(against) });
  const outcome = FACE_OUTCOME[rec.match];
  const match: DocCheck = { label: msg("Face matching"), status: outcome.status, detail: msg("{value1} {value2}", { value1: String(outcome.text), value2: String(score) }) };
  return [
    { label: msg("Liveness check"), status: 'pass', detail: msg("A live face completed the challenges, on this phone on {value1}, and the face compared was taken during the last one. A test check: a photo shown before the challenges isn't the one compared, but it doesn't rule out a photo swapped in during them, a replayed video or a mask.", { value1: String(when) }) },
    match,
  ];
}
