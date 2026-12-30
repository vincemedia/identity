import { msg } from '../i18n/format';
export const costInfo = {
  title: msg("What does this cost?"),
  body: msg("You can create and back up your wallet for free.\n\nAdding a new digital ID to the public register costs money. The verification service must cover it. If it can’t, setup stops. Assert won’t use your own money.\n\nCovering this cost gives the service no access to your wallet or your 24 words."),
};

export const delayInfo = {
  title: msg("Why is this taking longer?"),
  body: msg("The service hasn’t confirmed the setup cost yet. We can check the same request without sending your passport again.\n\nIf you leave, you may need to scan again. Keep Assert installed. If you’re still waiting, contact the verification service. Never share your 24 words."),
};

export const setupCopy = {
  checking: { title: msg("Checking your passport"), body: msg("The verification service is checking the signature on your passport chip.") },
  rechecking: { title: msg("Checking setup"), body: msg("We’re checking whether the service covered the cost of your digital ID.") },
  missing: { title: msg("Check your passport again"), body: msg("This phone couldn’t find the setup details. Send your passport details again so the service can look up the same request.") },
  manual: { title: msg("Setup is still pending"), body: msg("Your passport passed the check. This service needs your passport details again to check if it can cover setup.") },
  delayed: { title: msg("Still waiting for the service"), body: msg("You won’t be charged. Check again without sending your passport, or come back later. You may need to scan again if you leave.") },
  pending: { title: msg("Just a little longer"), body: msg("Your passport passed the check. We’re waiting for the service to confirm it can cover the setup cost.") },
  unavailable: { title: msg("ID setup paused"), body: msg("The service can’t cover the setup cost right now. You don’t need to pay. Try again later or contact the service.") },
  interrupted: { title: msg("Let’s finish setting up"), body: msg("We couldn’t confirm the setup cost. Keep Assert installed and try again on this phone.") },
  existing: { title: msg("You already have a digital ID"), body: msg("Use the ID on this phone to get your passport certificate. There’s no new setup cost.") },
  history: { title: msg("Check your earlier ID"), body: msg("We couldn’t check your saved ID. Keep this phone and check your old wallet or identity file before trying again.") },
  expired: { title: msg("Your check expired"), body: msg("The service needs to check your passport again. You can send the same details again or come back later.") },
};
