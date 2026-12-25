-- =====================================================================
-- Migration 003 : ajout du motif de refus d'une demande de compte.
-- Idempotente.
-- =====================================================================
ALTER TABLE demande_compte
  ADD COLUMN IF NOT EXISTS motif_refus TEXT;