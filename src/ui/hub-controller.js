// Contrôleur du portail : seul module qui relie services de données et vues.
// Il reçoit ses services de l'extérieur (inversion des dépendances) : Supabase ou mémoire, il ne fait pas la différence.
import { brandLogo, formToObject } from './dom.js';
import { ThemeService } from './theme.js';
import { validateApp } from '../domain/app-model.js';
import { buildCatalog } from '../domain/catalog.js';
import { buildAccessMatrix } from '../domain/access-matrix.js';
import { catalogView } from './views/catalog-view.js';
import { manageView, appFormView } from './views/manage-view.js';
import { accessView, clientFormView, credentialsView } from './views/access-view.js';
import { validateClientForm } from '../domain/client-form.js';
import { credentialsText } from '../domain/credentials.js';
import { passwordView } from './views/password-view.js';

const ADMIN_ROUTES = new Set(['manage', 'access']);

export class HubController {
  constructor({ services, config, demo, win = window }) {
    this.auth = services.auth;
    this.apps = services.apps;
    this.access = services.access;
    this.config = config;
    this.demo = demo;
    this.win = win;
    this.doc = win.document;
    this.state = { route: 'catalog', query: '', profile: null, appsCache: [], usersCache: [], grantsCache: [], editing: null, confirmDelete: false, confirmDeleteId: null, credentials: null, refused: '' };
    const params = new URLSearchParams(win.location.search);
    this.next = params.get('next');
    this.state.refused = params.get('refus') ?? '';
    // Le fragment d'adresse est capturé dans index.html avant que Supabase ne l'efface en ouvrant la session
    const hash = win.__ATELIER_INITIAL_HASH ?? win.location.hash;
    this.pendingPassword = /type=invite/.test(hash) ? 'invite' : /type=recovery/.test(hash) ? 'reset' : null;
  }

  $(id) { return this.doc.getElementById(id); }

  async start() {
    this.renderChrome();
    this.bindEvents();
    ThemeService.watch();
    this.auth.onRecovery(() => { if (this.state.passwordMode !== 'reset') this.openPassword('reset'); });
    const user = await this.safe(() => this.auth.currentUser());
    if (user) await this.enter(); else this.showLogin();
  }

  // ── Coquille ─────────────────────────────────────────────────────
  renderChrome() {
    const { HUB_NAME, HUB_SUBTITLE, APP_VERSION } = this.config;
    this.doc.querySelectorAll('[data-brand]').forEach((el) => { el.innerHTML = brandLogo(HUB_NAME); });
    this.$('app-sub').textContent = `${HUB_SUBTITLE} · ${APP_VERSION} ⓘ`;
    this.$('about-version').textContent = `Version ${APP_VERSION}${this.demo ? ' · démonstration' : ''}`;
    this.$('demo-banner').hidden = !this.demo;
    this.$('login-help').textContent = this.demo
      ? 'Démonstration : demo@atelier.local avec n’importe quel mot de passe, ou le client P3WD8N / TT7K-Z4MH-Q2RN.'
      : 'Votre code utilisateur et votre code secret vous ont été remis par Yann Fréhel.';
  }

  showLogin() {
    this.$('login').hidden = false;
    this.$('login-email').focus();
  }

  async enter() {
    const profile = await this.safe(() => this.auth.profile());
    if (!profile) { this.showLogin(); return; }
    this.state.profile = profile;
    this.$('login').hidden = true;
    this.$('about-account').textContent = profile.email;
    this.doc.querySelectorAll('[data-admin-only]').forEach((el) => { el.hidden = !profile.is_admin; });
    if (this.pendingPassword) {
      const mode = this.pendingPassword;
      this.pendingPassword = null;
      this.cleanUrl();
      await this.go('catalog');
      this.openPassword(mode);
      return;
    }
    if (this.redirectToNext()) return;
    this.cleanUrl();
    await this.go('catalog');
    this.state.refused = '';   // message d'accès refusé affiché une seule fois
  }

  redirectToNext() {
    if (!this.next) return false;
    try {
      const target = new URL(this.next, this.win.location.href);
      if (target.origin !== this.win.location.origin) return false;
      this.win.location.replace(target.href);
      return true;
    } catch { return false; }
  }

  cleanUrl() {
    if (this.win.location.search || this.win.location.hash) {
      this.win.history.replaceState(null, '', this.win.location.pathname);
    }
  }

  // ── Navigation ───────────────────────────────────────────────────
  async go(route) {
    if (ADMIN_ROUTES.has(route) && !this.state.profile?.is_admin) route = 'catalog';
    this.state.route = route;
    this.doc.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.route === route));
    const view = this.$('view');
    view.innerHTML = '<div class="empty">Chargement…</div>';
    const html = await this.safe(() => this.renderRoute(route));
    if (html != null) view.innerHTML = html;
    view.scrollTop = 0;
  }

  async renderRoute(route) {
    if (route === 'manage') {
      this.state.appsCache = await this.apps.list();
      return manageView(this.state.appsCache);
    }
    if (route === 'access') {
      const [users, apps, grants] = await Promise.all([this.access.listUsers(), this.apps.list(), this.access.listGrants()]);
      Object.assign(this.state, { appsCache: apps, usersCache: users, grantsCache: grants });
      return accessView(buildAccessMatrix(users, apps, grants), { confirmDeleteId: this.state.confirmDeleteId });
    }
    this.state.appsCache = await this.apps.list();
    return this.catalogHtml();
  }

  catalogHtml() {
    const { appsCache, query, profile, refused } = this.state;
    const groups = buildCatalog(appsCache, { isAdmin: profile?.is_admin, query });
    return catalogView({ groups, query, isAdmin: profile?.is_admin, profile, refused, baseHref: this.win.location.href });
  }

  // ── Volet bas ────────────────────────────────────────────────────
  openSheet(html) {
    this.$('sheet').innerHTML = html;
    this.$('sheet-backdrop').classList.add('open');
    this.$('sheet').querySelector('input:not([type=hidden]), select, textarea')?.focus();
  }

  closeSheet() {
    this.$('sheet-backdrop').classList.remove('open');
    this.state.editing = null;
    this.state.confirmDelete = false;
    this.state.passwordMode = null;
    this.state.credentials = null;
  }

  openAppForm(app = {}, errors = {}) {
    this.state.editing = app;
    this.openSheet(appFormView(app, errors, { confirmDelete: this.state.confirmDelete }));
  }

  openPassword(mode, error = '') {
    this.state.passwordMode = mode;
    this.openSheet(passwordView({ mode, error }));
  }

  // ── Actions ──────────────────────────────────────────────────────
  async login() {
    const email = this.$('login-email').value.trim();
    const password = this.$('login-pass').value;
    const out = this.$('login-error');
    if (!email || !password) { out.textContent = 'Saisissez votre code utilisateur et votre code secret.'; return; }
    out.textContent = '';
    try {
      await this.auth.signIn(email, password);
      this.$('login-pass').value = '';
      await this.enter();
    } catch (e) { out.textContent = e.message; }
  }

  async forgot() {
    const email = this.$('login-email').value.trim();
    const out = this.$('login-error');
    if (!email.includes('@')) { out.textContent = 'Code secret perdu : demandez-en un nouveau à Yann Fréhel.'; return; }
    try {
      await this.auth.sendReset(email, this.win.location.origin + this.win.location.pathname);
      out.textContent = 'Si ce compte existe, un lien vient de partir par e-mail.';
    } catch (e) { out.textContent = e.message; }
  }

  async logout() {
    this.$('about').classList.remove('open');
    await this.safe(() => this.auth.signOut());
    this.state.profile = null;
    this.$('view').innerHTML = '';
    this.showLogin();
  }

  async saveApp(form) {
    const raw = formToObject(form);
    const { ok, value, errors } = validateApp(raw);
    if (!ok) { this.openAppForm(raw, errors); return; }
    try {
      await this.apps.save(value);
      this.closeSheet();
      this.toast('Appli enregistrée.');
      await this.go('manage');
    } catch (e) {
      const dup = /duplicate|unique|existe déjà/i.test(e.message);
      this.openAppForm(raw, dup ? { slug: 'Ce code est déjà utilisé par une autre appli.' } : { _global: e.message });
    }
  }

  async deleteApp(confirmed) {
    const app = this.state.editing;
    if (!app?.id) return;
    if (!confirmed) { this.state.confirmDelete = true; this.openAppForm(app); return; }
    const ok = await this.safe(() => this.apps.remove(app.id));
    if (ok === null) return;
    this.closeSheet();
    this.toast('Appli supprimée. Ses fichiers restent dans le dépôt GitHub.');
    await this.go('manage');
  }

  async toggleAccess(button) {
    const { toggleUser, toggleApp } = button.dataset;
    const granted = button.getAttribute('aria-pressed') === 'true';
    button.disabled = true;
    const done = await this.safe(() => (granted ? this.access.revoke(toggleUser, toggleApp) : this.access.grant(toggleUser, toggleApp)).then(() => true));
    button.disabled = false;
    if (!done) return;
    button.setAttribute('aria-pressed', String(!granted));
    button.classList.toggle('on-blue', !granted);
  }

  async savePassword(form) {
    const { p1, p2 } = formToObject(form);
    if (String(p1).length < 8) return this.openPassword(this.state.passwordMode, 'Mot de passe trop court : 8 caractères au moins.');
    if (p1 !== p2) return this.openPassword(this.state.passwordMode, 'Les deux saisies ne correspondent pas.');
    try {
      await this.auth.updatePassword(p1);
      this.closeSheet();
      this.toast('Mot de passe enregistré.');
      if (!this.state.profile) await this.enter();
    } catch (e) { this.openPassword(this.state.passwordMode, e.message); }
  }

  // ── Accès clients ────────────────────────────────────────────────
  userById(id) { return this.state.usersCache.find((u) => u.id === id); }

  openClientForm(client = null, errors = {}, opts = {}) {
    this.openSheet(clientFormView(client, this.state.appsCache, errors, opts));
  }

  async saveClient(form) {
    const raw = {
      user_id: form.querySelector('[name=user_id]')?.value || null,
      label: form.querySelector('[name=label]').value,
      email: form.querySelector('[name=email]').value,
      apps: [...form.querySelectorAll('[name=apps]:checked')].map((i) => i.value),
    };
    const { ok, value, errors } = validateClientForm(raw);
    const draft = { id: raw.user_id, label: raw.label, email: raw.email, apps: raw.apps };
    if (!ok) return this.openClientForm(draft, errors);
    this.openClientForm(draft, {}, { busy: true });
    try {
      if (raw.user_id) {
        await this.access.updateClient(raw.user_id, value);
        this.closeSheet();
        this.toast('Accès modifié.');
      } else {
        const res = await this.access.createClient(value);
        this.showCredentials({ label: value.label, code: res.code, secret: res.secret });
      }
      await this.go('access');
      if (this.state.credentials) this.openSheet(credentialsView(this.state.credentials));
    } catch (e) {
      this.openClientForm(draft, { _global: e.message });
    }
  }

  showCredentials({ label, code, secret, renewed = false }) {
    const url = new URL('./', this.win.location.href).href;
    this.state.credentials = { label, code, secret, renewed, url };
    this.openSheet(credentialsView(this.state.credentials));
  }

  async resetSecret(id) {
    const u = this.userById(id);
    if (!u) return;
    const res = await this.safe(() => this.access.resetSecret(id));
    if (res) this.showCredentials({ label: u.full_name, code: res.code, secret: res.secret, renewed: true });
  }

  async deleteClient(id, button) {
    if (button.dataset.confirm !== 'true') {
      this.state.confirmDeleteId = id;
      return this.go('access');
    }
    this.state.confirmDeleteId = null;
    const ok = await this.safe(() => this.access.deleteClient(id));
    if (ok) this.toast('Accès supprimé, avec l’adresse et les droits du client.');
    await this.go('access');
  }

  async copyCredentials() {
    const c = this.state.credentials;
    if (!c) return;
    try {
      await this.win.navigator.clipboard.writeText(credentialsText(c));
      this.toast('Codes copiés.');
    } catch { this.toast('Copie impossible : sélectionne les codes à la main.'); }
  }

  // ── Retours utilisateur ──────────────────────────────────────────
  toast(message) {
    const el = this.$('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  /** Exécute une opération ; en cas d'échec, affiche le message et renvoie null. */
  async safe(fn) {
    try { const r = await fn(); return r === undefined ? true : r; } catch (e) { this.toast(e.message || 'Erreur inattendue.'); return null; }
  }

  // ── Événements : délégation par attributs data-*, jamais de texte dans onclick ──
  bindEvents() {
    const doc = this.doc;
    doc.addEventListener('click', (ev) => {
      const t = ev.target.closest('[data-route],[data-action],[data-edit],[data-toggle-user],[data-theme-choice],[data-client-edit],[data-client-secret],[data-client-delete]');
      if (!t) return;
      if (t.dataset.route) this.go(t.dataset.route);
      else if (t.dataset.edit) { this.state.confirmDelete = false; this.openAppForm(this.state.appsCache.find((a) => a.id === t.dataset.edit) ?? {}); }
      else if (t.dataset.toggleUser) this.toggleAccess(t);
      else if (t.dataset.clientEdit) { const u = this.userById(t.dataset.clientEdit); if (u) this.openClientForm({ id: u.id, label: u.full_name, email: u.contact_email }); }
      else if (t.dataset.clientSecret) this.resetSecret(t.dataset.clientSecret);
      else if (t.dataset.clientDelete) this.deleteClient(t.dataset.clientDelete, t);
      else if (t.dataset.themeChoice) ThemeService.set(t.dataset.themeChoice);
      else this.onAction(t.dataset.action, t, ev);
    });
    doc.addEventListener('submit', (ev) => {
      ev.preventDefault();
      // getAttribute et non .id : un champ nommé "id" dans le formulaire masquerait la propriété .id
      const formId = ev.target.getAttribute('id');
      if (formId === 'app-form') this.saveApp(ev.target);
      if (formId === 'password-form') this.savePassword(ev.target);
      if (formId === 'client-form') this.saveClient(ev.target);
    });
    doc.addEventListener('input', (ev) => {
      if (ev.target.id !== 'search') return;
      this.state.query = ev.target.value;
      const pos = ev.target.selectionStart;
      this.$('view').innerHTML = this.catalogHtml();
      const input = this.$('search');
      input.focus();
      input.setSelectionRange(pos, pos);
    });
    doc.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' && (ev.target.id === 'login-email' || ev.target.id === 'login-pass')) this.login();
      if (ev.key === 'Escape') {
        if (this.state.passwordMode !== 'invite') this.closeSheet();
        this.$('about').classList.remove('open');
      }
    });
  }

  onAction(action, el, ev) {
    switch (action) {
      case 'login': return this.login();
      case 'forgot': return this.forgot();
      case 'logout': return this.logout();
      case 'about': this.$('about').classList.add('open'); return ThemeService.sync();
      case 'close-about': if (ev.target === el) el.classList.remove('open'); return undefined;
      case 'close-sheet-backdrop': if (ev.target === el && this.state.passwordMode !== 'invite') this.closeSheet(); return undefined;
      case 'close-sheet': return this.closeSheet();
      case 'new-app': this.state.confirmDelete = false; return this.openAppForm({});
      case 'new-client': return this.openClientForm(null);
      case 'copy-credentials': return this.copyCredentials();
      case 'delete-app': return this.deleteApp(false);
      case 'delete-app-confirm': return this.deleteApp(true);
      default: return undefined;
    }
  }
}
