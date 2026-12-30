/** Who a player is, apart from their farm. Shared by the sign up form and the server, which has the final say. */
export interface Player { name: string; legal: string }

/** Change this when the terms or privacy policy change in a way that matters. Everyone with an account is then asked to agree again. */
export const LEGAL_VERSION = '2026-12-30';

const RESERVED = ['awdlabs', 'awd_labs', 'farmsteadvalley', 'admin', 'moderator', 'support'];
/** Why a farmer name can't be used, or null if it is fine. */
export function nameProblem(name: string): string | null {
  if (name.length < 3 || name.length > 16) return 'Use 3 to 16 characters.';
  if (!/^[A-Za-z0-9_]+$/.test(name)) return 'Use letters, numbers and _ only.';
  return RESERVED.includes(name.toLowerCase()) ? 'That name is kept back. Try another.' : null;
}
export const passwordChecks = (p: string) => [
  { text: '8 or more characters', ok: p.length >= 8 }, { text: 'A capital letter', ok: /[A-Z]/.test(p) }, { text: 'A number', ok: /[0-9]/.test(p) },
];
