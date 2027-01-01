import { getAbsences, getVieScolaire, useChargement } from '../api';
import { Chargement, Donnees, Erreur, Vide } from '../Etats';
import { formatJourDate, majuscule } from '../utils';

const TYPES_VIE = {
  recompense: { libelle: 'Récompense', classe: 'ev-badge ev-badge-ok' },
  sanction: { libelle: 'Sanction', classe: 'ev-badge ev-badge-urgent' },
  incident: { libelle: 'Incident', classe: 'ev-badge' },
};

function VieScolaire() {
  const requete = useChargement(getVieScolaire);
  return (
    <section className="ev-carte">
      <h3>Vie scolaire</h3>
      {requete.chargement && !requete.donnees && <Chargement />}
      {requete.erreur && <Erreur message={requete.erreur} onRetry={requete.recharger} />}
      {requete.donnees && requete.donnees.length === 0 && <Vide>Rien à signaler.</Vide>}
      <ul className="ev-liste-simple">
        {(requete.donnees || []).map((v) => {
          const type = TYPES_VIE[v.type] || TYPES_VIE.incident;
          return (
            <li key={v.id} className="ev-ligne-absence">
              <div>
                <p className="ev-ligne-titre">{v.description}</p>
                <p className="ev-ligne-sous">{majuscule(formatJourDate(v.date_incident))}</p>
              </div>
              <span className={type.classe}>{type.libelle}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const STATUTS = {
  non_justifiee: { libelle: 'Non justifiée', classe: 'ev-badge ev-badge-urgent' },
  en_attente: { libelle: 'En attente de validation', classe: 'ev-badge' },
  justifiee: { libelle: 'Justifiée', classe: 'ev-badge ev-badge-ok' },
  refusee: { libelle: 'Justification refusée', classe: 'ev-badge ev-badge-urgent' },
};

export default function Absences() {
  const requete = useChargement(getAbsences);

  return (
    <Donnees requete={requete}>
      {(liste) => {
        const aJustifier = liste.filter((a) => a.statut_justification === 'non_justifiee').length;
        return (
          <>
          <section className="ev-carte">
            <h3>Mes absences et retards</h3>
            {liste.length === 0 && <Vide>Aucune absence ni retard enregistré. Continue comme ça !</Vide>}
            {aJustifier > 0 && (
              <p className="ev-info">
                {aJustifier === 1 ? '1 absence ou retard n’est pas justifié.' : `${aJustifier} absences ou retards ne sont pas justifiés.`}{' '}
                La justification est faite par ton parent ou ton responsable légal.
              </p>
            )}
            <ul className="ev-liste-simple">
              {liste.map((a) => {
                const statut = STATUTS[a.statut_justification] || STATUTS.non_justifiee;
                return (
                  <li key={a.id} className="ev-ligne-absence">
                    <div>
                      <p className="ev-ligne-titre">
                        {a.type === 'retard' ? 'Retard' : 'Absence'}
                        {a.type === 'retard' && a.duree_minutes ? ` de ${a.duree_minutes} min` : ''}
                      </p>
                      <p className="ev-ligne-sous">
                        {majuscule(formatJourDate(a.date_absence))}
                        {a.creneau ? `, ${a.creneau}` : ''}
                      </p>
                      {a.motif_justification && <p className="ev-ligne-sous">Motif : {a.motif_justification}</p>}
                    </div>
                    <span className={statut.classe}>{statut.libelle}</span>
                  </li>
                );
              })}
            </ul>
          </section>
          <VieScolaire />
          </>
        );
      }}
    </Donnees>
  );
}
