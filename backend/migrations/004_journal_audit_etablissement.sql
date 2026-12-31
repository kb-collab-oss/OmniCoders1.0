-- Migration 004 : cloisonnement multi-tenant du journal d'audit (CDC §7.3)
ALTER TABLE journal_audit
  ADD COLUMN IF NOT EXISTS etablissement_id INT REFERENCES etablissement(id) ON DELETE SET NULL;

-- Backfill depuis l'utilisateur quand c'est possible
UPDATE journal_audit ja
SET etablissement_id = u.etablissement_id
FROM utilisateur u
WHERE ja.utilisateur_id = u.id AND ja.etablissement_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_journal_audit_etablissement ON journal_audit(etablissement_id);