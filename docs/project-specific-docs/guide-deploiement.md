# Guide de déploiement (VPS OVH)

Le VPS `57.129.112.12` fait déjà tourner `marches-publics-api` (API, Postgres, Caddy dans Docker). Caddy occupe les ports 80/443 et route par domaine. L'app awards rejoint le réseau Docker de Caddy (`marches-publics-api_default`) sous le nom `awards`, sans port exposé.

```mermaid
flowchart LR
  I[Internet] -->|80/443| C[Caddy<br/>marches-publics-api]
  C -->|marchesapi.fr| A[API :8080]
  C -->|awards-for-companies.fr| W[awards :3000]
  W --- V[(volume awards-data<br/>base + photos)]
```

## Prérequis
- DNS : enregistrements A `awards-for-companies.fr` et `www` vers `57.129.112.12`, aucun AAAA.
- Code : archive `awards.tar.gz` de `main` (dépôt privé, pas de clé de déploiement).

## Première installation
Sur ton PC :
```bash
scp awards.tar.gz ubuntu@57.129.112.12:~
```
Sur le VPS :
```bash
mkdir -p ~/awards && tar -xzf ~/awards.tar.gz -C ~/awards && cd ~/awards
cp .env.example .env
docker compose up -d --build
docker compose exec app node scripts/create-admin.js <email>
```
Ajout du domaine dans Caddy (à commiter aussi dans le dépôt `marches-publics-api`) :
```bash
cat >> ~/marches-publics-api/deploy/Caddyfile <<'CADDY'

awards-for-companies.fr {
	reverse_proxy awards:3000
}

www.awards-for-companies.fr {
	redir https://awards-for-companies.fr{uri} permanent
}
CADDY
docker exec marches-publics-api-caddy-1 caddy reload --config /etc/caddy/Caddyfile
```

## Mise à jour
```bash
cd ~/awards && tar -xzf ~/awards.tar.gz && docker compose up -d --build
```
Les données (volume `awards-data`) ne sont pas touchées.

## Sauvegarde
```bash
cd ~/awards && docker compose stop && docker compose cp app:/data ./backup-$(date +%F) && docker compose start
```

> [!WARNING]
> `docker compose down -v` supprime le volume, donc la base et les photos. Ne jamais l'utiliser en production.

## Pièges
- Si le projet `marches-publics-api` est arrêté (`docker compose down`), son réseau disparaît : relancer ensuite `docker compose up -d` dans `~/awards`.
- `ORIGIN` dans `.env` doit être l'URL publique exacte, sinon les formulaires sont refusés (protection CSRF). D'où la redirection `www` vers le domaine nu : servi tel quel, `www` renvoie 403 sur tout formulaire.
