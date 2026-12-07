# Règles du projet Atelier (à respecter pour toute évolution)

## Architecture
- Site statique publié par GitHub Pages, données dans Supabase. Aucun serveur à maintenir, aucune étape de construction : modules ES chargés tels quels.
- `src/domain/` reste pur : ni `document`, ni `window`, ni Supabase. Toute règle métier nouvelle y va, avec son test dans `tests/`.
- Les services de données respectent les interfaces décrites en tête de `src/data/supabase-repositories.js`. Toute méthode ajoutée l'est aussi dans `memory-repositories.js`.
- Seul `src/main.js` connaît les implémentations concrètes. Seul `hub-controller.js` relie données et vues.
- Les vues sont des fonctions pures qui renvoient du HTML ; tout texte injecté passe par `esc()`.
- Événements par délégation et attributs `data-*`, jamais de texte dans un `onclick`.

## Sécurité
- La sécurité est dans la base. Toute table nouvelle a la RLS activée et une politique qui appelle `public.hub_has_app_access('<code>')`.
- Tables du portail préfixées `hub_`, tables d'appli préfixées par le code de l'appli.
- Aucune donnée confidentielle dans les fichiers publiés : ils sont lisibles par tous.
- Jamais la clé `service_role` dans le dépôt.
- TOPO : anonymat total, dossiers identifiés par un numéro, contenu chiffré côté navigateur.

## Accès et rapports
- Les clients se connectent par code utilisateur et code secret (`src/domain/credentials.js`, identique à `supabase/functions/_shared/codes.ts`). Ne jamais afficher ni journaliser un code secret après sa création.
- L'e-mail d'un client vit uniquement dans `hub_contacts`, lisible par l'administrateur et les fonctions serveur. Jamais dans le navigateur d'un client, jamais dans un rapport envoyé à une IA.
- Un rapport n'est jamais stocké : calculé dans le navigateur, contrôlé et envoyé par une fonction serveur, puis oublié. Aucun contenu dans les journaux.
- Toute création de compte passe par `hub-admin`, qui vérifie que l'appelant est administrateur.

## Design
- Modèle de design YF : couleurs uniquement dans `css/tokens.css` (sauf écran de connexion), Poppins pour l'interface, Source Serif 4 pour le contenu.
- Pas de capitales par CSS, pas de texte sous 11 px, pas d'ombre hors fenêtres flottantes.
- Pas de tiret cadratin ni demi-cadratin dans les textes.

## Rédaction
- Textes au nom de Yann Fréhel. Tout autre nom doit être validé par Yann avant d'apparaître.
- Pas de jargon technique visible par l'utilisateur final.

## Livraison
- `npm test` doit passer : le workflow GitHub bloque la publication sinon.
- Incrémenter `APP_VERSION` et les suffixes `?v=` à chaque version.
