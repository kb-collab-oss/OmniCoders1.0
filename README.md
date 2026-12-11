CARNET SCOLAIRE - GUIDE DU PROJET ET DES TESTS

OmniCoders1.0
Projet DevOps : Application web responsive pour la numérisation du carnet de correspondance scolaire permettant la communication et le suivi entre l'etablissement, les parents et les eleves (gestion des droits d'acces, justifications d'absences, signatures de documents et messagerie).

## Sommaire

- [1. Présentation et fonctionnalités](#1-présentation-et-fonctionnalités)
- [2. Architecture et technologies](#2-architecture-et-technologies)
- [3. Structure du projet](#3-structure-du-projet)
- [4. Prérequis](#4-prérequis)
- [5. Installation et démarrage avec Docker](#5-installation-et-démarrage-avec-docker)
- [6. Variables d’environnement](#6-variables-denvironnement)
- [7. Rôles et droits d’accès](#7-rôles-et-droits-daccès)
- [8. API REST — endpoints et requêtes](#8-api-rest--endpoints-et-requêtes)
- [9. Base de données — commandes SQL](#9-base-de-données--commandes-sql)
- [10. Installation locale et exécution des tests](#10-installation-locale-et-exécution-des-tests)
- [11. Détail des tests automatisés](#11-détail-des-tests-automatisés)
- [12. Pipeline CI/CD](#12-pipeline-cicd)
- [13. Workflow Git et branches](#13-workflow-git-et-branches)
- [14. Logs et sauvegarde](#14-logs-et-sauvegarde)
- [15. Dépannage](#15-dépannage)
- [16. Perspectives](#16-perspectives)

---

## 1. Présentation et fonctionnalités

ÉduConnect est un carnet de correspondance numérique qui centralise les informations scolaires et facilite la communication entre les différents acteurs de l’établissement.

### Fonctionnalités prévues / décrites dans le projet

- **Élève :** consultation du profil, des notes, des moyennes, de l’emploi du temps, des devoirs et des absences.
- **Parent :** suivi des enfants rattachés, justification des absences, consultation des informations scolaires et signature des autorisations.
- **Enseignant :** saisie des notes et appréciations, gestion des absences et retards, publication des devoirs.
- **Administration :** gestion des classes, des élèves et des affectations, emplois du temps, bulletins et sanctions.
- **Super-administrateur :** paramétrage de l’établissement, validation des comptes et consultation des journaux d’audit.

> Vérifier dans l’application et dans les routes du backend que chaque fonctionnalité est effectivement disponible avant de la présenter comme terminée.

## 2. Architecture et technologies

L’architecture est organisée en trois parties :

| Partie | Technologie | Port indiqué dans le README source |
|---|---|---:|
| Frontend | React, servi par Nginx | `8080` |
| Backend | Node.js, Express (API REST) | `4000` |
| Base de données | PostgreSQL 16 | `5432` |

Nginx sert l’application frontend et joue le rôle de reverse proxy pour les requêtes `/api` vers le backend. Docker Compose orchestre les services.

### Sécurité mentionnée dans le projet

- Authentification par jeton JWT.
- Gestion des rôles et des autorisations (RBAC).
- Contrôle d’accès aux données afin de limiter les accès non autorisés (anti-IDOR).
- Hachage des mots de passe (bcrypt, selon l’implémentation).
- Journalisation des opérations sensibles et des tentatives d’accès refusées.

## 3. Structure du projet

Arborescence indicative à synchroniser avec les fichiers réellement présents dans le dépôt :

```text
OmniCoders1.0/
├── .github/
│   └── workflows/
│       └── tests.yml
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── routes/
│   │   └── app.js
│   ├── package.json
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── services/
│   │   └── main.jsx
│   ├── nginx.conf
│   ├── package.json
│   └── Dockerfile
├── database/
│   ├── init.sql
│   └── seed.sql
├── tests/
│   ├── basic.test.js
│   ├── api.test.js
│   ├── package.json
│   └── package-lock.json
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

## 4. Prérequis

Pour lancer le projet avec Docker :

- Git ;
- Docker ;
- Docker Compose (commande `docker compose`).

Pour lancer les tests directement sur la machine :

- Node.js 18 ou supérieur ;
- npm ;
- PostgreSQL accessible localement.

## 5. Installation et démarrage avec Docker

### 5.1 Cloner le dépôt

```bash
git clone -b main https://github.com/imene-A27/OmniCoders1.0.git
cd OmniCoders1.0
```

### 5.2 Créer le fichier `.env`

Sur macOS / Linux :

```bash
cp .env.example .env
```

Sur Windows PowerShell :

```powershell
Copy-Item .env.example .env
```

Ouvrir ensuite `.env` et adapter les valeurs à l’environnement local.

### 5.3 Construire et démarrer les services

```bash
docker compose up --build -d
```

### 5.4 Accéder aux services

| Service | Adresse |
|---|---|
| Application frontend | http://localhost:8080 |
| API backend | http://localhost:4000 |
| Vérification de santé | http://localhost:4000/api/health |

### 5.5 Commandes Docker utiles

```bash
# Afficher l'état des conteneurs
docker compose ps

# Afficher les logs de tous les services
docker compose logs

# Arrêter les conteneurs en conservant les volumes
docker compose down

# Reconstruire et redémarrer
docker compose up --build -d
```

**Attention :** la commande suivante supprime aussi les volumes, donc les données persistantes de la base de données :

```bash
docker compose down -v
```

À utiliser uniquement si une réinitialisation complète est souhaitée.

## 6. Variables d’environnement

Les variables sont définies dans `.env` (à partir de `.env.example`). Ne jamais publier de vrais mots de passe, clés JWT ou tokens dans le dépôt.

| Variable | Description | Valeur indicative du README source |
|---|---|---|
| `DB_USER` | Utilisateur PostgreSQL | `postgres` |
| `DB_PASSWORD` | Mot de passe PostgreSQL | À définir localement |
| `DB_NAME` | Nom de la base | `carnet_scolaire` |
| `DB_HOST_PORT` | Port PostgreSQL exposé sur l’hôte | `5432` |
| `JWT_SECRET` | Clé de signature des JWT | À générer et garder secrète |
| `PORT` | Port d’écoute du backend | `4000` |

Ne pas conserver une clé de développement telle que `secret_jwt_dev_a_changer` en production. Utiliser une valeur longue, aléatoire et privée.

## 7. Rôles et droits d’accès

| Rôle | Principaux droits décrits |
|---|---|
| Super-admin | Paramétrage de l’établissement, validation des comptes, consultation des journaux d’audit |
| Administration | Gestion des classes, élèves et affectations, emplois du temps, bulletins, sanctions |
| Enseignant | Saisie des notes et appréciations, appel, absences/retards et devoirs |
| Parent | Suivi des enfants rattachés, justification des absences, messagerie et autorisations |
| Élève | Consultation de ses propres notes, moyennes, emploi du temps, devoirs et absences |

Le backend doit vérifier les droits à chaque requête. Le frontend seul ne constitue pas une protection d’accès.

## 8. API REST — endpoints et requêtes

Les routes ci-dessous reprennent les endpoints documentés dans le README fourni. Les chemins exacts, paramètres et formats JSON doivent être confirmés dans les fichiers `backend/src/routes/` avant utilisation.

### 8.1 Vérifier l’état de l’API

```bash
curl -i http://localhost:4000/api/health
```

Cette route sert à vérifier que le serveur répond et, selon l’implémentation décrite, que PostgreSQL est accessible. Réponse attendue indiquée dans le README source : `200 OK` si tout fonctionne, `503 Service Unavailable` en cas d’indisponibilité de la base.

### 8.2 Authentification

```http
POST /api/auth/login
```

Exemple de requête (adapter les noms de champs à la route réelle) :

```bash
curl -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"utilisateur@example.com","password":"mot_de_passe"}'
```

L’API authentifie l’utilisateur et renvoie normalement un jeton JWT si les identifiants sont valides. Ne pas mettre de vrais identifiants dans le README.

### 8.3 Routes Élève

Routes mentionnées :

```http
GET /api/eleve/profil
GET /api/eleve/notes
GET /api/eleve/emploi-du-temps
GET /api/eleve/devoirs
GET /api/eleve/absences
```

Exemple avec un jeton obtenu après connexion :

```bash
curl -H "Authorization: Bearer <JWT_TOKEN>" \
  http://localhost:4000/api/eleve/profil
```

Les données consultées doivent correspondre à l’élève authentifié. L’identifiant de l’élève doit être déterminé côté serveur à partir de l’identité authentifiée, et non accepté aveuglément depuis le client.

### 8.4 Routes Parent

Routes mentionnées :

```http
GET  /api/parent/enfants
POST /api/parent/absences/:id/justifier
POST /api/parent/autorisations/:id/signer
```

Exemple de consultation des enfants :

```bash
curl -H "Authorization: Bearer <JWT_TOKEN>" \
  http://localhost:4000/api/parent/enfants
```

Pour les deux routes `POST`, remplacer `:id` par l’identifiant concerné et envoyer le corps JSON attendu par l’implémentation réelle.

### 8.5 Routes Enseignant

Routes mentionnées :

```http
POST /api/enseignant/notes
POST /api/enseignant/absences
POST /api/enseignant/devoirs
```

Exemple de structure de requête (les champs sont à adapter au validateur et au contrôleur du projet) :

```bash
curl -X POST http://localhost:4000/api/enseignant/notes \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"eleve_id":1,"matiere_id":1,"note":15,"coefficient":1}'
```

### 8.6 Routes Administration

Route mentionnée :

```http
GET /api/admin/audit-logs
```

Exemple :

```bash
curl -H "Authorization: Bearer <JWT_TOKEN>" \
  http://localhost:4000/api/admin/audit-logs
```

Cette route doit être réservée aux rôles autorisés par le backend.

### 8.7 Codes HTTP à contrôler

| Code | Signification |
|---:|---|
| `200` | Requête réussie |
| `201` | Ressource créée |
| `400` | Requête invalide |
| `401` | Authentification absente ou invalide |
| `403` | Utilisateur authentifié mais non autorisé |
| `404` | Ressource ou route introuvable |
| `500` | Erreur interne du serveur |
| `503` | Service ou dépendance indisponible |

## 9. Base de données — commandes SQL

Les commandes suivantes reprennent la procédure de création de la base locale décrite dans le README initial.

### 9.1 Créer la base

```bash
psql -U postgres -c "CREATE DATABASE carnet_scolaire;"
```

### 9.2 Charger le schéma

Depuis la racine du dépôt :

```bash
psql -v ON_ERROR_STOP=1 -U postgres \
  -d carnet_scolaire -f database/init.sql
```

### 9.3 Charger les données de test

```bash
psql -v ON_ERROR_STOP=1 -U postgres \
  -d carnet_scolaire -f database/seed.sql
```

### 9.4 Réinitialiser la base locale

**Attention : cette opération supprime la base locale existante et ses données.**

```bash
psql -U postgres -c "DROP DATABASE IF EXISTS carnet_scolaire;"
psql -U postgres -c "CREATE DATABASE carnet_scolaire;"
psql -v ON_ERROR_STOP=1 -U postgres \
  -d carnet_scolaire -f database/init.sql
psql -v ON_ERROR_STOP=1 -U postgres \
  -d carnet_scolaire -f database/seed.sql
```

## 10. Installation locale et exécution des tests

Cette procédure exécute les tests depuis la machine hôte, sans passer par Docker.

### 10.1 Préparer PostgreSQL

Vérifier que PostgreSQL fonctionne et que le port configuré est accessible (le README source indique `localhost:5432`).

Créer et initialiser la base en suivant la [section Base de données](#9-base-de-données--commandes-sql).

### 10.2 Installer les dépendances de test

```bash
cd tests
npm ci
```

### 10.3 Exécuter toute la suite

Sur macOS / Linux :

```bash
DB_PASSWORD="votre_mot_de_passe_postgres" npm test
```

Sur Windows PowerShell :

```powershell
$env:DB_PASSWORD="votre_mot_de_passe_postgres"; npm test
```

### 10.4 Exécuter uniquement les tests de base de données

```bash
DB_PASSWORD="votre_mot_de_passe_postgres" \
npx jest --runInBand --testPathIgnorePatterns 'api\.test\.js$'
```

Pour revenir à la racine du dépôt :

```bash
cd ..
```

## 11. Détail des tests automatisés

Les tests mentionnés dans le README initial utilisent Jest et Supertest.

| Fichier | Vérifications décrites |
|---|---|
| `tests/basic.test.js` | Existence des tables, intégrité des clés étrangères, valeurs par défaut et hachage des mots de passe |
| `tests/api.test.js` | Authentification JWT, requêtes sans token, contrôle d’accès anti-IDOR et journalisation des refus |

### Scénarios de test décrits

- Vérifier que les tables nécessaires existent.
- Vérifier les relations et clés étrangères, notamment le lien Parent ↔ Élève.
- Vérifier les valeurs booléennes par défaut.
- Vérifier que les mots de passe sont hachés.
- Vérifier qu’une requête protégée sans jeton est rejetée (`401`).
- Vérifier qu’un utilisateur ne peut pas consulter les données d’un autre élève (`403`).
- Vérifier que les tentatives d’accès refusées sont consignées dans le journal d’audit.

Le README initial indique que les tests de base de données sont isolés dans des transactions `BEGIN` / `ROLLBACK`. Confirmer ce comportement dans le code des tests.

### Lancer Jest directement

```bash
# Tous les tests
DB_PASSWORD="votre_mot_de_passe_postgres" npx jest --runInBand

# Afficher les noms des tests exécutés
DB_PASSWORD="votre_mot_de_passe_postgres" npx jest --runInBand --verbose
```

Ne présenter les tests comme « réussis » que si leur exécution locale ou le résultat GitHub Actions le confirme.

## 12. Pipeline CI/CD

Le README initial décrit un workflow GitHub Actions situé ici :

```text
.github/workflows/tests.yml
```

Étapes indiquées :

1. Analyse statique / lint du frontend et du backend.
2. Démarrage d’un service PostgreSQL éphémère.
3. Chargement du schéma `init.sql`.
4. Exécution des migrations et contrôle de leur idempotence (deux exécutions de `npm run migrate`, si ce script existe).
5. Chargement des données `seed.sql`.
6. Exécution des tests automatisés.
7. Éventuellement, construction et publication des images Docker sur Docker Hub lors d’un push ou merge vers `main`, si cette étape est réellement configurée.

### Consulter les exécutions

Dans GitHub : ouvrir le dépôt, puis l’onglet **Actions**, choisir le workflow et consulter les logs du job. Un pipeline vert indique que les étapes configurées ont réussi pour cette exécution.

### Publication Docker Hub — commandes indicatives

Remplacer `<votre-utilisateur-dockerhub>` par le nom réel du compte et vérifier que les images et tags existent :

```bash
docker pull <votre-utilisateur-dockerhub>/educonnect-backend:v1.0
docker pull <votre-utilisateur-dockerhub>/educonnect-frontend:v1.0
```

La publication automatique ne doit être annoncée comme active que si les secrets et étapes correspondants sont présents dans le workflow.

## 13. Workflow Git et branches

Le workflow de développement décrit est :

```text
feature/*  →  develop  →  main
```

- `main` : version livrable/stable.
- `develop` : intégration des développements.
- `feature/*`, `fix/*`, `docs/*` : branches de travail dédiées.

### Créer une branche de documentation depuis `develop`

```bash
git switch develop
git pull origin develop
git switch -c docs/update-readme
```

Après avoir remplacé le README :

```bash
git status
git add README.md
git commit -m "docs: update project README"
git push -u origin docs/update-readme
```

Ensuite, ouvrir une Pull Request de `docs/update-readme` vers `develop` (ou vers la branche demandée par l’équipe).

## 14. Logs et sauvegarde

### Logs du backend

```bash
docker compose logs -f backend
```

### Logs du frontend / Nginx

```bash
docker compose logs -f frontend
```

### Logs de tous les services

```bash
docker compose logs -f
```

### Sauvegarder PostgreSQL

```bash
docker compose exec db \
  pg_dump -U postgres carnet_scolaire > backup_carnet.sql
```

Le nom d’utilisateur et le nom de base doivent correspondre aux variables réelles de l’environnement.

## 15. Dépannage

### Le port 5432 est déjà utilisé

Message possible : `Bind for 0.0.0.0:5432 failed`.

- Vérifier si un PostgreSQL local utilise déjà le port.
- Arrêter le service local si cela est approprié, ou modifier `DB_HOST_PORT` dans `.env` (par exemple `5433`).
- Vérifier que le port choisi correspond à la configuration Docker Compose.

### Erreur `password authentication failed`

- Vérifier `DB_USER`, `DB_PASSWORD` et `DB_NAME`.
- Vérifier que le backend utilise les mêmes paramètres que le service PostgreSQL.
- Si le mot de passe a été changé après l’initialisation d’un volume, comprendre que les variables ne réinitialisent pas nécessairement un volume déjà créé.
- En dernier recours seulement, si les données peuvent être supprimées, réinitialiser le volume avec `docker compose down -v`, puis reconstruire.

### L’API ne répond pas

```bash
docker compose ps
docker compose logs backend
docker compose logs db
```

Vérifier ensuite l’URL de santé :

```bash
curl -i http://localhost:4000/api/health
```

### Le frontend s’affiche mais les requêtes API échouent

- Vérifier que le conteneur backend est démarré.
- Vérifier la configuration Nginx et le proxy `/api`.
- Vérifier le nom du service backend et son port interne dans `docker-compose.yml`.
- Consulter les logs Nginx et backend.

## 16. Perspectives

Les pistes d’évolution proposées comprennent :

- Déploiement de la plateforme dans un environnement Cloud.
- Mise en place d’une supervision et de tableaux de bord avec Prometheus et Grafana.
- Amélioration continue de la couverture des tests et de la qualité logicielle.

Ces éléments sont des perspectives tant qu’ils ne sont pas réellement installés et configurés dans le dépôt.
