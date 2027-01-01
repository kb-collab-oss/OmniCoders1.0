-- =====================================================================
-- Migration 006 : enrichissement de demande_compte pour les enseignants
-- + champs profil enseignant + stockage password hash à l'inscription
-- =====================================================================

-- 1. Champs de la demande de compte (pré-remplissage enseignant + password)
ALTER TABLE demande_compte
  ADD COLUMN IF NOT EXISTS date_naissance    DATE,
  ADD COLUMN IF NOT EXISTS telephone         TEXT,
  ADD COLUMN IF NOT EXISTS specialites       TEXT,
  ADD COLUMN IF NOT EXISTS photo_url         TEXT,
  ADD COLUMN IF NOT EXISTS mot_de_passe_hash TEXT;

-- 2. Champs profil enseignant (reportés depuis demande_compte à l'approbation)
ALTER TABLE enseignant
  ADD COLUMN IF NOT EXISTS date_naissance DATE,
  ADD COLUMN IF NOT EXISTS telephone      TEXT,
  ADD COLUMN IF NOT EXISTS photo_url      TEXT;