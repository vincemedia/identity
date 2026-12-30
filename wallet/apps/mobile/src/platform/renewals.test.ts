import { beforeEach, expect, it, vi } from 'vitest';
import { forgetReminders, reminders } from './renewals';

const h = vi.hoisted(() => ({
  enabled: null as string | null, generation: 'first', granted: true,
  scheduled: new Map<string, unknown>(), request: vi.fn(),
}));
vi.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
vi.mock('./keyVault', () => ({ activeGeneration: async () => h.generation }));
vi.mock('./secureStore', () => ({
  getState: async () => h.enabled,
  deleteState: async () => { h.enabled = null; },
  setState: async (_key: string, value: string) => { h.enabled = value; },
}));
vi.mock('expo-notifications', () => ({
  AndroidImportance: { NONE: 0 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: async () => ({ granted: h.granted, canAskAgain: true }),
  requestPermissionsAsync: h.request,
  getAllScheduledNotificationsAsync: async () => Array.from(h.scheduled.keys(), identifier => ({ identifier })),
  cancelScheduledNotificationAsync: async (id: string) => h.scheduled.delete(id),
  scheduleNotificationAsync: async ({ identifier, content }: { identifier: string; content: unknown }) => h.scheduled.set(identifier, content),
}));

beforeEach(() => {
  h.enabled = null;
  h.granted = true;
  h.generation = 'first';
  h.scheduled.clear();
  h.request.mockReset();
});

const cards = ['2099-12-01'];
it('never prompts on Home, schedules generic alerts only after opt-in and cancels removed dates', async () => {
  h.scheduled.set('unrelated', {});
  expect(await reminders(cards)).toBe('off');
  expect(h.request).not.toHaveBeenCalled();
  expect(await reminders(cards, true)).toBe('on');
  await reminders(cards);
  expect(h.scheduled.size).toBe(5);
  for (const content of Array.from(h.scheduled.values()).slice(1)) {
    expect(content).toEqual({ title: 'Assert', body: 'It’s time to check a card in your wallet.' });
  }
  await reminders([]);
  expect([...h.scheduled.keys()]).toEqual(['unrelated']);
  await forgetReminders();
  expect(h.enabled).toBeNull();
});
it('does not silently enable a denied request, or transfer consent to another wallet', async () => {
  h.granted = false;
  h.request.mockResolvedValue({ granted: false });
  expect(await reminders(cards, true)).toBe('blocked');
  expect(h.enabled).toBeNull();
  h.granted = true;
  await reminders(cards, true);
  h.generation = 'second';
  expect(await reminders(cards)).toBe('off');
  expect(h.scheduled.size).toBe(0);
  expect(h.request).toHaveBeenCalledOnce();
});
