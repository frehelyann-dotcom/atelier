// Responsabilité unique : thème clair, sombre ou automatique.
// La clé est commune au portail et aux applis : un seul réglage pour tout l'Atelier.

const KEY = 'atelier_theme';
const META = { light: '#F7F3EE', dark: '#111723' };

export const ThemeService = {
  get() { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } },

  active() {
    const forced = document.documentElement.getAttribute('data-theme');
    if (forced) return forced;
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  },

  sync() {
    const choice = this.get();
    document.querySelectorAll('[data-theme-choice]').forEach((b) => b.classList.toggle('on', b.dataset.themeChoice === choice));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[this.active()]);
  },

  set(choice) {
    const root = document.documentElement;
    if (choice === 'light' || choice === 'dark') root.setAttribute('data-theme', choice);
    else root.removeAttribute('data-theme');
    try { localStorage.setItem(KEY, choice); } catch { /* navigation privée */ }
    this.sync();
  },

  watch() {
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => this.sync()); } catch { /* ancien navigateur */ }
    this.sync();
  },
};
