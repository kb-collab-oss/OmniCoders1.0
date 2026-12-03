-- Insertion de l'établissement (obligatoire car l'utilisateur en dépend)
INSERT INTO etablissement (nom, code, annee_active)
VALUES ('École OmniCoders', 'OMNI-01', '2026-2027');

-- Insertion du Super-Admin (mot de passe : admin123)
INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role)
VALUES (
  (SELECT id FROM etablissement WHERE code = 'OMNI-01'),
  'superadmin@ecole.dz',
  '$2b$10$u3daWJ9mRqn1BU/WXzxTQeMWgh.E.126jedXf89g00yyTsaBMRIu.',
  'super_admin'
);

-- Paramètres de l'établissement
INSERT INTO parametre_etablissement (cle, valeur) VALUES
  ('nom_etablissement', 'École OmniCoders'),
  ('annee_scolaire', '2026-2027'),
  ('devise', 'DZD'),
  ('politique_mot_de_passe', '8_caracteres_minimum');