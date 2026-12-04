# the-awards-for-groups

## Créer le premier admin

Le mot de passe est demandé deux fois, sans écho (10 caractères minimum). Sans terminal, passer `ADMIN_PASSWORD`.

- En local : `npm run create-admin -- <email>`
- Avec Docker : `docker compose exec app node scripts/create-admin.js <email>`

Les admins suivants sont invités depuis la page `/admin` (lien à usage unique, valable 48 h).
