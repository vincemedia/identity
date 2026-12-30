import { msg } from '../../../i18n/format';
import { deriveBacCredentials, type BacKey } from 'expo-nfc-passport-reader';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlowSteps } from '@/components/flow/FlowSteps';
import { Keyboard } from '@/components/icons';
import { OnboardingStep } from '@/components/OnboardingStep';
import { Body, Field } from '@/components/ui';
import { formatPassportDate, validPassportDate } from '@/flow/passportDate';
import { setFlow } from '@/flow/useFlowStore';

/** Fallback when the camera can't read the MRZ: the three values the chip key is made from. */
export default function ManualEntry() {
  const [documentNo, setDocumentNo] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const datesValid = validPassportDate(birthDate) && validPassportDate(expiryDate);

  function next() {
    const bacKey: BacKey = { documentNo: documentNo.trim(), birthDate: birthDate.trim(), expiryDate: expiryDate.trim() };
    try {
      deriveBacCredentials(bacKey); // same validation the reader applies
    } catch {
      setError(msg("Check the passport number and that both dates are written as YYYY-MM-DD."));
      return;
    }
    setFlow({ bacKey, read: null, sponsored: null, did: null });
    router.replace('/flow/chip');
  }

  return (
    <OnboardingStep
      icon={Keyboard}
      progress={<FlowSteps current={0} />}
      title={msg("Enter passport details")}
      body={msg("Use the photo page. Enter dates as year, month, day. We’ll add the dashes.")}
      primary={{ label: msg("Continue"), onPress: next, disabled: documentNo.trim() === '' || !datesValid }}
      secondary={{ label: msg("Scan with the camera instead"), onPress: () => router.replace('/flow/scan') }}
    >
      <Field label={msg("Passport number")} value={documentNo} onChangeText={value => { setError(null); setDocumentNo(value); }} placeholder="L898902C3" autoCapitalize="characters" autoCorrect={false} spellCheck={false} />
      <Field label={msg("Date of birth")} value={birthDate} inputMode="numeric" onChangeText={value => { setError(null); setBirthDate(formatPassportDate(value)); }} placeholder={msg("YYYY-MM-DD")} autoCorrect={false} spellCheck={false} />
      {birthDate.length === 10 && !validPassportDate(birthDate) && <Body tone="error">{msg("Check the date of birth. Enter a real date.")}</Body>}
      <Field label={msg("Expiry date")} value={expiryDate} inputMode="numeric" onChangeText={value => { setError(null); setExpiryDate(formatPassportDate(value)); }} placeholder={msg("YYYY-MM-DD")} autoCorrect={false} spellCheck={false} />
      {expiryDate.length === 10 && !validPassportDate(expiryDate) && <Body tone="error">{msg("Check the expiry date. Enter a real date.")}</Body>}
      {error !== null && <Body tone="error">{error}</Body>}
    </OnboardingStep>
  );
}
