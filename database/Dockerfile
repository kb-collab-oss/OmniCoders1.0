# Image de RECETTE : schéma + données FICTIVES (comptes de test).
# Ne JAMAIS l'utiliser en production. Le mot de passe de la base est fourni au lancement (POSTGRES_PASSWORD), jamais dans l'image.
FROM postgres:16-alpine
COPY init.sql /docker-entrypoint-initdb.d/01-init.sql
COPY seed.sql /docker-entrypoint-initdb.d/02-seed.sql
