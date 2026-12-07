// Fiche d'un accès client : validation. Module pur, testé par node --test.
import { isEmail } from './credentials.js';

/**
 * @param {{ label?: string, email?: string, apps?: string[] }} input
 * @returns {{ ok: boolean, value: { label: string, email: string, apps: string[] }, errors: Record<string,string> }}
 */
export function validateClientForm(input = {}) {
  const value = {
    label: String(input.label ?? '').trim().replace(/\s+/g, ' '),
    email: String(input.email ?? '').trim().toLowerCase(),
    apps: [...new Set((input.apps ?? []).map(String).filter(Boolean))],
  };
  const errors = {};
  if (!value.label) errors.label = 'Le nom du client est obligatoire.';
  else if (value.label.length > 60) errors.label = '60 caractères au plus.';
  if (!isEmail(value.email)) errors.email = 'Adresse e-mail invalide : c’est là que partiront les rapports.';
  return { ok: Object.keys(errors).length === 0, value, errors };
}
