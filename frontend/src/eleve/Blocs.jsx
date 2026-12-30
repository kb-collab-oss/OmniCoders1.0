import { FaClipboardList, FaMapMarkerAlt } from 'react-icons/fa';
import { couleurMatiere, formatHeure, formatJourDate, joursEntre, libelleEcheance, nomEnseignant } from './utils';

export function CoursBloc({ cours }) {
  const couleur = couleurMatiere(cours.matiere);
  return (
    <div className="ev-cours" style={{ background: couleur.fond, borderLeftColor: couleur.bord }}>
      <p className="ev-cours-titre">
        <span className="ev-cours-heure">
          {formatHeure(cours.heure_debut)}–{formatHeure(cours.heure_fin)}
        </span>{' '}
        {cours.matiere}
      </p>
      <p className="ev-cours-detail">
        {cours.salle && (
          <span>
            <FaMapMarkerAlt aria-hidden="true" /> {cours.salle}
          </span>
        )}
        <span>{nomEnseignant(cours.enseignant_nom, cours.enseignant_prenom)}</span>
      </p>
    </div>
  );
}

export function DevoirLigne({ devoir, aujourdhui }) {
  const couleur = couleurMatiere(devoir.matiere);
  const reste = devoir.echeance ? joursEntre(aujourdhui, devoir.echeance) : null;
  const urgent = reste !== null && reste <= 1;

  return (
    <li className="ev-devoir">
      <div className="ev-devoir-corps">
        <span className="ev-pastille" style={{ background: couleur.fond, color: couleur.bord }}>
          {devoir.matiere}
        </span>
        <p className="ev-devoir-titre">{devoir.intitule}</p>
        {devoir.contenu && <p className="ev-devoir-contenu">{devoir.contenu}</p>}
        <p className="ev-devoir-prof">{nomEnseignant(devoir.enseignant_nom, devoir.enseignant_prenom)}</p>
      </div>
      {devoir.echeance && (
        <div className="ev-devoir-echeance">
          <span className={urgent ? 'ev-badge ev-badge-urgent' : 'ev-badge'}>{libelleEcheance(devoir.echeance, aujourdhui)}</span>
          <span className="ev-devoir-date">pour le {formatJourDate(devoir.echeance)}</span>
        </div>
      )}
    </li>
  );
}

export function DevoirPuce({ devoir }) {
  return (
    <p className="ev-devoir-puce">
      <FaClipboardList aria-hidden="true" /> À rendre : {devoir.intitule}
    </p>
  );
}
