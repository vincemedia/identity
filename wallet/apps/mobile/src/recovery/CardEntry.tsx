import { msg } from '../i18n/format';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { Body, Field } from '@/components/ui';
import { RecoveryPage } from './RecoveryUI';

export function CardEntry({
  expected,
  back,
  busy,
  confirm,
  onContinue,
}: {
  expected?: string;
  back: () => void;
  busy: boolean;
  confirm: boolean;
  onContinue: (card: string) => void;
}) {
  const [number, setNumber] = useState('');
  const [error, setError] = useState(false);
  function check() {
    Keyboard.dismiss();
    if (expected && number !== expected) {
      setError(true);
      return;
    }
    onContinue(number);
  }
  return (
    <RecoveryPage
      primary={{ label: msg("Continue"), disabled: number.length !== 8, busy, onPress: check }}
      practice
      back={back}
      title={confirm ? msg("Check your card") : msg("Find your sample card")}
      body={msg("Enter the eight digits you wrote down. Never enter your recovery words here.")}
    >
      <View className="gap-4">
        <Field
          label={msg("Sample card number")}
          accessibilityLabel={msg("Sample card number")}
          inputMode="numeric"
          placeholder="0000  0000"
          autoComplete="off"
          value={number}
          style={{ letterSpacing: 4, fontSize: 22 }}
          onChangeText={(v) => {
            setNumber(v.replace(/\D/g, '').slice(0, 8));
            setError(false);
          }}
        />
        {error && <Body tone="error">{msg("That doesn’t match your sample card. Check the number and try again.")}</Body>}
      </View>
    </RecoveryPage>
  );
}
