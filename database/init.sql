-- Nettoyage (pour pouvoir relancer le script)
DROP TABLE IF EXISTS parent_eleve CASCADE;
DROP TABLE IF EXISTS eleve CASCADE;
DROP TABLE IF EXISTS parent CASCADE;
DROP TABLE IF EXISTS utilisateur CASCADE;
DROP TABLE IF EXISTS demande_compte CASCADE;
DROP TABLE IF EXISTS parametre_etablissement CASCADE;
DROP TYPE IF EXISTS role_enum CASCADE;
DROP TYPE IF EXISTS statut_demande CASCADE;

-- Création des types
CREATE TYPE role_enum AS ENUM ('eleve', 'parent', 'enseignant', 'administration', 'super_admin');
CREATE TYPE statut_demande AS ENUM ('en_attente', 'approuvee', 'refusee');

-- Tables principales
CREATE TABLE utilisateur (
  id_utilisateur SERIAL PRIMARY KEY,
  nom VARCHAR(100) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  mot_de_passe VARCHAR(255) NOT NULL,
  role role_enum NOT NULL
);

CREATE TABLE parent (
  id_parent SERIAL PRIMARY KEY,
  telephone VARCHAR(20),
  id_utilisateur INTEGER NOT NULL REFERENCES utilisateur(id_utilisateur) ON DELETE CASCADE
);

CREATE TABLE eleve (
  id_eleve SERIAL PRIMARY KEY,
  date_naissance DATE NOT NULL,
  id_utilisateur INTEGER NOT NULL REFERENCES utilisateur(id_utilisateur) ON DELETE CASCADE
);

-- Table d'association Many-to-Many
CREATE TABLE parent_eleve (
  id_parent INTEGER REFERENCES parent(id_parent) ON DELETE CASCADE,
  id_eleve INTEGER REFERENCES eleve(id_eleve) ON DELETE CASCADE,
  lien_parente VARCHAR(50),
  PRIMARY KEY (id_parent, id_eleve)
);

-- Tables Super-Admin
CREATE TABLE demande_compte (
  id_demande SERIAL PRIMARY KEY,
  nom VARCHAR(100) NOT NULL,
  prenom VARCHAR(100) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  role_demande role_enum NOT NULL,
  statut statut_demande DEFAULT 'en_attente',
  date_demande TIMESTAMP DEFAULT NOW(),
  date_traitement TIMESTAMP,
  motif_refus TEXT
);

CREATE TABLE parametre_etablissement (
  cle VARCHAR(100) PRIMARY KEY,
  valeur TEXT,
  modifie_par INTEGER REFERENCES utilisateur(id_utilisateur),
  date_modification TIMESTAMP
);