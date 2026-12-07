// Implémentation en mémoire des mêmes interfaces, pour le mode démonstration et les tests.
// Aucune donnée n'est conservée : tout repart de zéro au rechargement.
import { toSignIn, normalizeCode, normalizeSecret, ALPHABET } from '../domain/credentials.js';

const uid = () => (globalThis.crypto?.randomUUID?.() ?? `id-${Math.random().toString(36).slice(2)}`);
const DOMAIN = 'acces.demo';
const pick = (n) => Array.from({ length: n }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

export const DEMO_SEED = Object.freeze({
  users: [
    { id: 'u-admin', email: 'demo@atelier.local', full_name: 'Yann Fréhel', is_admin: true, login_code: null, contact_email: null, secret: null },
    { id: 'u-cons1', email: `k7qm4p@${DOMAIN}`, full_name: 'Consultant TOPO', is_admin: false, login_code: 'K7QM4P', contact_email: 'consultant@exemple.fr', secret: 'HX4M9QTRWK2P' },
    { id: 'u-client', email: `p3wd8n@${DOMAIN}`, full_name: 'Dirigeant client', is_admin: false, login_code: 'P3WD8N', contact_email: 'dirigeant@exemple.fr', secret: 'TT7KZ4MHQ2RN' },
  ],
  apps: [
    { id: 'a-epure', slug: 'epure', name: 'EPURE', tagline: 'Diagnostic du dirigeant', description: 'Bilan sur cinq axes : énergie, clarté, posture, décision, écosystème.', kind: 'internal', url: 'apps/epure/', shape: 'square', status: 'live', sort_order: 10 },
    { id: 'a-topo', slug: 'topo', name: 'TOPO', tagline: 'Audit d’entreprise', description: 'Recueil terrain, questionnaire salariés anonyme et cartographie du fonctionnement.', kind: 'internal', url: 'apps/topo/', shape: 'triangle', status: 'beta', sort_order: 20 },
    { id: 'a-ennea', slug: 'enneagramme-pro', name: 'Ennéagramme Pro', tagline: 'Profils et dynamiques d’équipe', description: 'Repérage des profils et lecture des dynamiques professionnelles.', kind: 'internal', url: 'apps/enneagramme-pro/', shape: 'circle', status: 'draft', sort_order: 30 },
  ],
  grants: [
    { user_id: 'u-cons1', app_id: 'a-topo', role: 'user' },
    { user_id: 'u-client', app_id: 'a-epure', role: 'user' },
  ],
});

const clone = (x) => structuredClone(x);
const publicUser = ({ secret, ...u }) => clone(u);

export class MemoryAuthService {
  constructor(users, { signedInId = null } = {}) {
    this.users = users;
    this.signedInId = signedInId;
  }
  async currentUser() { return this.users.find((u) => u.id === this.signedInId) ?? null; }
  async profile() { const u = await this.currentUser(); return u ? publicUser(u) : null; }
  async signIn(identifier, secret) {
    // Démonstration : l'adresse de démonstration ouvre l'administrateur avec n'importe quel mot de passe ;
    // un client se connecte avec son vrai code et son vrai code secret.
    if (String(identifier).includes('@')) {
      const admin = this.users.find((u) => u.is_admin);
      this.signedInId = admin.id;
      return publicUser(admin);
    }
    const c = toSignIn(identifier, secret, DOMAIN);
    if (!c.ok) throw new Error(c.error);
    const u = this.users.find((x) => x.login_code === normalizeCode(identifier) && x.secret === c.password);
    if (!u) throw new Error('Code utilisateur ou code secret incorrect.');
    this.signedInId = u.id;
    return publicUser(u);
  }
  async signOut() { this.signedInId = null; }
  async sendReset() {}
  async updatePassword(password) { if (String(password).length < 8) throw new Error('Mot de passe trop court : 8 caractères au moins.'); }
  onRecovery() {}
}

export class MemoryAppsRepository {
  // viewer() renvoie le compte connecté et ses droits : reproduit le filtre que fait la base en réel
  constructor(apps, { viewer = null } = {}) { this.apps = apps; this.viewer = viewer; }
  async list() {
    const v = this.viewer?.();
    if (!v?.user || v.user.is_admin) return clone(this.apps);
    const mine = new Set(v.grants.filter((g) => g.user_id === v.user?.id).map((g) => g.app_id));
    return clone(this.apps.filter((a) => ['live', 'beta'].includes(a.status) && mine.has(a.id)));
  }
  async save(app) {
    if (this.apps.some((a) => a.slug === app.slug && a.id !== app.id)) throw new Error('Ce code d’appli existe déjà.');
    if (app.id) {
      const i = this.apps.findIndex((a) => a.id === app.id);
      if (i < 0) throw new Error('Appli introuvable.');
      this.apps[i] = { ...this.apps[i], ...app };
      return clone(this.apps[i]);
    }
    const created = { ...app, id: uid() };
    this.apps.push(created);
    return clone(created);
  }
  async remove(id) { this.apps.splice(0, this.apps.length, ...this.apps.filter((a) => a.id !== id)); }
}

export class MemoryAccessRepository {
  constructor(users, grants) { this.users = users; this.grants = grants; }
  async listUsers() { return this.users.map(publicUser); }
  async listGrants() { return clone(this.grants); }
  async grant(userId, appId, role = 'user') {
    if (!this.grants.some((g) => g.user_id === userId && g.app_id === appId)) this.grants.push({ user_id: userId, app_id: appId, role });
  }
  async revoke(userId, appId) {
    this.grants.splice(0, this.grants.length, ...this.grants.filter((g) => !(g.user_id === userId && g.app_id === appId)));
  }

  #client(id) {
    const u = this.users.find((x) => x.id === id && x.login_code && !x.is_admin);
    if (!u) throw new Error('Accès client introuvable.');
    return u;
  }
  #newSecret() { const s = pick(12); return { stored: s, shown: s.match(/.{4}/g).join('-') }; }

  async createClient({ label, email, apps = [] }) {
    let code;
    do { code = pick(6); } while (this.users.some((u) => u.login_code === code));
    const s = this.#newSecret();
    const id = uid();
    this.users.push({ id, email: `${code.toLowerCase()}@${DOMAIN}`, full_name: label, is_admin: false, login_code: code, contact_email: email, secret: s.stored });
    apps.forEach((a) => this.grants.push({ user_id: id, app_id: a, role: 'user' }));
    return { user_id: id, code, secret: s.shown };
  }
  async resetSecret(id) {
    const u = this.#client(id);
    const s = this.#newSecret();
    u.secret = s.stored;
    return { user_id: id, code: u.login_code, secret: s.shown };
  }
  async updateClient(id, { label, email }) {
    const u = this.#client(id);
    u.full_name = label;
    u.contact_email = email;
    return { user_id: id };
  }
  async deleteClient(id) {
    this.#client(id);
    this.users.splice(0, this.users.length, ...this.users.filter((u) => u.id !== id));
    this.grants.splice(0, this.grants.length, ...this.grants.filter((g) => g.user_id !== id));
    return { user_id: id };
  }
}

/** Jeu complet de services de démonstration, chacun sur une copie indépendante des données. */
export function createDemoServices({ signedIn = false } = {}) {
  const seed = clone(DEMO_SEED);
  const auth = new MemoryAuthService(seed.users, { signedInId: signedIn ? 'u-admin' : null });
  const viewer = () => ({ user: seed.users.find((u) => u.id === auth.signedInId), grants: seed.grants });
  return {
    auth,
    apps: new MemoryAppsRepository(seed.apps, { viewer }),
    access: new MemoryAccessRepository(seed.users, seed.grants),
  };
}

export { normalizeSecret };
