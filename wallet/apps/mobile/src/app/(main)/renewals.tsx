import { msg } from '../../i18n/format';
import { useCallback, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { AppState, Linking, View } from 'react-native';
import { Group } from '@/components/Group';
import { IdCard, Timer, TriangleAlert } from '@/components/icons';
import { Body, Button, Spinner, TextButton } from '@/components/ui';
import { useHeldCertificates } from '@/identity/useHeldCertificates';
import { renewalList } from '@/identity/renewals';
import { expiryLabel } from '@/identity/card';
import { localDay } from '@/i18n';
import { shortSerial } from '@/certificate/display';
import { reminders } from '@/platform/renewals';
import { Choice, RecoveryPage, Tip } from '@/recovery/RecoveryUI';

export default function Renewals() {
  const [attempt, retry] = useState(0);
  const listing = useHeldCertificates(attempt, { includePhoto: false });
  const [mode, show] = useState<'on' | 'off' | 'blocked' | 'failed'>();
  const [busy, setBusy] = useState(false);
  const cards = listing && listing !== 'failed' ? listing.cards : null;
  const rows = renewalList(cards ?? [], new Date());
  const unreadable = !!listing && listing !== 'failed' && listing.unreadable.length > 0;
  useFocusEffect(useCallback(() => {
    let live = true;
    show(undefined);
    const refresh = () => {
      if (cards && !unreadable) void reminders(cards.map(c => c.card.expires)).then(
        result => { if (live) show(result); }, () => { if (live) show('failed'); });
    };
    refresh();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') refresh(); });
    return () => { live = false; sub.remove(); };
  }, [cards, unreadable]));

  async function change(enable: boolean) {
    setBusy(true);
    try { show(await reminders((cards ?? []).map(c => c.card.expires), enable)); }
    catch { show('failed'); }
    finally { setBusy(false); }
  }
  return <RecoveryPage title={msg("Card reminders")}
    body={msg("Renew your passport with its issuing authority. When it arrives, add it on Home.")}
    info={{ title: msg("When will I get reminders?"), body: msg("This phone schedules reminders at 9 am, 90, 30 and 7 days before expiry and on the expiry date. The alert won’t include your name or card details.\n\nDelivery depends on your phone settings. Reopen Assert after changing time zones. Dates come from the passport, not an issuer status check.") }}
    primary={{ label: msg("Go to Home"), onPress: () => router.dismissTo('/') }}>
    {listing === null ? <Spinner /> : listing === 'failed' || unreadable ? <>
      <Body tone="error">{msg("Some cards couldn’t be read. Check your backup.")}</Body>
      <Button label={msg("Try again")} onPress={() => retry(n => n + 1)} />
      <TextButton label={msg("Turn off reminders")} disabled={busy} onPress={() => void change(false)} />
    </> : <>
      <View className="gap-3 rounded-3xl bg-card p-4">
        <Tip icon={Timer} title={mode === 'on' ? msg("Reminders on") : mode === 'blocked' ? msg("Notifications blocked") : msg("On this phone")}
          body={msg("Get a private reminder before a passport expires.")} />
        {mode === 'blocked' && <Button label={msg("Open phone settings")} onPress={() => void Linking.openSettings()} />}
        {mode === 'failed' && <Body tone="error">{msg("Couldn’t update reminders. Try again.")}</Body>}
        <Button busy={busy} disabled={!mode} variant="secondary" label={mode === 'on' || mode === 'blocked' ? msg("Turn off reminders") : msg("Turn on reminders")}
          onPress={() => void change(mode !== 'on' && mode !== 'blocked')} />
        {mode === 'failed' && <TextButton label={msg("Turn off reminders")} onPress={() => void change(false)} />}
      </View>
      {rows.length ? <Group title={msg("Passport dates")}>{rows.map(({ item, status }) => (
        <Choice key={item.serial} title={item.card.document + ' · ' + shortSerial(item.serial)}
          icon={status.kind === 'valid' ? IdCard : TriangleAlert}
          detail={expiryLabel(status, item.card.expires && localDay(item.card.expires, item.card.goodUntil))}
          onPress={() => router.push({ pathname: '/certificate/[serial]', params: { serial: encodeURIComponent(item.serial) } })} />
      ))}</Group> : <Body tone="muted">{msg("No passport dates yet.")}</Body>}
      {cards && rows.length < cards.length && <Body tone="muted">{msg("Cards without an expiry date can’t have reminders.")}</Body>}
    </>}
  </RecoveryPage>;
}
