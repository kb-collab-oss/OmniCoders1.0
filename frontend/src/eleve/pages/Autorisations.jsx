import { getAutorisations, useChargement } from '../api';
import { Donnees, Vide } from '../Etats';
import { aujourdhuiISO, formatJourDate, joursEntre } from '../utils';

const REPONSES = {
  en_attente: { libelle: 'En attente de signature', classe: 'ev-badge' },
  accord: { libelle: 'Accord signé', classe: 'ev-badge ev-badge-ok' },
  refus: { libelle: 'Refusée', classe: 'ev-badge ev-badge-urgent' },
};

// Lecture seule : c'est le parent / responsable légal qui signe.
export default function Autorisations() {
  const requete = useChargement(getAutorisations);
  const aujourdhui = aujourdhuiISO();

  return (
    <Donnees requete={requete}>
      {(liste) => {
        const aSigner = liste.filter((a) => a.reponse === 'en_attente').length;
        return (
          <section className="ev-carte">
            <h3>Mes autorisations et sorties</h3>
            {liste.length === 0 && <Vide>Aucune autorisation pour le moment.</Vide>}
            {aSigner > 0 && (
              <p className="ev-info">
                {aSigner === 1 ? '1 autorisation attend' : `${aSigner} autorisations attendent`} la signature de ton parent
                ou responsable légal.
              </p>
            )}
            <ul className="ev-liste-simple">
              {liste.map((a) => {
                const statut = REPONSES[a.reponse] || REPONSES.en_attente;
                const reste = a.date_limite ? joursEntre(aujourdhui, a.date_limite) : null;
                return (
                  <li key={a.id} className="ev-ligne-absence">
                    <div>
                      <p className="ev-ligne-titre">{a.titre}</p>
                      {a.description && <p className="ev-ligne-sous">{a.description}</p>}
                      {a.date_limite && (
                        <p className="ev-ligne-sous">
                          Réponse avant le {formatJourDate(a.date_limite)}
                          {a.reponse === 'en_attente' && reste !== null && reste < 0 ? ' (délai dépassé)' : ''}
                        </p>
                      )}
                    </div>
                    <span className={statut.classe}>{statut.libelle}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      }}
    </Donnees>
  );
}
