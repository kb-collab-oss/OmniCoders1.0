import { useState } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { getDevoirs, getEmploiDuTemps, useChargement } from '../api';
import { CoursBloc, DevoirLigne, DevoirPuce } from '../Blocs';
import { Chargement, Erreur, Vide } from '../Etats';
import { JOURS, ajouterJours, aujourdhuiISO, formatCourt, lundiDeLaSemaine, majuscule, numeroSemaine, versISO } from '../utils';

function JourCarte({ nom, date, cours, devoirs, estAujourdhui }) {
  return (
    <section className={estAujourdhui ? 'ev-jour ev-jour-aujourdhui' : 'ev-jour'} aria-label={`${nom} ${formatCourt(date)}`}>
      <header className="ev-jour-entete">
        <h4>{estAujourdhui ? 'Aujourd’hui' : majuscule(nom)}</h4>
        <p>{estAujourdhui ? `${majuscule(nom)} ${formatCourt(date)}` : formatCourt(date)}</p>
      </header>
      {cours.length === 0 && <p className="ev-jour-vide">Pas de cours</p>}
      {cours.map((c) => (
        <CoursBloc key={c.id} cours={c} />
      ))}
      {devoirs.map((d) => (
        <DevoirPuce key={d.id} devoir={d} />
      ))}
    </section>
  );
}

export default function Agenda() {
  const [semaine, setSemaine] = useState(0);
  const [matiere, setMatiere] = useState('');
  const [avecPasses, setAvecPasses] = useState(false);

  const edt = useChargement(getEmploiDuTemps);
  const devoirs = useChargement(getDevoirs);
  const aujourdhui = aujourdhuiISO();

  const lundi = ajouterJours(lundiDeLaSemaine(new Date()), semaine * 7);
  const vendredi = ajouterJours(lundi, 4);

  const listeEdt = edt.donnees || [];
  const listeDevoirs = devoirs.donnees || [];
  const nbJours = listeEdt.some((c) => c.jour === 'samedi') ? 6 : 5;

  const matieres = [...new Set(listeDevoirs.map((d) => d.matiere))].sort();
  const devoirsAffiches = listeDevoirs
    .filter((d) => !matiere || d.matiere === matiere)
    .filter((d) => avecPasses || !d.echeance || d.echeance >= aujourdhui);

  return (
    <>
      <section className="ev-carte">
        <div className="ev-carte-entete">
          <h3>
            Semaine {numeroSemaine(lundi)}{' '}
            <span className="ev-ligne-sous">
              du {formatCourt(lundi)} au {formatCourt(vendredi)}
            </span>
          </h3>
          <div className="ev-navigation-semaine">
            <button type="button" className="ev-btn-icone" aria-label="Semaine précédente" onClick={() => setSemaine((s) => s - 1)}>
              <FaChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="ev-btn ev-btn-secondaire" disabled={semaine === 0} onClick={() => setSemaine(0)}>
              Cette semaine
            </button>
            <button type="button" className="ev-btn-icone" aria-label="Semaine suivante" onClick={() => setSemaine((s) => s + 1)}>
              <FaChevronRight aria-hidden="true" />
            </button>
          </div>
        </div>

        {edt.chargement && !edt.donnees && <Chargement texte="Chargement de l’emploi du temps…" />}
        {edt.erreur && <Erreur message={edt.erreur} onRetry={edt.recharger} />}
        {edt.donnees && listeEdt.length === 0 && <Vide>Ton emploi du temps n’est pas encore publié.</Vide>}
        {edt.donnees && listeEdt.length > 0 && (
          <div className="ev-semaine" style={{ '--ev-jours': nbJours }}>
            {JOURS.slice(0, nbJours).map((nom, i) => {
              const date = ajouterJours(lundi, i);
              const iso = versISO(date);
              return (
                <JourCarte
                  key={nom}
                  nom={nom}
                  date={date}
                  estAujourdhui={iso === aujourdhui}
                  cours={listeEdt.filter((c) => c.jour === nom)}
                  devoirs={listeDevoirs.filter((d) => d.echeance === iso)}
                />
              );
            })}
          </div>
        )}
      </section>

      <section className="ev-carte">
        <div className="ev-carte-entete">
          <h3>Devoirs à rendre</h3>
          <div className="ev-filtres">
            <label htmlFor="filtre-matiere" className="ev-sr-only">
              Matière
            </label>
            <select id="filtre-matiere" value={matiere} onChange={(e) => setMatiere(e.target.value)}>
              <option value="">Toutes les matières</option>
              {matieres.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <label className="ev-case">
              <input type="checkbox" checked={avecPasses} onChange={(e) => setAvecPasses(e.target.checked)} />
              Afficher les devoirs passés
            </label>
          </div>
        </div>

        {devoirs.chargement && !devoirs.donnees && <Chargement texte="Chargement des devoirs…" />}
        {devoirs.erreur && <Erreur message={devoirs.erreur} onRetry={devoirs.recharger} />}
        {devoirs.donnees && devoirsAffiches.length === 0 && <Vide>Aucun devoir à rendre pour le moment.</Vide>}
        <ul className="ev-liste-devoirs">
          {devoirsAffiches.map((d) => (
            <DevoirLigne key={d.id} devoir={d} aujourdhui={aujourdhui} />
          ))}
        </ul>
      </section>
    </>
  );
}
