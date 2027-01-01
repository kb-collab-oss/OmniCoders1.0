import { getProfil, useChargement } from '../api';
import { Donnees } from '../Etats';
import { formatDateLongue, majuscule, nomEnseignant } from '../utils';

function Info({ libelle, valeur }) {
  return (
    <div className="ev-info-ligne">
      <dt>{libelle}</dt>
      <dd>{valeur || 'Non renseigné'}</dd>
    </div>
  );
}

// Profil en lecture seule. Pour toute correction, l'élève passe par l'administration.
export default function Profil() {
  const requete = useChargement(getProfil);

  return (
    <Donnees requete={requete}>
      {(p) => (
        <>
          <section className="ev-carte ev-identite">
            <span className="ev-avatar ev-avatar-grand" aria-hidden="true">
              {p.prenom.charAt(0)}
              {p.nom.charAt(0)}
            </span>
            <div>
              <h2>
                {p.prenom} {p.nom}
              </h2>
              <p className="ev-ligne-sous">Matricule {p.matricule}</p>
            </div>
          </section>

          <div className="ev-deux-colonnes">
            <section className="ev-carte">
              <h3>Informations personnelles</h3>
              <dl className="ev-liste-info">
                <Info libelle="Nom" valeur={p.nom} />
                <Info libelle="Prénom" valeur={p.prenom} />
                <Info libelle="Date de naissance" valeur={p.date_naissance && formatDateLongue(p.date_naissance)} />
                <Info libelle="Adresse e-mail" valeur={p.email} />
              </dl>
            </section>

            <section className="ev-carte">
              <h3>Scolarité</h3>
              <dl className="ev-liste-info">
                <Info libelle="Établissement" valeur={p.etablissement?.nom} />
                <Info libelle="Classe" valeur={p.classe && `${p.classe.nom} (${p.classe.niveau})`} />
                <Info libelle="Année scolaire" valeur={p.classe?.annee_scolaire} />
                <Info
                  libelle="Professeur principal"
                  valeur={
                    p.classe?.professeur_principal &&
                    nomEnseignant(p.classe.professeur_principal.nom, p.classe.professeur_principal.prenom)
                  }
                />
              </dl>
            </section>
          </div>

          <section className="ev-carte">
            <h3>Responsables légaux</h3>
            {p.responsables.length === 0 ? (
              <p className="ev-etat ev-etat-vide">Aucun responsable légal n’est rattaché à ton compte.</p>
            ) : (
              <ul className="ev-liste-simple">
                {p.responsables.map((r) => (
                  <li key={`${r.nom}-${r.prenom}-${r.lien_parente}`} className="ev-ligne-absence">
                    <p className="ev-ligne-titre">
                      {r.prenom} {r.nom}
                    </p>
                    <span className="ev-badge">{majuscule(r.lien_parente)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <p className="ev-info">
            Ces informations sont en lecture seule. Si l’une d’elles est incorrecte, contacte l’administration de ton
            établissement.
          </p>
        </>
      )}
    </Donnees>
  );
}
