// Implémentation Supabase des trois interfaces du portail.
// Les vues et le contrôleur n'en connaissent que les méthodes, jamais Supabase.
//
// AuthService      : currentUser, profile, signIn(identifiant, secret), signOut, sendReset, updatePassword, onRecovery
// AppsRepository   : list, save, remove
// AccessRepository : listUsers, listGrants, grant, revoke,
//                    createClient, resetSecret, updateClient, deleteClient (par la fonction serveur hub-admin)
import { toSignIn } from '../domain/credentials.js';

const APP_COLUMNS = 'id,slug,name,tagline,description,kind,url,shape,status,sort_order';

const AUTH_MESSAGES = [
  [/invalid login credentials/i, 'Code utilisateur ou code secret incorrect.'],
  [/email not confirmed/i, 'Compte pas encore activé.'],
  [/password should be at least/i, 'Mot de passe trop court : 8 caractères au moins.'],
  [/rate limit|too many/i, 'Trop de tentatives. Réessayez dans quelques minutes.'],
  [/abort|fetch|network/i, 'Connexion impossible. Vérifiez le réseau puis réessayez.'],
];

export function translateError(error) {
  const msg = String(error?.message ?? error ?? '');
  const hit = AUTH_MESSAGES.find(([re]) => re.test(msg));
  return new Error(hit ? hit[1] : 'Opération refusée. ' + msg);
}

function unwrap({ data, error }) {
  if (error) throw translateError(error);
  return data;
}

export class SupabaseAuthService {
  constructor(client, { codeDomain }) { this.client = client; this.codeDomain = codeDomain; }

  async currentUser() {
    const { data } = await this.client.auth.getSession();
    return data.session?.user ?? null;
  }

  async profile() {
    const user = await this.currentUser();
    if (!user) return null;
    return unwrap(await this.client.from('hub_profiles').select('id,email,full_name,is_admin,login_code').eq('id', user.id).single());
  }

  async signIn(identifier, secret) {
    const c = toSignIn(identifier, secret, this.codeDomain);
    if (!c.ok) throw new Error(c.error);
    return unwrap(await this.client.auth.signInWithPassword({ email: c.email, password: c.password })).user;
  }

  async signOut() { await this.client.auth.signOut(); }

  async sendReset(email, redirectTo) {
    unwrap(await this.client.auth.resetPasswordForEmail(email, { redirectTo }));
  }

  async updatePassword(password) {
    unwrap(await this.client.auth.updateUser({ password }));
  }

  onRecovery(callback) {
    this.client.auth.onAuthStateChange((event) => { if (event === 'PASSWORD_RECOVERY') callback(); });
  }
}

export class SupabaseAppsRepository {
  constructor(client) { this.client = client; }

  async list() {
    return unwrap(await this.client.from('hub_apps').select(APP_COLUMNS).order('sort_order').order('name'));
  }

  async save(app) {
    const { id, ...row } = app;
    const query = id
      ? this.client.from('hub_apps').update(row).eq('id', id)
      : this.client.from('hub_apps').insert(row);
    return unwrap(await query.select(APP_COLUMNS).single());
  }

  async remove(id) {
    unwrap(await this.client.from('hub_apps').delete().eq('id', id));
  }
}

export class SupabaseAccessRepository {
  constructor(client) { this.client = client; }

  async listUsers() {
    const [users, contacts] = await Promise.all([
      this.client.from('hub_profiles').select('id,email,full_name,is_admin,login_code').order('full_name'),
      this.client.from('hub_contacts').select('user_id,email'),
    ]);
    const byId = new Map(unwrap(contacts).map((c) => [c.user_id, c.email]));
    return unwrap(users).map((u) => ({ ...u, contact_email: byId.get(u.id) ?? null }));
  }

  async listGrants() {
    return unwrap(await this.client.from('hub_app_access').select('user_id,app_id,role'));
  }

  async grant(userId, appId, role = 'user') {
    unwrap(await this.client.from('hub_app_access').upsert({ user_id: userId, app_id: appId, role }));
  }

  async revoke(userId, appId) {
    unwrap(await this.client.from('hub_app_access').delete().eq('user_id', userId).eq('app_id', appId));
  }

  // ── Accès clients : passent par la fonction serveur, seule autorisée à créer des comptes ──
  async #admin(body) {
    const { data, error } = await this.client.functions.invoke('hub-admin', { body });
    if (error) {
      let message = 'Opération impossible pour le moment.';
      try { message = (await error.context.json()).error ?? message; } catch { /* réponse non JSON */ }
      throw new Error(message);
    }
    return data;
  }

  createClient({ label, email, apps }) { return this.#admin({ action: 'create', label, email, apps }); }
  resetSecret(userId) { return this.#admin({ action: 'reset_secret', user_id: userId }); }
  updateClient(userId, { label, email }) { return this.#admin({ action: 'update', user_id: userId, label, email }); }
  deleteClient(userId) { return this.#admin({ action: 'delete', user_id: userId }); }
}
