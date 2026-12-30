export const tabTiming = {
  body: 300, title: 240, card: 340, icon: 220, exit: 140, refresh: 150, placeholder: 180,
} as const;

export const glideCurve = [0.22, 0.75, 0.22, 1] as const;

export type WalletTab = 'index' | 'settings';

export function tabOffset(tab: WalletTab, rtl: boolean) {
  return (tab === 'index' ? -1 : 1) * (rtl ? -1 : 1);
}
