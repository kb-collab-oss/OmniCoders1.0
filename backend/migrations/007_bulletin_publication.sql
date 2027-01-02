CREATE TABLE IF NOT EXISTS bulletin_publication (
  classe_id   INT NOT NULL REFERENCES classe(id),
  periode_id  INT NOT NULL REFERENCES periode(id),
  publie_le   TIMESTAMPTZ NOT NULL DEFAULT now(),
  publie_par  INT REFERENCES utilisateur(id),
  PRIMARY KEY (classe_id, periode_id)
);
