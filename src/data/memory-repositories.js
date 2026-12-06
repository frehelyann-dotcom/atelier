// Implémentation en mémoire des mêmes interfaces, pour le mode démonstration et les tests.
// Aucune donnée n'est conservée : tout repart de zéro au rechargement.

const uid = () => (globalThis.crypto?.randomUUID?.() ?? `id-${Math.random().toString(36).slice(2)}`);

export const DEMO_SEED = Object.freeze({
  users: [
    { id: 'u-admin', email: 'demo@atelier.local', full_name: 'Yann Fréhel', is_admin: true },
    { id: 'u-cons1', email: 'consultant1@exemple.fr', full_name: 'Consultant 1', is_admin: false },
    { id: 'u-client', email: 'dirigeant@exemple.fr', full_name: 'Dirigeant client', is_admin: false },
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

export class MemoryAuthService {
  constructor(users, { signedInId = null } = {}) {
    this.users = users;
    this.signedInId = signedInId;
  }
  async currentUser() { return this.users.find((u) => u.id === this.signedInId) ?? null; }
  async profile() { const u = await this.currentUser(); return u ? clone(u) : null; }
  async signIn(email) {
    const u = this.users.find((x) => x.email === String(email).trim().toLowerCase()) ?? this.users[0];
    this.signedInId = u.id;
    return clone(u);
  }
  async signOut() { this.signedInId = null; }
  async sendReset() {}
  async updatePassword(password) { if (String(password).length < 8) throw new Error('Mot de passe trop court : 8 caractères au moins.'); }
  onRecovery() {}
}

export class MemoryAppsRepository {
  constructor(apps) { this.apps = apps; }
  async list() { return clone(this.apps); }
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
  async listUsers() { return clone(this.users); }
  async listGrants() { return clone(this.grants); }
  async grant(userId, appId, role = 'user') {
    if (!this.grants.some((g) => g.user_id === userId && g.app_id === appId)) this.grants.push({ user_id: userId, app_id: appId, role });
  }
  async revoke(userId, appId) {
    this.grants.splice(0, this.grants.length, ...this.grants.filter((g) => !(g.user_id === userId && g.app_id === appId)));
  }
}

/** Jeu complet de services de démonstration, chacun sur une copie indépendante des données. */
export function createDemoServices({ signedIn = false } = {}) {
  const seed = clone(DEMO_SEED);
  return {
    auth: new MemoryAuthService(seed.users, { signedInId: signedIn ? 'u-admin' : null }),
    apps: new MemoryAppsRepository(seed.apps),
    access: new MemoryAccessRepository(seed.users, seed.grants),
  };
}
