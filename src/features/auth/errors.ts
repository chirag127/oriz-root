// Plain-language messages for Firebase Auth and Firestore error codes.
// Codes: https://firebase.google.com/docs/reference/js/auth#autherrorcodes

export function authErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const { code } = error as { code: unknown };
    return typeof code === 'string' ? code : null;
  }
  return null;
}

const MESSAGES: Readonly<Record<string, string>> = {
  'auth/popup-closed-by-user': 'The sign-in window was closed before you finished. Please try again.',
  'auth/cancelled-popup-request': 'The sign-in window was closed before you finished. Please try again.',
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for oriz.in and try again.',
  'auth/operation-not-allowed': 'This sign-in method is not turned on yet. Please choose another one.',
  'auth/account-exists-with-different-credential':
    'This email already uses another sign-in method. Please sign in with that method.',
  'auth/unauthorized-domain': 'Sign-in is not allowed on this address yet. Please use oriz.in.',
  'auth/invalid-email': 'Please enter a valid email address, like name@example.com.',
  'auth/invalid-action-code': 'This sign-in link has expired or was already used. Please ask for a new one.',
  'auth/expired-action-code': 'This sign-in link has expired. Please ask for a new one.',
  // Spark plan allows only 5 email-link sign-ins a day (https://firebase.google.com/docs/auth/limits).
  'auth/quota-exceeded':
    'Too many sign-in emails were sent today. Please use Google, GitHub or Microsoft, or try tomorrow.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/network-request-failed': 'No network connection. Please check your connection and try again.',
  'auth/requires-recent-login': 'For safety, please sign in again, then repeat this step.',
  'auth/user-disabled': 'This account has been turned off. Please email support.',
  'permission-denied': 'The server refused this change. Please sign in again and retry.',
  unavailable: 'The sync service is not reachable right now. Your items are safe on this device.',
};

export function describeAuthError(error: unknown): string {
  const code = authErrorCode(error);
  if (code && Object.hasOwn(MESSAGES, code)) return MESSAGES[code] as string;
  return 'Something went wrong. Your items are safe on this device. Please try again.';
}
