// Utilitaires d'affichage partagés par le portail et les applis.

/** Échappement systématique de tout texte injecté dans le HTML. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Logo texte suivi des trois formes de la charte. */
export function brandLogo(name) {
  return `${esc(name)}<span class="shape shape-square"></span><span class="shape shape-triangle"></span><span class="shape shape-circle"></span>`;
}

/** Lit un formulaire en objet simple. */
export function formToObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}
