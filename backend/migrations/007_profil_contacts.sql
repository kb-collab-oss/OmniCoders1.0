-- Migration 007 : coordonnées du profil selon le rôle.
--  - parent : date de naissance (tous les rôles la fournissent à l'inscription) ; le téléphone existait déjà mais n'était pas copié.
--  - eleve  : téléphone facultatif.
-- Idempotente : sans effet si les colonnes existent déjà (base créée par init.sql).
ALTER TABLE parent ADD COLUMN IF NOT EXISTS date_naissance DATE;
ALTER TABLE eleve  ADD COLUMN IF NOT EXISTS telephone TEXT;
