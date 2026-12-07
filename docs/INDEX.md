# INDEX.md — Sommaire des fichiers de documentation de The Awards for Groups

Règles de nommage et de rangement : [conventions-docs.md](conventions-docs.md) (importé dans CLAUDE.md).

Les docs de 80 lignes ou plus portent leur propre index en tête (ligne 1 = dernière ligne de l'index). Pour lire :
- `docs/mdx fichier.md` : affiche l'index du fichier (sections et plages de lignes).
- `docs/mdx fichier.md A B` : affiche les lignes A à B.

Ces commandes se lancent depuis la racine du projet.

Les plages ne sont volontairement pas recopiées ici : elles se périmaient. L'index de chaque fichier est régénéré automatiquement (hook `.claude/hooks/reindex-md.sh`, ou `bash docs/reindex.sh` à la main).

<!-- Une ligne par doc : lien + une phrase. Les fiches `vue-ensemble.md` de projet ne sont pas listées ici, mais par la carte du dépôt. Mettre à jour à chaque nouvelle doc, renommage ou déplacement. -->

## Racine (règles et outils)
- [conventions-docs.md](conventions-docs.md) — convention de nommage, d'arborescence et de liens des docs.
- [JOURNAL.md](JOURNAL.md) — décisions transverses et tâches closes (une ligne, lien vers l'issue).
- [templates/](templates/) — prompt de début de tâche (`task-prompt.md`) et fiche projet (`vue-ensemble-projet.md`). Gabarit d'issue : `.github/ISSUE_TEMPLATE/tache.md`.
- `mdx` — lecture d'un `.md` indexé (commande : `docs/mdx`).
- `reindex.sh` — (re)génération de l'index d'un `.md` (commande : `bash docs/reindex.sh`).

## Suivi des tâches
Issues GitHub de `superkiment/the-awards-for-groups`. Voir CLAUDE.md, section « Suivi des tâches ».

## Docs communes (`project-specific-docs/`)
- [spec-produit.md](project-specific-docs/spec-produit.md) — besoin, règles de vote, phases d'une session, décisions produit.
- [guide-deploiement.md](project-specific-docs/guide-deploiement.md) — installation, mise à jour et sauvegarde sur le VPS.
