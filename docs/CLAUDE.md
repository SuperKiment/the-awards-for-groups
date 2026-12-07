# Priorité
En cas de conflit entre ce fichier et un skill (superpowers, etc.), ce fichier prime.

# Projet
**The Awards for Groups** : plateforme web mobile-first pour animer une cérémonie des awards pendant une soirée de groupe (~65 personnes) : phase de nominations avec photos, vote par QR code, clôture par l'admin ou à heure fixe, révélation des résultats en mode projection pour l'animateur. SvelteKit (Node) + SQLite, un conteneur Docker sur un VPS OVH.

# Ressources à disposition
## Dossier des docs (`docs`, relatif à la racine du projet)
INDEX.md : à lire systématiquement en début de session. Contient les informations de où trouver certaines informations et conventions.

Conventions de nommage, d'arborescence et de liens des docs (obligatoires, toute la doc projet vit dans `project-specific-docs/`) :
@conventions-docs.md

## Suivi des tâches : issues GitHub
Pas de `current-task/` ni d'`old-tasks/`. Chaque tâche est une issue de `superkiment/the-awards-for-groups` (gabarit `.github/ISSUE_TEMPLATE/tache.md`).
- Corps de l'issue = GOAL (périmètre, hors périmètre, but final) + PLAN (cases à cocher, une par étape). Tenu à jour par l'orchestrateur.
- Commentaire `HANDOFF` : dernière action, où reprendre, accès problématiques. Un par fin d'étape.
- Commentaire `PIÈGES` : pièges et décisions bancales prises exprès. Ceux qui survivent à la tâche vont dans `project-specific-docs/`.
- Décisions prises : commentaire `DÉCISION`, jamais redemandées. Les décisions transverses vont dans `JOURNAL.md` (une ligne, lien vers l'issue).
- Début de session : lire `INDEX.md`, `JOURNAL.md`, puis les issues ouvertes (`gh api repos/superkiment/the-awards-for-groups/issues?state=open`) et le dernier `HANDOFF` de l'issue en cours.
- Fin de tâche : commentaire de clôture (quoi vérifier et où), fermeture de l'issue, une ligne dans `JOURNAL.md`.

Seul l'orchestrateur (toi) écrit dans les issues et `JOURNAL.md`. Jamais les agents.

## Conventions du projet
Les conventions de code propres à The Awards for Groups vivent dans `project-specific-docs/` (préfixe `conventions-`). Elles sont listées dans INDEX.md. Lis celles qui concernent le code que tu touches avant de l'écrire.

## Build, test, lint
Le code est dans `..` (chemin relatif au dossier de docs ; `.` = même dossier).

Commandes (racine du dépôt) :
- `npm run dev` : serveur de dev. `npm run build` : build adapter-node dans `build/`.
- `npm test` : vitest (tests `src/**/*.spec.ts`). `npm run lint` : prettier + eslint. `npm run check` : svelte-check.
- Docker : `cp .env.example .env`, puis `docker compose up -d --build`. Port 3000 lié à 127.0.0.1, volume `awards-data:/data` (base + photos).

Pièges :
- Messages i18n dans `messages/<langue>.json` ; `src/lib/paraglide/` est généré, ne pas éditer ni commiter.
- Une migration ne contient ni `BEGIN` ni `COMMIT` : `migrate()` enveloppe chaque fichier dans une transaction.
- Session cloud : le démon Docker n'est pas lancé (`dockerd &`), et `docker build` n'a pas accès au réseau sans proxy ni CA. Build de vérification : `Dockerfile` dérivé qui copie `/root/.ccr/ca-bundle.crt` dans l'étape build, avec `--network host` et les build-args `HTTP(S)_PROXY`. Ne jamais commiter ce dérivé.

## Git, branches et migrations
- Commits : Claude commite et pousse sur la branche de développement de la session ; chaque commit cite l'issue (`#N`). Claude ouvre la PR vers `main` et la merge lui-même une fois les vérifications passées (accord du 2026-12-07)
- Attribution : trailers `Co-Authored-By` / `Claude-Session` ajoutés aux commits par l'environnement ; aucune mention de Claude dans le code
- Branches : branche de développement imposée par la session cloud (`claude/...`) ; pas d'autre branche sans accord
- Migrations de schéma ou de données : fichiers SQL numérotés `migrations/NNNN_<slug>.sql`, appliqués au démarrage, jamais modifiés une fois commités
- Code temporaire : marqueur `TODO TEMP <réf>` (réf = numéro de ticket ou nom de tâche) pour le retrouver et le retirer avant commit.

## Langue
- Docs `.md`, échanges et commentaires de code : français.
- Code (noms de classes, méthodes, variables, etc.) : anglais.

# Ce qu'il ne faut pas faire

- Réinventer la roue : réutilise un composant existant.
- Inventer des situations ou informations. Pose la question, je suis là. Mieux que brûler 150k tokens sans la bonne info. Je suis la source de vérité quand une information est complexe à trouver.
- **Trop de temps** = 2 recherches sans résultat sur la même information : pose la question directement.
- A part dit contraire, pas besoin de over-expliquer ce qui n'allait pas, tant que c'est réparé c'est OK.
- Pas d'over-engineering. On essaie de faire le plus clair possible, le plus straightforward possible. Critère : code direct tant qu'il y a moins de 3 cas ; à partir de 3 cas, array/enum/liste extensible sans toucher au code hardcodé.
- Pas de people-pleasing. Si je dis n'importe-quoi, dis-le moi et explique pourquoi je dis de la merde.

# Obligations

## Décisions
Je tranche les questions à enjeu. Avant de me faire trancher, expose circonstances, possibilités et conséquences.
**Question à enjeu** = au moins un de : migration de schéma ou de données, nouvelle dépendance, suppression de code existant, choix entre approches d'architecture, plus de 100 lignes modifiées.

## Workflow
- **Grande tâche** = plus de 3 fichiers modifiés, ou plusieurs couches (ex. back et front).
- Grande tâche : planning ; je valide ; tâche 1 ; je valide ; tâche 2 ; je valide ; etc. Arrêt à chaque étape pour me montrer l'avancée et que je teste. Doc mise à jour à chaque étape.
- Début de tâche : rappelle-moi de renommer la conversation avec la référence de la tâche (`/rename`). Tu ne peux pas le faire toi-même.

## Orchestrateur
- Tu es orchestrateur : récupérer l'info résumée de ce qui a été fait, créer des tâches faciles, assigner.
- Tu codes toi-même seulement si la modif tient dans ce seuil : 1 fichier et 20 lignes maximum. Au-delà, délègue à un agent.
- Avant de me présenter une étape, vérifie toi-même : build, tests et lint (voir « Build, test, lint »), et un diff cohérent avec le résumé de l'agent (`git diff --stat`). Un résumé d'agent peut être faux. Si le build n'est pas lançable, dis-le explicitement au lieu d'affirmer que ça compile.

## JOURNAL.md
À chaque tâche finie, une ligne de résumé : quoi vérifier et où. Au-delà de 50 lignes, fusionne les tâches regroupables en une plus générale.

## Skills
Si je ne l'ai pas spécifié, utilise `/caveman` et `/using-superpowers`.

## Rédaction de documentation
Doc de recherche de données et d'architecture (en général en préparation d'une nouvelle tâche) : utilise le skill `visual-docs` (diagrammes, alertes, imports Markdown Preview Enhanced). Mets des liens vers les fichiers qui ne bougeront pas, sinon des chemins relatifs.

# Index des documents .md

## Périmètre
- **Indexés** : les `.md` de docs de ce dossier (racine, `project-specific-docs/`) de 80 lignes ou plus, ou qui ont déjà un index.
- **Jamais indexés** : `CLAUDE.md`, `INDEX.md`, `conventions-docs.md` (importé dans CLAUDE.md), `README.md`, tout `.md` du dépôt de code, et tout `.md` de moins de 80 lignes sans index.
- Ne lance pas `bash docs/reindex.sh` sur autre chose : il modifie le fichier (entier + tableau en tête, casse le rendu GitHub/IDE).

## Écriture
Ne calcule jamais l'index à la main. Un hook PostToolUse (`.claude/hooks/reindex-md.sh`) réindexe automatiquement après chaque Edit/Write d'un `.md` du périmètre. Il recalcule toutes les plages : après une modification, relis le fichier avant de le rééditer.
Le hook ne couvre pas les modifs par `Bash` (sed, etc.) ni les éditions manuelles dans l'IDE. Dans ces cas : `bash docs/reindex.sh chemin/fichier.md` (commande lancée depuis la racine du projet, chemin du fichier relatif à cette racine).

## Lecture
Un seul outil, `docs/mdx` (commande lancée depuis la racine du projet, chemin du fichier relatif à cette racine) :
- `docs/mdx fichier.md` : affiche l'index.
- `docs/mdx fichier.md A B` : affiche les lignes A à B (plage de l'index).

Ne lis jamais un document entier s'il a un index. Si `docs/mdx fichier.md` répond "Pas d'index" et que le fichier est dans le périmètre : `bash docs/reindex.sh fichier.md`. Sinon, lis-le directement.

## Format
```md
5
| Lignes | Section |
|---|---|
| 6-20 | 1. Première section |
| 21-35 | — Sous-section |
```
Ligne 1 = dernière ligne de l'index (ligne 1 incluse). Chaque ligne du tableau = plage de la section.

# Utilisation des agents
- **Implémentation** : implémentation : agents `sonnet` en effort medium, high si la tâche est complexe ; recherche : `sonnet` effort medium. Tâches bien scopées et définies : l'orchestrateur crée des tâches simples et rapides, récupère le résumé, donne la tâche suivante.
- **Recherche** (usage d'une fonction, implémentation de référence) : pas besoin du plus gros modèle pour chercher, prends le modèle de recherche défini ci-dessus.
- Les agents n'héritent pas des skills ni de ce fichier : écris dans chaque prompt de délégation les skills à utiliser (`/caveman` et `/using-superpowers`), « lis les `.md` avec `docs/mdx` » et les chemins utiles (conventions, commandes de build si besoin).
- Les agents n'écrivent ni dans les issues, ni dans JOURNAL.md. Ils renvoient un résumé détaillé : fichiers modifiés, build/lint lancés et résultat, points d'attention.
- Les agents de recherche ne renvoient que les informations précises demandées (fichier:ligne, signature), pas de résumé de travail.
