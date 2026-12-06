# Ajouter une appli au portail

Trois étapes, sans toucher au code du portail.

## 1. Déposer l'appli

Copie `apps/_modele/` sous le code de l'appli, en minuscules et tirets : `apps/disc-management/`.

Pour une appli qui existe déjà en fichier HTML unique (EPURE par exemple) : renomme ce fichier `index.html`, dépose-le dans `apps/epure/` à la place de la page réservée, puis ajoute ce bloc tout en haut de son script principal :

```html
<script type="module">
  import { joinAtelier } from '../../shared/hub-sdk.js';
  const atelier = await joinAtelier('epure');   // même code que dans le portail
  // atelier.supabase est le client connecté, atelier.role vaut 'manager' ou 'user'
</script>
```

Sans session, l'appli renvoie vers la connexion du portail puis revient d'elle-même. Sans droit, elle renvoie vers l'accueil avec un message d'accès refusé.

Pour profiter de la charte commune et du thème partagé, remplace le bloc `<style>` des couleurs par :

```html
<link rel="stylesheet" href="../../css/tokens.css">
<link rel="stylesheet" href="../../css/components.css">
```

## 2. Créer ses tables (si l'appli enregistre des données)

Copie `supabase/modele-tables-appli.sql`, remplace `monappli` par le préfixe de l'appli, exécute-le dans le SQL Editor de Supabase. Chaque ligne appartient à son auteur et n'est lisible que tant que l'accès à l'appli reste ouvert dans le portail. Retirer l'accès coupe aussi les données.

Règle de nommage : toutes les tables d'une appli portent son préfixe (`topo_`, `epure_`, `enneagramme_`). Une appli ne lit jamais les tables d'une autre.

## 3. La déclarer dans le portail

Onglet Gestion > Ajouter une appli. Le code doit être identique au nom du dossier. Laisse « Brouillon » pendant la mise au point : elle n'est visible que par toi. Passe en « En test » ou « En service », puis ouvre-la aux comptes concernés dans l'onglet Accès.

## Appli hébergée ailleurs

Choisis le type « Lien vers une adresse externe » et colle l'adresse en https. Le portail sert alors de raccourci : l'appli gère sa propre connexion, car un autre domaine ne partage pas la session.

## Cas particulier TOPO

Le cahier des charges de TOPO exige qu'aucune donnée lisible ne circule. Dans ses tables, le champ `payload` doit donc recevoir un contenu chiffré dans le navigateur avant envoi, avec une clé qui ne quitte jamais le poste du consultant. La RLS empêche les autres comptes de lire ; le chiffrement empêche même l'hébergeur de lire.
