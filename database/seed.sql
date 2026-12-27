-- =====================================================================
-- Données FICTIVES de recette (aucune donnée réelle).
-- Mot de passe de tous les comptes : Test1234
-- Exécuté par Docker après init.sql.
-- =====================================================================
BEGIN;

INSERT INTO etablissement (nom, code, adresse, annee_active)
VALUES ('Collège Les Oliviers', 'OLIV-01', 'Rue des Oliviers (adresse fictive)', '2026-2027');

INSERT INTO parametre_etablissement (etablissement_id, cle, valeur)
SELECT id, v.cle, v.valeur FROM etablissement,
  (VALUES ('nom_etablissement', 'Collège Les Oliviers'), ('devise', 'DZD'), ('annee_scolaire', '2026-2027')) AS v(cle, valeur)
WHERE code = 'OLIV-01';

-- Comptes : super-admin, administration, enseignant, 3 parents, 1 élève
INSERT INTO utilisateur (etablissement_id, email, mot_de_passe_hash, role)
SELECT e.id, v.email, '$2b$10$dhyTOqFZdF0kbDSOzhXRU.zNKBQuAGeuM0IN4.cGfVksSTbIZ2qbC', v.role FROM etablissement e,
  (VALUES
    ('super@ecole.test',       'super_admin'),
    ('admin@ecole.test',       'administration'),
    ('prof.maths@ecole.test',  'enseignant'),
    ('parent.a@ecole.test',    'parent'),
    ('parent.b@ecole.test',    'parent'),
    ('parent.c@ecole.test',    'parent'),
    ('eleve.a1@ecole.test',    'eleve')
  ) AS v(email, role)
WHERE e.code = 'OLIV-01';

INSERT INTO enseignant (etablissement_id, utilisateur_id, nom, prenom, specialites)
SELECT etablissement_id, id, 'Meziane', 'Samira', 'Mathématiques' FROM utilisateur WHERE email = 'prof.maths@ecole.test';

INSERT INTO parent (etablissement_id, utilisateur_id, nom, prenom, telephone)
SELECT u.etablissement_id, u.id, v.nom, v.prenom, v.tel
FROM utilisateur u JOIN (VALUES
    ('parent.a@ecole.test', 'Haddad', 'Karim', '0550 00 00 01'),
    ('parent.b@ecole.test', 'Ziani',  'Nadia', '0550 00 00 02'),
    ('parent.c@ecole.test', 'Haddad', 'Leïla', '0550 00 00 03')
  ) AS v(email, nom, prenom, tel) ON v.email = u.email;

INSERT INTO matiere (etablissement_id, libelle, coefficient)
SELECT id, 'Mathématiques', 4 FROM etablissement WHERE code = 'OLIV-01';

INSERT INTO periode (etablissement_id, nom, debut, fin)
SELECT id, v.nom, v.debut::date, v.fin::date FROM etablissement,
  (VALUES ('Trimestre 1', '2026-09-01', '2026-12-20'),
          ('Trimestre 2', '2027-01-05', '2027-03-31'),
          ('Trimestre 3', '2027-04-12', '2027-06-30')) AS v(nom, debut, fin)
WHERE code = 'OLIV-01';

INSERT INTO classe (etablissement_id, nom, niveau, annee_scolaire, enseignant_principal_id)
SELECT e.id, v.nom, '3ème', '2026-2027', (SELECT id FROM enseignant LIMIT 1)
FROM etablissement e, (VALUES ('3ème A'), ('3ème B')) AS v(nom) WHERE e.code = 'OLIV-01';

-- L'enseignant n'est affecté qu'à la 3ème A (la 3ème B sert aux tests de droits)
INSERT INTO affectation (enseignant_id, classe_id, matiere_id, annee_scolaire)
SELECT (SELECT id FROM enseignant LIMIT 1), c.id, (SELECT id FROM matiere LIMIT 1), '2026-2027'
FROM classe c WHERE c.nom = '3ème A';

-- Élèves : deux en 3ème A (dont celui qui a un compte), un en 3ème B
INSERT INTO eleve (etablissement_id, utilisateur_id, classe_id, nom, prenom, date_naissance, matricule)
SELECT e.id, (SELECT id FROM utilisateur WHERE email = v.email), (SELECT id FROM classe WHERE nom = v.classe),
       v.nom, v.prenom, v.naissance::date, v.matricule
FROM etablissement e, (VALUES
    ('eleve.a1@ecole.test', '3ème A', 'Haddad', 'Yacine', '2011-04-12', 'M-0001'),
    (NULL,                  '3ème A', 'Haddad', 'Lina',   '2012-09-03', 'M-0002'),
    (NULL,                  '3ème B', 'Ziani',  'Omar',   '2011-01-25', 'M-0003')
  ) AS v(email, classe, nom, prenom, naissance, matricule)
WHERE e.code = 'OLIV-01';

-- Liens parent-élève (n-n) : Yacine a un parent, Lina en a deux, Omar a le parent B
INSERT INTO parent_eleve (parent_id, eleve_id, lien_parente)
SELECT (SELECT p.id FROM parent p JOIN utilisateur u ON u.id = p.utilisateur_id WHERE u.email = v.email),
       (SELECT id FROM eleve WHERE matricule = v.matricule), v.lien
FROM (VALUES
    ('parent.a@ecole.test', 'M-0001', 'père'),
    ('parent.a@ecole.test', 'M-0002', 'père'),
    ('parent.c@ecole.test', 'M-0002', 'mère'),
    ('parent.b@ecole.test', 'M-0003', 'mère')
  ) AS v(email, matricule, lien);

-- Notes publiées du trimestre 1
INSERT INTO note (eleve_id, matiere_id, enseignant_id, periode_id, intitule, valeur, bareme, date_evaluation, publiee)
SELECT el.id, (SELECT id FROM matiere LIMIT 1), (SELECT id FROM enseignant LIMIT 1),
       (SELECT id FROM periode WHERE nom = 'Trimestre 1'), 'Contrôle 1', v.valeur, 20, '2026-10-12', TRUE
FROM (VALUES ('M-0001', 14.50), ('M-0002', 16.00), ('M-0003', 11.25)) AS v(matricule, valeur)
JOIN eleve el ON el.matricule = v.matricule;

-- Absences : une justifiée par un parent, un retard non justifié
INSERT INTO absence (eleve_id, enseignant_id, date_absence, type, statut_justification,
                     parent_justif_id, date_justification, motif_justification)
SELECT (SELECT id FROM eleve WHERE matricule = 'M-0001'), (SELECT id FROM enseignant LIMIT 1),
       '2026-10-05', 'absence', 'justifiee',
       (SELECT p.id FROM parent p JOIN utilisateur u ON u.id = p.utilisateur_id WHERE u.email = 'parent.a@ecole.test'),
       '2026-10-06 08:00+00', 'Rendez-vous médical';

INSERT INTO absence (eleve_id, enseignant_id, date_absence, type, statut_justification)
SELECT (SELECT id FROM eleve WHERE matricule = 'M-0003'), (SELECT id FROM enseignant LIMIT 1), '2026-10-07', 'retard', 'non_justifiee';

-- Super-admin : 2FA activée avec un secret fixe pour les tests/démo
-- Secret base32 valide (32 chars) : à documenter pour la démo Google Authenticator
UPDATE utilisateur
SET double_auth = TRUE,
    totp_secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP'
WHERE email = 'super@ecole.test';

-- Admin de l'établissement : 2FA activée (secret différent du super_admin)
UPDATE utilisateur
SET double_auth = TRUE,
    totp_secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'
WHERE email = 'admin@ecole.test';

-- 2ème établissement (pour démonstration multi-tenant)
INSERT INTO etablissement (nom, code, adresse, annee_active)
VALUES ('Lycée El Kiffan', 'ELK-2026-A7F3', 'Rue de la Liberté (fictif)', '2026-2027')
ON CONFLICT (code) DO NOTHING;

COMMIT;
