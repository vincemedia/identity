import { msg } from '../i18n/format';
import { Platform } from 'react-native';
import { reminderDates } from '../identity/renewals';
import { activeGeneration } from './keyVault';
import { deleteState, getState, setState } from './secureStore';

const preference = 'assert.renewal.v1';
const prefix = 'assert-expiry-';
const channelId = 'card-reminders';
let pending: Promise<unknown> = Promise.resolve();
function enqueue<T>(job: () => Promise<T>) {
  const result = pending.then(job, job);
  pending = result.catch(() => undefined);
  return result;
}

async function reconcile(dates: number[]) {
  const os = await import('expo-notifications');
  const scheduled = (await os.getAllScheduledNotificationsAsync()).map(n => n.identifier).filter(id => id.startsWith(prefix));
  const wanted = dates.map(date => prefix + date);
  for (const id of scheduled) if (!wanted.includes(id)) await os.cancelScheduledNotificationAsync(id);
  for (const date of dates) {
    const identifier = prefix + date;
    if (!scheduled.includes(identifier)) await os.scheduleNotificationAsync({
      identifier, content: { title: msg("Assert"), body: msg("It’s time to check a card in your wallet.") },
      trigger: { type: os.SchedulableTriggerInputTypes.DATE, date, channelId },
    });
  }
}

export function forgetReminders() {
  return enqueue(async () => {
    if (!await getState(preference)) return;
    // A disabled OS scheduler must never prevent wallet deletion.
    await reconcile([]).catch(() => undefined);
    await deleteState(preference);
  });
}

// Never prompt on launch. A new wallet or vault needs a new opt-in.
export function reminders(expiries: (string | null)[], enable?: boolean) {
  return enqueue(async () => {
    const previous = await getState(preference);
    if (!previous && !enable) return 'off' as const;
    const generation = await activeGeneration();
    if (enable === false || !generation || (previous && previous !== generation)) {
      await reconcile([]);
      await deleteState(preference);
      return 'off' as const;
    }
    const os = await import('expo-notifications');
    if (Platform.OS === 'android') await os.setNotificationChannelAsync(channelId, {
      name: msg("Card reminders"), importance: os.AndroidImportance.DEFAULT,
    });
    let permission = await os.getPermissionsAsync();
    if (!permission.granted && enable && permission.canAskAgain) permission = await os.requestPermissionsAsync();
    const channel = Platform.OS === 'android' ? await os.getNotificationChannelAsync(channelId) : null;
    if (!permission.granted || channel?.importance === os.AndroidImportance.NONE) {
      await reconcile([]);
      return 'blocked' as const;
    }
    if (generation !== await activeGeneration()) return 'off' as const;
    if (!previous) await setState(preference, generation);
    await reconcile(reminderDates(expiries, new Date()));
    return 'on' as const;
  });
}
