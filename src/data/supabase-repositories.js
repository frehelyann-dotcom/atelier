// Implémentation Supabase des trois interfaces du portail.
// Les vues et le contrôleur n'en connaissent que les méthodes, jamais Supabase.
//
// AuthService      : currentUser, profile, signIn, signOut, sendReset, updatePassword, onRecovery
// AppsRepository   : list, save, remove
// AccessRepository : listUsers, listGrants, grant, revoke

const APP_COLUMNS = 'id,slug,name,tagline,description,kind,url,shape,status,sort_order';

const AUTH_MESSAGES = [
  [/invalid login credentials/i, 'Adresse ou mot de passe incorrect.'],
  [/email not confirmed/i, 'Adresse pas encore confirmée : ouvre le lien reçu par e-mail.'],
  [/password should be at least/i, 'Mot de passe trop court : 8 caractères au moins.'],
  [/rate limit|too many/i, 'Trop de tentatives. Réessaie dans quelques minutes.'],
  [/abort|fetch|network/i, 'Connexion impossible. Vérifie le réseau puis réessaie.'],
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
  constructor(client) { this.client = client; }

  async currentUser() {
    const { data } = await this.client.auth.getSession();
    return data.session?.user ?? null;
  }

  async profile() {
    const user = await this.currentUser();
    if (!user) return null;
    return unwrap(await this.client.from('hub_profiles').select('id,email,full_name,is_admin').eq('id', user.id).single());
  }

  async signIn(email, password) {
    return unwrap(await this.client.auth.signInWithPassword({ email, password })).user;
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
    return unwrap(await this.client.from('hub_profiles').select('id,email,full_name,is_admin').order('email'));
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
}
