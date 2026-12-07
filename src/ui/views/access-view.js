// Vues pures : accès des clients (liste, fiche, codes à transmettre).
import { esc } from '../dom.js';

function clientCard({ user, cells }, confirmDeleteId) {
  const confirming = confirmDeleteId === user.id;
  return `<div class="card access-card">
    <div class="card-body">
      <div class="access-who">
        <span class="list-title">${esc(user.full_name || 'Sans nom')}</span>
        <span class="tag blue code-tag">${esc(user.login_code)}</span>
      </div>
      <div class="list-sub">${esc(user.contact_email ?? 'adresse manquante')}</div>
      <div class="chips" style="margin-top:10px">${cells.map((c) => `
        <button class="chip${c.granted ? ' on-blue' : ''}" data-toggle-user="${esc(user.id)}" data-toggle-app="${esc(c.app.id)}" aria-pressed="${c.granted}">${esc(c.app.name)}</button>`).join('')}</div>
      <div class="access-actions">
        <button class="btn btn-small" data-client-edit="${esc(user.id)}">Modifier</button>
        <button class="btn btn-small" data-client-secret="${esc(user.id)}">Nouveau code secret</button>
        <button class="btn btn-small btn-danger" data-client-delete="${esc(user.id)}" data-confirm="${confirming}">${confirming ? 'Confirmer la suppression' : 'Supprimer'}</button>
      </div>
    </div>
  </div>`;
}

function adminCard({ user }) {
  return `<div class="card access-card"><div class="card-body">
    <div class="access-who"><span class="list-title">${esc(user.full_name || user.email)}</span><span class="tag dark">Administrateur</span></div>
    <div class="list-sub">${esc(user.email)}</div>
    <div class="hint">Accès à toutes les applis, connexion par e-mail et mot de passe.</div>
  </div></div>`;
}

export function accessView(matrix, { confirmDeleteId = null } = {}) {
  const admins = matrix.rows.filter((r) => r.user.is_admin);
  const clients = matrix.rows.filter((r) => !r.user.is_admin && r.user.login_code);
  return `<button class="btn btn-primary block" data-action="new-client">Nouvel accès client</button>
    <div class="section-title blue">Clients <span class="count">${clients.length}</span></div>
    <div class="stack">${clients.length ? clients.map((r) => clientCard(r, confirmDeleteId)).join('') : '<div class="empty">Aucun accès client pour le moment.</div>'}</div>
    <div class="section-title">Administration</div>
    <div class="stack">${admins.map(adminCard).join('')}</div>
    <div class="note" style="margin-top:16px"><span class="note-label">Comment ça marche</span>Chaque client reçoit un code utilisateur et un code secret. Son adresse ne sert qu’à recevoir ses rapports : elle n’est visible que de toi. Touche le nom d’une appli pour l’ouvrir ou la fermer à ce client.</div>`;
}

const field = (label, name, value, errors, extra = '') => `
  <div class="field"><label for="c-${name}">${label}</label>
    <input class="input" id="c-${name}" name="${name}" value="${esc(value ?? '')}" ${extra}>
    ${errors[name] ? `<span class="field-error">${esc(errors[name])}</span>` : ''}
  </div>`;

export function clientFormView(client, apps, errors = {}, { busy = false } = {}) {
  const editing = Boolean(client?.id);
  const selected = new Set(client?.apps ?? apps.filter((a) => a.slug === 'epure').map((a) => a.id));
  return `<div class="sheet-pill"></div>
    <div class="sheet-title">${editing ? 'Modifier l’accès' : 'Nouvel accès client'}</div>
    <form id="client-form" novalidate>
      ${editing ? `<input type="hidden" name="user_id" value="${esc(client.id)}">` : ''}
      ${field('Nom du client', 'label', client?.label, errors, 'maxlength="60" autocomplete="off" required')}
      ${field('E-mail du client (reçoit ses rapports)', 'email', client?.email, errors, 'type="email" inputmode="email" autocomplete="off" required')}
      ${editing ? '' : `<div class="field"><label>Applis ouvertes</label>
        <div class="chips">${apps.filter((a) => a.status !== 'archived').map((a) => `
          <label class="chip chip-check"><input type="checkbox" name="apps" value="${esc(a.id)}"${selected.has(a.id) ? ' checked' : ''}> ${esc(a.name)}</label>`).join('')}</div></div>`}
      ${errors._global ? `<div class="field-error" style="margin-bottom:10px">${esc(errors._global)}</div>` : ''}
      <div class="form-actions">
        <button type="button" class="btn" data-action="close-sheet">Annuler</button>
        <button type="submit" class="btn btn-primary"${busy ? ' disabled' : ''}>${busy ? 'Un instant…' : editing ? 'Enregistrer' : 'Créer l’accès'}</button>
      </div>
    </form>`;
}

export function credentialsView({ label, code, secret, renewed = false, url }) {
  return `<div class="sheet-pill"></div>
    <div class="sheet-title">${renewed ? 'Nouveau code secret' : 'Accès créé'} · ${esc(label)}</div>
    <div class="creds">
      <div class="cred"><span class="cred-label">Adresse</span><span class="cred-url">${esc(url)}</span></div>
      <div class="cred"><span class="cred-label">Code utilisateur</span><span class="cred-value">${esc(code)}</span></div>
      <div class="cred"><span class="cred-label">Code secret</span><span class="cred-value">${esc(secret)}</span></div>
    </div>
    <div class="note" style="margin:12px 0"><span class="note-label">Affiché une seule fois</span>Le code secret n’est conservé nulle part en clair : note-le maintenant. ${renewed ? 'L’ancien ne fonctionne plus. ' : ''}Bonne pratique : envoie le code utilisateur par mail et le code secret par SMS.</div>
    <div class="form-actions">
      <button type="button" class="btn" data-action="copy-credentials">Copier</button>
      <button type="button" class="btn btn-primary" data-action="close-sheet">C’est noté</button>
    </div>`;
}
