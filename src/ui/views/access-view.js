// Vue pure : droits d'accès par compte.
import { esc } from '../dom.js';

export function accessView(matrix) {
  if (!matrix.rows.length) return '<div class="empty">Aucun compte pour le moment.</div>';
  const cards = matrix.rows.map(({ user, cells }) => `
    <div class="card access-card">
      <div class="card-body">
        <div class="access-who">
          <span class="list-title">${esc(user.full_name || user.email)}</span>
          ${user.is_admin ? '<span class="tag blue">Administrateur</span>' : ''}
        </div>
        <div class="list-sub">${esc(user.email)}</div>
        ${user.is_admin
          ? '<div class="hint">Accès à toutes les applis.</div>'
          : `<div class="chips" style="margin-top:10px">${cells.map((c) => `
              <button class="chip${c.granted ? ' on-blue' : ''}" data-toggle-user="${esc(user.id)}" data-toggle-app="${esc(c.app.id)}" aria-pressed="${c.granted}">
                ${esc(c.app.name)}</button>`).join('')}</div>`}
      </div>
    </div>`).join('');

  return `<div class="section-title blue">Qui ouvre quoi</div>
    <div class="stack">${cards}</div>
    <div class="note" style="margin-top:16px"><span class="note-label">Ajouter un compte</span>Dans Supabase : Authentication, Users, Invite user. La personne reçoit un lien, choisit son mot de passe, et son compte apparaît ici. Touche ensuite les applis à lui ouvrir.</div>`;
}
