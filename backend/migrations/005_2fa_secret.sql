-- Migration 005 : secret TOTP pour l'authentification à deux facteurs
ALTER TABLE utilisateur
  ADD COLUMN IF NOT EXISTS totp_secret TEXT;