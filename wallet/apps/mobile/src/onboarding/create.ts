import { msg } from '../i18n/format';
import { unlockMessage } from './restore';

export type SetupIssue = {
  title: string;
  body: string;
  needsLock?: boolean;
  help: { title: string; body: string };
};

const screenLockHelp = {
  title: msg("Why a screen lock?"),
  body: msg("Your phone checks it’s you before Assert can use your wallet key. Enter your PIN or passcode only when your phone asks. Never share it with anyone."),
};

// Only pass display copy to the screen. Native exceptions can include private details.
export function setupIssue(error: unknown, ios: boolean): SetupIssue {
  switch (error instanceof Error ? error.name : '') {
    case 'NoScreenLock':
      return {
        title: ios ? msg("Set a passcode") : msg("Set a screen lock"),
        body: ios
          ? msg("Turn on a passcode in Settings, then return to Assert to finish setup.")
          : msg("Choose a PIN, pattern or password in Settings, then return here."),
        needsLock: true,
        help: screenLockHelp,
      };
    case 'UnlockCancelled':
      return {
        title: msg("Finish wallet setup"),
        body: msg("The screen lock check didn’t finish. Try again when you’re ready."),
        help: {
          title: msg("What should I expect?"),
          body: msg("Use your screen lock when your phone asks. You may need to unlock more than once while Assert sets up your wallet."),
        },
      };
    case 'CheckUnavailable':
    case 'NoUserCheck':
      return { title: msg("Check your screen lock"), body: unlockMessage(error), help: screenLockHelp };
    default:
      return {
        title: msg("Couldn’t finish setup"),
        body: unlockMessage(error),
        help: {
          title: msg("What can I do?"),
          body: msg("Keep Assert installed. If you already have a wallet, you can review your recovery options. Keep your 24 words private."),
        },
      };
  }
}
