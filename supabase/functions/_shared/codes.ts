// Codes d'accès des clients. Module pur, testé par deno test.
// Alphabet sans caractères ambigus (pas de 0/O, 1/I/L) : un code se dicte au téléphone sans erreur.
// Ces règles sont reprises à l'identique côté navigateur dans src/domain/credentials.js.

export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const SECRET_GROUPS = 3;
export const SECRET_GROUP_LENGTH = 4;

function randomChars(n: number): string {
  // Tirage sans biais : on rejette les octets qui tomberaient au-delà d'un multiple de l'alphabet
  const max = 256 - (256 % ALPHABET.length);
  let out = '';
  while (out.length < n) {
    const bytes = crypto.getRandomValues(new Uint8Array(n * 2));
    for (const b of bytes) {
      if (b < max && out.length < n) out += ALPHABET[b % ALPHABET.length];
    }
  }
  return out;
}

/** Code utilisateur, ex. K7QM4P (environ 30 bits, sert d'identifiant, pas de secret). */
export function generateCode(): string {
  return randomChars(CODE_LENGTH);
}

/** Code secret affiché en groupes, ex. HX4M-9QTR-WK2P (environ 59 bits). */
export function generateSecret(): string {
  const raw = randomChars(SECRET_GROUPS * SECRET_GROUP_LENGTH);
  return raw.match(new RegExp(`.{${SECRET_GROUP_LENGTH}}`, 'g'))!.join('-');
}

/** Forme saisie au clavier vers forme enregistrée : majuscules, sans espaces ni tirets. */
export function normalizeSecret(secret: string): string {
  return String(secret ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function normalizeCode(code: string): string {
  return String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isValidCode(code: string): boolean {
  return new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`).test(code);
}

/** Adresse technique du compte Supabase d'un client. Elle ne reçoit jamais de mail. */
export function codeEmail(code: string, domain: string): string {
  return `${normalizeCode(code).toLowerCase()}@${domain}`;
}

export function isEmail(value: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(value ?? '')) && String(value).length <= 254;
}
