-- Mot de passe : admin123 (à hasher avec bcrypt en pratique)
INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, role)
VALUES ('Admin', 'Super', 'superadmin@ecole.dz', '$2b$10$u3daWJ9mRqn1BU/WXzxTQeMWgh.E.126jedXf89g00yyTsaBMRIu.', 'super_admin');

INSERT INTO parametre_etablissement (cle, valeur) VALUES
  ('nom_etablissement', 'École OmniCoders'),
  ('annee_scolaire', '2026-2027'),
  ('devise', 'DZD'),
  ('politique_mot_de_passe', '8_caracteres_minimum');