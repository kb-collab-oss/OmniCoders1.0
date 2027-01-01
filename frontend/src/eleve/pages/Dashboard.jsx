import { useChargement, getAbsences, getDevoirs, getEmploiDuTemps, getNotes } from '../api';
import { CoursBloc, DevoirLigne } from '../Blocs';
import { Vide } from '../Etats';
import { JOURS, aujourdhuiISO, formatJourDate, formatNote, joursEntre } from '../utils';

function Stat({ libelle, valeur, detail }) {
  return (
    <div className="ev-stat">
      <p className="ev-stat-libelle">{libelle}</p>
      <p className="ev-stat-valeur">{valeur}</p>
      {detail && <p className="ev-stat-detail">{detail}</p>}
    </div>
  );
}

export default function Dashboard({ profil, allerA }) {
  const notes = useChargement(() => getNotes());
  const edt = useChargement(getEmploiDuTemps);
  const devoirs = useChargement(getDevoirs);
  const absences = useChargement(getAbsences);

  const aujourdhui = aujourdhuiISO();
  const jour = JOURS[(new Date().getDay() + 6) % 7];

  const coursDuJour = (edt.donnees || []).filter((c) => c.jour === jour);
  const devoirsAVenir = (devoirs.donnees || []).filter((d) => d.echeance && d.echeance >= aujourdhui);
  const devoirsSemaine = devoirsAVenir.filter((d) => joursEntre(aujourdhui, d.echeance) <= 7);
  const aJustifier = (absences.donnees || []).filter((a) => a.statut_justification === 'non_justifiee');
  const dernieresNotes = (notes.donnees?.notes || []).filter((n) => n.valeur !== null).slice(0, 3);
  const generale = notes.donnees?.moyennes.generale;

  return (
    <>
      <section className="ev-bandeau">
        <h2>Bienvenue, {profil.prenom}</h2>
        <p>
          {profil.classe ? `Tu es en ${profil.classe.nom}.` : 'Ta classe n’est pas encore renseignée.'} Retrouve ici tes
          notes, ton emploi du temps et tes devoirs.
        </p>
      </section>

      <section className="ev-stats" aria-label="Résumé">
        <Stat
          libelle="Moyenne générale"
          valeur={generale !== null && generale !== undefined ? `${formatNote(generale)} / 20` : '—'}
          detail={notes.donnees?.periode?.nom}
        />
        <Stat libelle="Devoirs cette semaine" valeur={devoirs.donnees ? devoirsSemaine.length : '—'} />
        <Stat libelle="Cours aujourd’hui" valeur={edt.donnees ? coursDuJour.length : '—'} />
        <Stat
          libelle="Absences à justifier"
          valeur={absences.donnees ? aJustifier.length : '—'}
          detail={aJustifier.length > 0 ? 'Ton parent doit les justifier' : undefined}
        />
      </section>

      <div className="ev-deux-colonnes">
        <section className="ev-carte">
          <div className="ev-carte-entete">
            <h3>Cours d’aujourd’hui</h3>
            <button type="button" className="ev-lien" onClick={() => allerA('agenda')}>
              Voir la semaine
            </button>
          </div>
          {edt.erreur && <p className="ev-etat ev-etat-erreur">{edt.erreur}</p>}
          {edt.donnees && coursDuJour.length === 0 && <Vide>Pas de cours aujourd’hui.</Vide>}
          <div className="ev-liste-cours">
            {coursDuJour.map((c) => (
              <CoursBloc key={c.id} cours={c} />
            ))}
          </div>
        </section>

        <section className="ev-carte">
          <div className="ev-carte-entete">
            <h3>Prochains devoirs</h3>
            <button type="button" className="ev-lien" onClick={() => allerA('agenda')}>
              Tout voir
            </button>
          </div>
          {devoirs.erreur && <p className="ev-etat ev-etat-erreur">{devoirs.erreur}</p>}
          {devoirs.donnees && devoirsAVenir.length === 0 && <Vide>Aucun devoir à rendre. Profites-en !</Vide>}
          <ul className="ev-liste-devoirs">
            {devoirsAVenir.slice(0, 4).map((d) => (
              <DevoirLigne key={d.id} devoir={d} aujourdhui={aujourdhui} />
            ))}
          </ul>
        </section>
      </div>

      <section className="ev-carte">
        <div className="ev-carte-entete">
          <h3>Dernières notes</h3>
          <button type="button" className="ev-lien" onClick={() => allerA('notes')}>
            Toutes mes notes
          </button>
        </div>
        {notes.erreur && <p className="ev-etat ev-etat-erreur">{notes.erreur}</p>}
        {notes.donnees && dernieresNotes.length === 0 && <Vide>Aucune note publiée pour le moment.</Vide>}
        <ul className="ev-liste-simple">
          {dernieresNotes.map((n) => (
            <li key={n.id} className="ev-ligne-note">
              <div>
                <p className="ev-ligne-titre">{n.intitule || n.matiere}</p>
                <p className="ev-ligne-sous">
                  {n.matiere}, {formatJourDate(n.date_evaluation)}
                </p>
              </div>
              <p className="ev-note-valeur">
                {formatNote(n.valeur)} <span>/ {formatNote(n.bareme)}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
