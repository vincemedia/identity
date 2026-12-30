import { beforeEach, expect, it, vi } from 'vitest';
import { sendCopy } from './transfer';

const h = vi.hoisted(() => ({
  export: vi.fn(), write: vi.fn(), remove: vi.fn(), share: vi.fn(),
}));
vi.mock('../platform/identityBackup', () => ({ exportIdentity: h.export }));
vi.mock('./filePicker', () => ({ backupName: () => 'copy.assert' }));
vi.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: class { uri = 'cache/copy.assert'; exists = true; create() {} write = h.write; delete = h.remove; },
}));
vi.mock('expo-sharing', () => ({ isAvailableAsync: async () => true, shareAsync: h.share }));

beforeEach(() => {
  vi.clearAllMocks();
  h.export.mockResolvedValue({ raw: 'encrypted', summary: { digest: 'current' } });
});

it('stops when the records changed, the export is partial, or the screen closed', async () => {
  await expect(sendCopy('older', () => true)).rejects.toThrow();
  await expect(sendCopy('current', () => false)).rejects.toThrow();
  for (const partial of [{ pending: 1 }, { missingCards: ['missing'] }, { unfinishedDid: true }]) {
    h.export.mockResolvedValueOnce({ raw: 'encrypted', summary: { digest: 'current', ...partial } });
    await expect(sendCopy('current', () => true)).rejects.toThrow();
  }
  expect(h.write).not.toHaveBeenCalled();
  expect(h.share).not.toHaveBeenCalled();
});
it('shares only ciphertext and cleans up even if the share sheet fails', async () => {
  h.share.mockRejectedValueOnce(new Error('Cancelled'));
  await expect(sendCopy('current', () => true)).rejects.toThrow();
  expect(h.write).toHaveBeenCalledWith('encrypted');
  expect(h.share).toHaveBeenCalledWith('cache/copy.assert', expect.anything());
  expect(h.remove).toHaveBeenCalledOnce();
});
