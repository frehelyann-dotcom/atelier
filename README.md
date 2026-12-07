# Atelier · portail des applis Yann Fréhel

Un seul point d'entrée pour EPURE, TOPO, Ennéagramme Pro et les applis à venir. Les clients s'y connectent avec un code utilisateur et un code secret remis par Yann Fréhel ; chaque appli ne s'ouvre qu'aux comptes autorisés ; les rapports partent par mail et ne sont conservés nulle part.

## Ce que fait le portail

- Connexion par e-mail et mot de passe, sur invitation uniquement.
- Accueil : chaque personne ne voit que les applis qui lui sont ouvertes.
- Onglet Gestion (administrateur) : ajouter, modifier, archiver une appli.
- Onglet Accès (administrateur) : ouvrir ou fermer une appli à un compte d'un simple toucher.
- Une appli ouverte depuis le portail récupère la session : pas de seconde connexion.
- Mode démonstration tant que Supabase n'est pas branché.

## Mise en route (environ 30 minutes, une seule fois)

### 1. Supabase

1. Sur supabase.com, crée un projet (région Europe, Paris ou Francfort). Note le mot de passe de base dans ton gestionnaire.
2. Authentication > Sign In / Providers : désactive « Allow new users to sign up ». Seuls les comptes invités pourront se connecter.
3. Authentication > URL Configuration : mets l'adresse du portail en « Site URL » (ex. `https://TON-COMPTE.github.io/atelier/`) et ajoute-la dans « Redirect URLs ».
4. SQL Editor > New query : colle tout `supabase/migrations/001_hub.sql`, puis Run.
5. Authentication > Users > Add user : crée ton propre compte avec ton adresse et un mot de passe.
6. SQL Editor : colle `supabase/migrations/002_applis_initiales.sql`, remplace `ADRESSE@EXEMPLE.FR` par ton adresse, Run. La dernière ligne doit afficher `is_admin = true`.
7. Project Settings > API : copie « Project URL » et la clé « anon public ».

### 2. GitHub

1. Crée un dépôt nommé `atelier`.
2. Ouvre `src/config.js` et colle les deux valeurs Supabase dans `SUPABASE_URL` et `SUPABASE_ANON_KEY`.
3. Dépose tout le contenu du dossier dans le dépôt (bouton « Add file > Upload files », en glissant le contenu du dossier, pas le dossier lui-même). Vérifie que le dossier `.github` est bien arrivé : il est masqué sous Windows, active « Éléments masqués » dans l'Explorateur.
4. Settings > Pages > Source : choisis **GitHub Actions**.
5. Onglet Actions : le premier passage lance les tests puis publie. Coche verte = en ligne à l'adresse `https://TON-COMPTE.github.io/atelier/`.

### 3. Premier essai

Connecte-toi, passe EPURE en « En service » dans Gestion, ouvre-la depuis l'accueil. Tu dois arriver sur la page réservée EPURE sans te reconnecter.

## Accès des clients par codes

- Onglet **Accès** > **Nouvel accès client** : nom du client, son e-mail, les applis à lui ouvrir. L'Atelier génère un **code utilisateur** (6 caractères, ex. K7QM4P) et un **code secret** (ex. HX4M-9QTR-WK2P), affichés une seule fois. Bonne pratique : le code utilisateur par mail, le code secret par SMS.
- Le client se connecte avec ces deux codes, en majuscules ou minuscules, avec ou sans tirets. Code secret perdu : **Nouveau code secret** sur sa fiche ; l'ancien cesse aussitôt de fonctionner.
- L'e-mail du client n'est visible que de l'administrateur. Il sert uniquement à envoyer ses rapports : c'est le code utilisateur qui fait le lien.
- **Supprimer** efface le compte, l'adresse et les droits du client.
- L'administrateur se connecte avec son e-mail et son mot de passe, dans les mêmes champs.

Techniquement, chaque compte client porte une adresse `<code>@acces.yannfrehel.com` qui ne reçoit jamais de mail ; la vraie adresse est dans la table `hub_contacts`, fermée à tous sauf à l'administrateur et aux fonctions serveur.

## Rapports envoyés par mail (EPURE)

Le diagnostic est calculé dans le navigateur, puis la fonction serveur `epure-rapport` :
1. vérifie que le compte connecté a accès à EPURE ;
2. contrôle le rapport reçu ;
3. demande à Mistral un paragraphe d'analyse, à partir des scores seuls (facultatif) ;
4. envoie le rapport à l'adresse liée au code du client, et une copie à Yann Fréhel.

Rien n'est enregistré en base. Si Mistral ne répond pas, le rapport part sans le paragraphe.

### Réglages à faire une fois (Supabase > Edge Functions > Secrets)

| Réglage | Valeur |
| --- | --- |
| `RESEND_API_KEY` | clé d'API Resend (resend.com > API Keys) |
| `MAIL_EXPEDITEUR` | `Yann Fréhel <atelier@yannfrehel.com>` (domaine validé chez Resend) |
| `RAPPORT_COPIE` | ton adresse, qui reçoit la copie de chaque rapport |
| `MISTRAL_API_KEY` | facultatif : clé de console.mistral.ai (offre Experiment gratuite) |

Pour Resend : **Domains** > **Add domain** > `yannfrehel.com`, puis ajouter chez Wix (Domaines > Gérer les enregistrements DNS) les enregistrements indiqués, et attendre la validation.

### Fonctions serveur

`supabase/functions/hub-admin` (gestion des accès, réservée à l'administrateur) et `supabase/functions/epure-rapport`. Elles sont déployées sur le projet Supabase « atelier ». Tests : `deno test supabase/functions/tests/`.

## Inviter une personne (administrateur uniquement)

Pour un client, utiliser **Nouvel accès client** ci-dessus. L'invitation par Supabase (Authentication > Users > Invite user) ne sert plus que pour un second administrateur.

## Ajouter une appli

Voir `docs/AJOUTER-UNE-APPLI.md`. En résumé : un dossier dans `apps/`, trois lignes de raccordement en tête de script, une fiche dans l'onglet Gestion.

## Organisation du code

```
index.html                 coquille du portail
css/tokens.css             seul endroit où vivent les couleurs (partagé par toutes les applis)
css/components.css         composants du modèle de design YF
css/hub.css                composants propres au portail
src/config.js              nom, version, clés Supabase
src/domain/                règles pures : validation d'une appli, catalogue, tableau des droits
src/data/                  accès aux données : Supabase en production, mémoire en démonstration
src/ui/                    contrôleur, thème, vues (fonctions pures données vers HTML)
src/main.js                assemblage : choisit les services et démarre
shared/hub-sdk.js          kit de raccordement chargé par chaque appli
apps/<code>/               une appli par dossier ; apps/_modele/ sert de point de départ
supabase/migrations/       scripts SQL à exécuter dans l'ordre
supabase/modele-tables-appli.sql   modèle de tables pour une nouvelle appli
tests/                     tests automatiques (npm test)
.github/workflows/         tests puis publication à chaque envoi
```

Principes appliqués : chaque module a une seule responsabilité ; ajouter une appli ne demande aucune modification du portail ; le contrôleur reçoit ses services de l'extérieur, ce qui permet de basculer de la démonstration à Supabase sans toucher aux vues ; toute la sécurité est portée par la base (RLS), l'interface ne fait qu'en refléter le résultat.

## Ce qu'il faut savoir

- **Les fichiers publiés sur GitHub Pages sont lisibles par tous**, même avec un dépôt privé. Ce qui doit rester confidentiel (questions propriétaires, barèmes, données clients) va dans Supabase derrière la RLS, jamais dans le code de la page.
- **Offre gratuite Supabase** : un projet sans aucune activité pendant une semaine est mis en pause. Il se relance d'un clic depuis le tableau de bord. Passer en offre payante supprime ce risque le jour où des clients s'en servent.
- **Version** : incrémente `APP_VERSION` dans `src/config.js` et le suffixe `?v=` dans `index.html` et `manifest.webmanifest` à chaque livraison, pour forcer les navigateurs à recharger.
- **Icône iPhone** : iOS ne met jamais à jour une icône déjà installée. Après un changement d'icône, il faut supprimer et réinstaller le raccourci.

## Publication : ce qu'il faut savoir

- Chaque envoi sur GitHub lance les tests, puis la publication. Si un test échoue, rien n'est publié.
- La publication numérote tous les fichiers (`?v=` suivi de sept caractères) : les navigateurs rechargent d'eux-mêmes la nouvelle version, sans vider le cache.
- GitHub met parfois quelques secondes à enregistrer le site préparé. La publication attend, puis retente une fois toute seule si besoin.
- Si une publication échoue malgré tout : onglet Actions, « Tests et publication » à gauche, bouton **Run workflow**. Ne jamais utiliser « Re-run failed jobs », qui crée un doublon et fait échouer la publication.

## Vérifier en local

`npm test` lance les tests. `npm run serve` ouvre le portail sur `http://localhost:8080` (le double clic sur `index.html` ne suffit pas : le navigateur bloque les modules hors serveur).

Conçu pour Yann Fréhel.
