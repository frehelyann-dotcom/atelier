// Vue pure : choix d'un mot de passe (invitation ou mot de passe oublié).
import { esc } from '../dom.js';

export function passwordView({ mode = 'set', error = '' } = {}) {
  const title = mode === 'invite' ? 'Bienvenue, choisis ton mot de passe' : 'Nouveau mot de passe';
  return `<div class="sheet-pill"></div>
    <div class="sheet-title">${title}</div>
    <form id="password-form" novalidate>
      <div class="field"><label for="p1">Mot de passe (8 caractères au moins)</label>
        <input class="input" id="p1" name="p1" type="password" autocomplete="new-password" minlength="8" required></div>
      <div class="field"><label for="p2">Confirmation</label>
        <input class="input" id="p2" name="p2" type="password" autocomplete="new-password" minlength="8" required></div>
      ${error ? `<div class="field-error" style="margin-bottom:10px">${esc(error)}</div>` : ''}
      <button type="submit" class="btn btn-primary block">Enregistrer le mot de passe</button>
    </form>`;
}
