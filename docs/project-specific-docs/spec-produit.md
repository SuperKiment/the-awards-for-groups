# Spécification produit

Source : échanges avec le chef de projet du 2026-12-04. Les points « à trancher » ne sont pas encore décidés.

## Contexte
- Soirée d'entreprise le 2026-12-11 au soir, ~65 personnes, presque toutes avec un téléphone.
- Livraison attendue le 2026-12-07. Ouverture des nominations le 2026-12-08 (au plus tard le 09).
- Hébergement : VPS OVH (8 Go RAM, 256 Go disque), Docker. Domaine et reverse proxy : à confirmer.

## Rôles
| Rôle | Accès |
|---|---|
| Admin | Crée les sessions, catégories, gère les phases, modère les nominations, voit et projette les résultats, purge. L'animateur est un admin. |
| Invité | Anonyme. Arrive par QR code ou lien. Propose des nominés, vote. |

- Premier admin créé en ligne de commande au déploiement. Les autres sont invités par lien.
- Un admin peut gérer plusieurs sessions (événements).

## Phases d'une session
```mermaid
stateDiagram-v2
  [*] --> brouillon
  brouillon --> nominations : admin ouvre
  nominations --> vote : admin valide les finalistes
  vote --> clos : admin clôt ou heure limite
  clos --> revelation : admin lance la projection
  revelation --> [*]
```

## Nominations (pré-awards)
- L'admin définit les catégories (6 prévues) avant d'ouvrir les nominations.
- Un invité propose un nominé par catégorie : nom, photo optionnelle (prise ou choisie sur le téléphone).
- Photos redimensionnées côté serveur, stockées sur disque.
- Les propositions ne sont pas visibles des autres invités.
- Finalistes : les N noms les plus proposés par catégorie (N entre 4 et 6), présélectionnés automatiquement ; l'admin ajuste (retire, ajoute, masque) avant d'ouvrir le vote.

## Vote
- Identification par jeton d'appareil (cookie). Risque accepté : un invité peut revoter en navigation privée ou depuis un autre appareil.
- 1 choix par catégorie, vote obligatoire dans toutes les catégories, vote pour soi-même autorisé.
- Vote modifiable jusqu'à la clôture.
- Clôture : à l'heure limite définie par l'admin, ou manuellement par l'admin, au premier des deux.
- Aucun score visible avant la révélation, ni pour les invités, ni en direct.
- Chaque page invité affiche le QR code de la session pour inviter les autres.

## Résultats et révélation
- Vue admin : classement complet par catégorie, nombre de votants.
- Mode projection (plein écran, vidéoprojecteur) : une catégorie à la fois, nominés puis gagnant, déclenché par l'animateur.
- Égalité : tous les ex æquo sont montrés comme gagnants.

## Langues
- Interface en français, anglais, espagnol, italien, allemand. Langue du navigateur par défaut, sélecteur manuel.
- Contenu saisi (noms de catégories) : français, traduction optionnelle par langue, repli sur le français.

## Données
- Purge d'une session (votes, nominations, photos) par l'admin.

## Stack
- SvelteKit (Node), SQLite, un conteneur Docker. Temps réel admin par SSE si besoin.
