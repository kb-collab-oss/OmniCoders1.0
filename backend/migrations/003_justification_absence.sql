
-- Migration 003 : compléter les informations de justification
-- des absences.

ALTER TABLE absence
  ADD COLUMN IF NOT EXISTS parent_justif_id INT REFERENCES parent(id),
  ADD COLUMN IF NOT EXISTS date_justification TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS motif_justification TEXT;
