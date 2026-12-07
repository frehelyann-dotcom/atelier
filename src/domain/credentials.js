// Identifiants de connexion. Module pur, testé par node --test.
// Mêmes règles que supabase/functions/_shared/codes.ts, côté serveur.
//
// Un client saisit son code utilisateur et son code secret.
// L'administrateur saisit son adresse e-mail et son mot de passe dans les mêmes champs.

export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;

export const normalizeCode = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const normalizeSecret = (v) => String(v ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isEmail = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v ?? '').trim()) && String(v).trim().length <= 254;
export const isValidCode = (v) => new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`).test(v);

/** Adresse technique du compte d'un client : elle ne reçoit jamais de mail. */
export const codeEmail = (code, domain) => `${normalizeCode(code).toLowerCase()}@${domain}`;

/**
 * Traduit la saisie de l'écran de connexion en identifiants Supabase.
 * @returns {{ ok: true, kind: 'admin'|'client', email: string, password: string } | { ok: false, error: string }}
 */
export function toSignIn(identifier, secret, domain) {
  const id = String(identifier ?? '').trim();
  if (!id || !String(secret ?? '').trim()) return { ok: false, error: 'Saisissez votre code utilisateur et votre code secret.' };
  if (id.includes('@')) {
    if (!isEmail(id)) return { ok: false, error: 'Adresse e-mail invalide.' };
    return { ok: true, kind: 'admin', email: id.toLowerCase(), password: String(secret) };
  }
  const code = normalizeCode(id);
  if (!isValidCode(code)) return { ok: false, error: `Le code utilisateur compte ${CODE_LENGTH} caractères, par exemple K7QM4P.` };
  return { ok: true, kind: 'client', email: codeEmail(code, domain), password: normalizeSecret(secret) };
}

/** Texte prêt à transmettre au client. */
export function credentialsText({ code, secret, url }) {
  return `Votre accès à l'Atelier Yann Fréhel\nAdresse : ${url}\nCode utilisateur : ${code}\nCode secret : ${secret}`;
}
