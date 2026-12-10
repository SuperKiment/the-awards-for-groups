# JOURNAL

<!-- Écrit par l'orchestrateur seulement. Une ligne par tâche close ou décision transverse : quoi vérifier et où, lien vers l'issue. Les décisions listées ici ne sont pas redemandées. Au-delà de 50 lignes, fusionne les lignes regroupables. -->

- 2026-12-04 : kit de méthode installé (docs/, .claude/, skills Superpowers en copie locale). Suivi par issues GitHub au lieu de current-task/old-tasks.
- 2026-12-04 : décisions produit consignées dans [spec-produit.md](project-specific-docs/spec-produit.md). Stack SvelteKit + SQLite + Docker.
- 2026-12-04 : nominations ouvertes le 08/12 (09 au plus tard). Finalistes = top N proposés, ajustés par l'admin. Propositions invisibles des invités. Voir #4.
- 2026-12-04 : socle clos (#1). SvelteKit + Paraglide sans préfixe d'URL, SQLite + migrations, Docker. Vérifier : `npm test`, `docker compose up`.
- 2026-12-04 : admin clos (#2). Schéma complet (0002), scrypt, sessions cookie, CLI `node scripts/create-admin.js`, invitations 48 h. Vérifier : `/login`, `/admin`.
- 2026-12-07 : events clos (#3). CRUD events/catégories (modifiables en brouillon seulement), phases ±1, échéance en heure de Paris stockée UTC, QR SVG/PNG, page publique `/e/<slug>`. Vérifier : `/admin/events/<id>`.
- 2026-12-07 : nominations closes (#4). Jeton invité par event, photos redimensionnées côté navigateur (1280 px), modération (top N, fusion, masquage, photo), passage au vote si ≥ 2 finalistes. Vérifier : `/e/<slug>`, `/admin/events/<id>/nominees`.
- 2026-12-07 : vote clos (#5). Bulletin complet obligatoire, modifiable jusqu'à la clôture, finalistes triés par nom. Charge : 65 votes simultanés, p95 181 ms. Vérifier : `/e/<slug>` en phase vote, `scripts/load-test-votes.js`.
- 2026-12-07 : résultats et projection clos (#6). Résultats admin `no-store`, projection 16:9 (finalistes triés par nom, révélation, ex æquo), jamais de score projeté. Vérifier : `/admin/events/<id>/present` en phase clos.
- 2026-12-07 : traductions closes (#7), 150 clés × 5 langues. Relecture native conseillée.
- 2026-12-07 : thème noir et or (#10) remplacé par le style affiche (#12) : `src/app.css`, police Anton (`static/fonts/`), mascotte `src/lib/components/Mascot.svelte`. Vérifier : `/e/<slug>`, projection.
- 2026-12-07 : Claude merge lui-même ses PR vers `main` après vérifications.
- 2026-12-07 : abstention (#14), stats de révélation (#15), accueil + tuto (#16). Migration 0003 (`voters.ballot_submitted_at`, `vote_dwell`). « votants » = bulletins envoyés. Vérifier : `/e/<slug>` en phase vote, projection, résultats admin.
- 2026-12-10 : description courte des catégories (#20), migration 0004. Vérifier : formulaire catégorie admin, `/e/<slug>` sous chaque titre.
