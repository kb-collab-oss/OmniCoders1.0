import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FaAward,
  FaBell,
  FaBook,
  FaBullhorn,
  FaCalendarAlt,
  FaCalendarCheck,
  FaCheck,
  FaCheckCircle,
  FaChevronDown,
  FaClipboardList,
  FaClock,
  FaDownload,
  FaEnvelope,
  FaExclamationCircle,
  FaExclamationTriangle,
  FaFilePdf,
  FaFileSignature,
  FaGraduationCap,
  FaHome,
  FaInfoCircle,
  FaPaperPlane,
  FaPaperclip,
  FaRedo,
  FaSearch,
  FaShieldAlt,
  FaSignOutAlt,
  FaTimes,
  FaTimesCircle,
  FaUsers,
} from 'react-icons/fa';
import toast from 'react-hot-toast';
import api from '../api';
import {
  DESTINATAIRES_ECOLE,
  MOTIFS_RAPIDES,
  buildInitialAutorisations,
  buildInitialConversations,
} from './parentDemoData';
import './parent.css';

const JOURS_SEMAINE = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi'];

const CRENEAUX_HORAIRES = [
  { id: '08:00', debut: '08:00', fin: '09:30', label: '08h00 – 09h30' },
  { id: '09:40', debut: '09:40', fin: '11:10', label: '09h40 – 11h10' },
  { id: '11:20', debut: '11:20', fin: '12:50', label: '11h20 – 12h50' },
  { id: '13:00', debut: '13:00', fin: '14:30', label: '13h00 – 14h30' },
  { id: '14:40', debut: '14:40', fin: '16:10', label: '14h40 – 16h10' },
  { id: '16:20', debut: '16:20', fin: '17:50', label: '16h20 – 17h50' },
];

const MAX_JUSTIF_FILE_SIZE = 5 * 1024 * 1024; // 5 Mo
const ACCEPTED_JUSTIF_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
];

const STATUT_LABELS = {
  non_justifiee: 'Non justifiée',
  en_attente: 'En attente de validation',
  justifiee: 'Justifiée',
  refusee: 'Refusée — à corriger',
};

const STATUT_VARIANT = {
  non_justifiee: 'danger',
  en_attente: 'warning',
  justifiee: 'success',
  refusee: 'danger',
};

const AUTH_STATUT_LABELS = {
  a_signer: 'À signer',
  signee: 'Signée',
  refusee: 'Refusée',
};

const AUTH_STATUT_VARIANT = {
  a_signer: 'warning',
  signee: 'success',
  refusee: 'danger',
};

const EDT_STATUT_LABELS = {
  normal: 'Maintenu',
  annule: 'Cours annulé',
  deplace: 'Salle modifiée',
  remplace: 'Remplacement',
};

const EDT_STATUT_VARIANT = {
  normal: 'neutral',
  annule: 'danger',
  deplace: 'warning',
  remplace: 'warning',
};

const VIE_SCOLAIRE_LABELS = {
  recompense: 'Récompense',
  incident: 'Incident',
  sanction: 'Sanction',
};

const VIE_SCOLAIRE_VARIANT = {
  recompense: 'success',
  incident: 'warning',
  sanction: 'danger',
};

function getTodaySchoolDay() {
  const dayNames = [
    'Dimanche',
    'Lundi',
    'Mardi',
    'Mercredi',
    'Jeudi',
    'Vendredi',
    'Samedi',
  ];
  const today = dayNames[new Date().getDay()];
  return JOURS_SEMAINE.includes(today) ? today : JOURS_SEMAINE[0];
}

function addDaysIso(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString();
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

// --- Builders locaux d'aperçu (en attendant les routes API dédiées) ---
function buildInitialEmploiDuTemps(child) {
  const cls = child?.classe || 'Classe';
  return [
    // Dimanche
    {
      id: `${child.id}-edt-1`,
      jour: 'Dimanche',
      heure_debut: '08:00',
      heure_fin: '09:30',
      type_seance: 'Cours',
      matiere: 'Mathématiques',
      enseignant: 'M. Benali',
      salle: 'S104',
      statut: 'normal',
      note_changement: '',
    },
    {
      id: `${child.id}-edt-2`,
      jour: 'Dimanche',
      heure_debut: '09:40',
      heure_fin: '11:10',
      type_seance: 'TP',
      matiere: 'Physique-Chimie',
      enseignant: 'Mme Kaci',
      salle: 'Labo B2',
      statut: 'deplace',
      note_changement: `Déplacé en Labo B2 (${cls})`,
    },
    {
      id: `${child.id}-edt-3`,
      jour: 'Dimanche',
      heure_debut: '13:00',
      heure_fin: '14:30',
      type_seance: 'TD',
      matiere: 'Langue Française',
      enseignant: 'Mme Haddad',
      salle: 'S202',
      statut: 'normal',
      note_changement: '',
    },
    // Lundi
    {
      id: `${child.id}-edt-4`,
      jour: 'Lundi',
      heure_debut: '08:00',
      heure_fin: '09:30',
      type_seance: 'Cours',
      matiere: 'Histoire-Géo',
      enseignant: 'M. Mansouri',
      salle: 'S108',
      statut: 'annule',
      note_changement: 'Enseignant absent',
    },
    {
      id: `${child.id}-edt-5`,
      jour: 'Lundi',
      heure_debut: '09:40',
      heure_fin: '11:10',
      type_seance: 'TP',
      matiere: 'Sciences Nat.',
      enseignant: 'Mme Saidi',
      salle: 'Labo SVT',
      statut: 'normal',
      note_changement: '',
    },
    {
      id: `${child.id}-edt-6`,
      jour: 'Lundi',
      heure_debut: '14:40',
      heure_fin: '16:10',
      type_seance: 'TD',
      matiere: 'Mathématiques',
      enseignant: 'M. Benali',
      salle: 'S104',
      statut: 'normal',
      note_changement: '',
    },
    // Mardi
    {
      id: `${child.id}-edt-7`,
      jour: 'Mardi',
      heure_debut: '08:00',
      heure_fin: '09:30',
      type_seance: 'Cours',
      matiere: 'Mathématiques',
      enseignant: 'M. Benali',
      salle: 'S104',
      statut: 'normal',
      note_changement: '',
    },
    {
      id: `${child.id}-edt-8`,
      jour: 'Mardi',
      heure_debut: '09:40',
      heure_fin: '11:10',
      type_seance: 'TD',
      matiere: 'Anglais',
      enseignant: 'Mme Toumi',
      salle: 'S205',
      statut: 'remplace',
      note_changement: 'Assuré par M. Amrani',
    },
    {
      id: `${child.id}-edt-9`,
      jour: 'Mardi',
      heure_debut: '13:00',
      heure_fin: '14:30',
      type_seance: 'Cours',
      matiere: 'Langue Arabe',
      enseignant: 'M. Boudiaf',
      salle: 'S101',
      statut: 'normal',
      note_changement: '',
    },
    // Mercredi
    {
      id: `${child.id}-edt-10`,
      jour: 'Mercredi',
      heure_debut: '08:00',
      heure_fin: '09:30',
      type_seance: 'TP',
      matiere: 'Informatique',
      enseignant: 'M. Cherif',
      salle: 'Info 2',
      statut: 'normal',
      note_changement: '',
    },
    {
      id: `${child.id}-edt-11`,
      jour: 'Mercredi',
      heure_debut: '11:20',
      heure_fin: '12:50',
      type_seance: 'Cours',
      matiere: 'Physique-Chimie',
      enseignant: 'Mme Kaci',
      salle: 'S110',
      statut: 'normal',
      note_changement: '',
    },
    // Jeudi
    {
      id: `${child.id}-edt-12`,
      jour: 'Jeudi',
      heure_debut: '08:00',
      heure_fin: '09:30',
      type_seance: 'TP',
      matiere: 'Éducation Phys.',
      enseignant: 'M. Ziani',
      salle: 'Terrain A',
      statut: 'normal',
      note_changement: '',
    },
    {
      id: `${child.id}-edt-13`,
      jour: 'Jeudi',
      heure_debut: '09:40',
      heure_fin: '11:10',
      type_seance: 'Cours',
      matiere: 'Langue Française',
      enseignant: 'Mme Haddad',
      salle: 'S202',
      statut: 'normal',
      note_changement: '',
    },
    {
      id: `${child.id}-edt-14`,
      jour: 'Jeudi',
      heure_debut: '13:00',
      heure_fin: '14:30',
      type_seance: 'TD',
      matiere: 'Langue Arabe',
      enseignant: 'M. Boudiaf',
      salle: 'S101',
      statut: 'normal',
      note_changement: '',
    },
  ];
}

function buildInitialDevoirs(child) {
  return [
    {
      id: `${child.id}-dev-1`,
      matiere: 'Mathématiques',
      titre: 'Exercices n°12 à 15 p. 84 (Fonctions et variations)',
      enseignant: 'M. Benali',
      date_echeance: addDaysIso(1),
    },
    {
      id: `${child.id}-dev-2`,
      matiere: 'Physique-Chimie',
      titre: 'Préparer le compte-rendu du TP sur les circuits électriques',
      enseignant: 'Mme Kaci',
      date_echeance: addDaysIso(3),
    },
    {
      id: `${child.id}-dev-3`,
      matiere: 'Langue Française',
      titre: 'Rédaction : synthèse de texte (chapitre 4)',
      enseignant: 'Mme Haddad',
      date_echeance: addDaysIso(5),
    },
    {
      id: `${child.id}-dev-4`,
      matiere: 'Histoire-Géographie',
      titre: 'Révision de la carte et frise chronologique pour l’interrogation',
      enseignant: 'M. Mansouri',
      date_echeance: addDaysIso(7),
    },
  ];
}

function buildInitialVieScolaire(child) {
  return [
    {
      id: `${child.id}-vs-1`,
      type: 'recompense',
      titre: 'Encouragements du conseil de classe',
      description: `Participation active en classe et progression régulière pour ${child.prenom}.`,
      date_evenement: addDaysIso(-12),
      lieu: 'Conseil de classe',
      auteur: 'Direction pédagogique',
      decision: 'Mention Tableau d’encouragements',
    },
    {
      id: `${child.id}-vs-2`,
      type: 'incident',
      titre: 'Oubli répété de matériel scolaire',
      description: 'Cahier d’exercices non apporté lors de deux séances consécutives.',
      date_evenement: addDaysIso(-5),
      lieu: 'Salle 104',
      auteur: 'M. Benali',
      decision: 'Rappel oral — aucun point retiré',
    },
    {
      id: `${child.id}-vs-3`,
      type: 'sanction',
      titre: 'Avertissement de conduite',
      description: 'Bavardages persistants malgré plusieurs remarques en cours.',
      date_evenement: addDaysIso(-20),
      lieu: 'Salle 202',
      auteur: 'Vie scolaire (validé par la direction)',
      decision: 'Devoir supplémentaire encadré (1h)',
    },
  ];
}

function buildInitialBulletins(child) {
  return [
    {
      id: `${child.id}-bul-t1`,
      periode: 'Trimestre 1',
      annee: '2026-2027',
      statut: 'valide',
      date_publication: addDaysIso(-14),
      mention: 'Tableau d’honneur',
      appreciation_generale: `Très bon premier trimestre pour ${child.prenom}. Travail sérieux et attitude positive.`,
    },
    {
      id: `${child.id}-bul-t2`,
      periode: 'Trimestre 2',
      annee: '2026-2027',
      statut: 'en_cours',
      date_publication: null,
      mention: null,
      appreciation_generale:
        'Période en cours — relevé provisoire généré à partir des notes publiées.',
    },
  ];
}

function buildInitialCirculaires(child) {
  const cls = child?.classe || 'Classe';
  return [
    {
      id: `${child.id}-circ-1`,
      titre: 'Réunion parents-professeurs du 2e trimestre',
      cible: `Classe ${cls}`,
      emetteur: 'Direction pédagogique',
      date_publication: addDaysIso(-2),
      urgente: true,
      contenu: `Les rencontres individuelles auront lieu samedi prochain de 09h00 à 12h30. Merci de confirmer la lecture de cette circulaire pour faciliter l’organisation des créneaux pour ${child.prenom}.`,
      lu: false,
      date_accuse_lecture: null,
    },
    {
      id: `${child.id}-circ-2`,
      titre: 'Calendrier des compositions trimestrielles',
      cible: 'Tout l’établissement',
      emetteur: 'Administration',
      date_publication: addDaysIso(-6),
      urgente: false,
      contenu:
        'Les épreuves communes débuteront le dimanche 18. Les élèves devront se présenter 15 minutes avant le début de chaque épreuve munis de leur matériel.',
      lu: false,
      date_accuse_lecture: null,
    },
    {
      id: `${child.id}-circ-3`,
      titre: 'Rappel des horaires d’ouverture du portail',
      cible: 'Tout l’établissement',
      emetteur: 'Vie scolaire',
      date_publication: addDaysIso(-18),
      urgente: false,
      contenu:
        'Le portail ouvre à 07h45 le matin et à 12h45 l’après-midi. Tout retard supérieur à 10 minutes fait l’objet d’un passage obligatoire au bureau de la vie scolaire.',
      lu: true,
      date_accuse_lecture: addDaysIso(-16),
    },
  ];
}

function formatDate(iso, withTime = false) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return withTime
    ? d.toLocaleString('fr-FR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : d.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
}

function getDeadlineBadge(iso) {
  const target = new Date(iso);
  if (Number.isNaN(target.getTime())) return { label: '—', variant: 'neutral' };
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: 'Échéance passée', variant: 'neutral' };
  if (diffDays === 0) return { label: 'Pour aujourd’hui', variant: 'danger' };
  if (diffDays === 1) return { label: 'Pour demain', variant: 'warning' };
  return { label: `Dans ${diffDays} jours`, variant: 'neutral' };
}

function formatScore(valeur, bareme) {
  const v = Number(valeur);
  const b = Number(bareme);
  if (Number.isNaN(v) || Number.isNaN(b) || b <= 0) return '—';
  const cleanV = Number.isInteger(v)
    ? String(v)
    : v.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
  const cleanB = Number.isInteger(b)
    ? String(b)
    : b.toFixed(2).replace(/\.?0+$/, '').replace('.', ',');
  return `${cleanV} / ${cleanB}`;
}

function computeMoyenne(notes) {
  const valides = notes.filter(
    (n) => n.valeur !== null && n.valeur !== undefined && Number(n.bareme) > 0
  );
  if (valides.length === 0) return null;
  const totalPoids = valides.reduce(
    (sum, n) => sum + (Number(n.coefficient) > 0 ? Number(n.coefficient) : 1),
    0
  );
  const total = valides.reduce((sum, n) => {
    const coeff = Number(n.coefficient) > 0 ? Number(n.coefficient) : 1;
    return sum + (Number(n.valeur) / Number(n.bareme)) * 20 * coeff;
  }, 0);
  return total / totalPoids;
}

function formatMoyenne(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  return `${val.toFixed(1).replace('.', ',')} / 20`;
}

function getInitials(prenom, nom) {
  const a = (prenom || '').trim()[0] || '';
  const b = (nom || '').trim()[0] || '';
  return (a + b).toUpperCase() || '?';
}

function StatusBadge({ variant = 'neutral', icon: Icon, children }) {
  return (
    <span className={`p-badge p-badge--${variant}`}>
      {Icon && <Icon className="p-badge__icon" aria-hidden="true" />}
      <span>{children}</span>
    </span>
  );
}

function ChildSelector({
  childrenList,
  selected,
  selectedId,
  onSelect,
  compact = false,
  idPrefix = 'desktop',
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const listboxRef = useRef(null);
  const filterRef = useRef(null);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return childrenList;
    return childrenList.filter((c) =>
      `${c.prenom || ''} ${c.nom || ''} ${c.classe || ''} ${c.matricule || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [childrenList, filter]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (childrenList.length >= 5 && filterRef.current) {
      filterRef.current.focus();
    } else if (listboxRef.current) {
      const active = listboxRef.current.querySelector('[aria-selected="true"]');
      if (active) active.focus();
    }
  }, [open, childrenList.length]);

  function handleTriggerKeyDown(e) {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setOpen(true);
    }
  }

  function handleListboxKeyDown(e) {
    const items = Array.from(
      listboxRef.current?.querySelectorAll('[role="option"]') || []
    );
    const idx = items.indexOf(document.activeElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[Math.min(idx + 1, items.length - 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[Math.max(idx - 1, 0)]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  }

  const listboxId = `${idPrefix}-child-listbox`;

  if (childrenList.length === 0) {
    return (
      <p className="p-muted-note">
        Aucun enfant rattaché à votre compte.
      </p>
    );
  }

  return (
    <div
      className={`p-child-selector ${compact ? 'p-child-selector--compact' : ''}`}
      ref={wrapperRef}
    >
      {!compact && (
        <div className="p-child-selector__header">
          <span className="p-child-selector__label">
            <FaUsers aria-hidden="true" /> Enfant suivi
          </span>
          <span
            className="p-count-chip"
            aria-label={`${childrenList.length} enfant${childrenList.length > 1 ? 's' : ''}`}
          >
            {childrenList.length}
          </span>
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        className="p-child-trigger"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-haspopup="listbox"
        aria-label={
          selected
            ? `Enfant sélectionné : ${selected.prenom} ${selected.nom}, ${selected.classe || 'classe non renseignée'}. Changer d'enfant`
            : 'Sélectionner un enfant'
        }
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="p-avatar p-avatar--child" aria-hidden="true">
          {getInitials(selected?.prenom, selected?.nom)}
        </span>
        <span className="p-child-trigger__text">
          <span className="p-child-trigger__name">
            {selected ? `${selected.prenom} ${selected.nom}` : 'Choisir…'}
          </span>
          <span className="p-child-trigger__meta">
            {selected ? selected.classe || 'Classe non renseignée' : ''}
          </span>
        </span>
        <FaChevronDown
          className={`p-child-trigger__chevron ${open ? 'is-open' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="p-child-popover">
          {childrenList.length >= 5 && (
            <div className="p-child-filter">
              <FaSearch className="p-child-filter__icon" aria-hidden="true" />
              <input
                ref={filterRef}
                type="search"
                className="p-child-filter__input"
                placeholder="Rechercher un enfant..."
                aria-label="Filtrer la liste des enfants"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
          )}

          <ul
            id={listboxId}
            ref={listboxRef}
            className="p-child-listbox"
            role="listbox"
            aria-label="Liste des enfants suivis"
            onKeyDown={handleListboxKeyDown}
          >
            {filtered.length === 0 ? (
              <li className="p-child-listbox__empty">
                Aucun enfant ne correspond à « {filter} ».
              </li>
            ) : (
              filtered.map((child) => {
                const active = child.id === selectedId;
                return (
                  <li key={child.id} role="none">
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={`p-child-option ${active ? 'is-selected' : ''}`}
                      onClick={() => {
                        onSelect(child.id);
                        setOpen(false);
                        setFilter('');
                        triggerRef.current?.focus();
                      }}
                    >
                      <span className="p-avatar p-avatar--sm" aria-hidden="true">
                        {getInitials(child.prenom, child.nom)}
                      </span>
                      <span className="p-child-option__info">
                        <span className="p-child-option__name">
                          {child.prenom} {child.nom}
                        </span>
                        <span className="p-child-option__meta">
                          {child.classe || '—'}
                          {child.matricule ? ` · ${child.matricule}` : ''}
                        </span>
                      </span>
                      {active && (
                        <FaCheck className="p-child-option__check" aria-hidden="true" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function ParentApp({ onLogout }) {
  // --- Données réelles (API /api/parent/*) ---
  const [children, setChildren] = useState([]);
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [childrenError, setChildrenError] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const [notes, setNotes] = useState([]);
  const [absences, setAbsences] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  // --- Navigation & filtres ---
  // dashboard | notes | agenda | vie_scolaire | autorisations | messagerie
  const [tab, setTab] = useState('dashboard');
  const [matiereFilter, setMatiereFilter] = useState('all');
  const [absenceFilter, setAbsenceFilter] = useState('all');

  // --- Agenda (Emploi du temps + Devoirs) ---
  const [agendaSubTab, setAgendaSubTab] = useState('edt'); // edt | devoirs
  const [edtView, setEdtView] = useState('semaine'); // semaine | jour
  const [selectedDay, setSelectedDay] = useState(getTodaySchoolDay);
  const [devoirMatiereFilter, setDevoirMatiereFilter] = useState('all');

  // --- Vie scolaire (Absences + Incidents/Sanctions/Récompenses) ---
  const [vieScolaireSubTab, setVieScolaireSubTab] = useState('absences'); // absences | evenements
  const [vieScolaireFilter, setVieScolaireFilter] = useState('all'); // all | recompense | incident | sanction

  // --- Messagerie (Échanges + Circulaires) ---
  const [msgSubTab, setMsgSubTab] = useState('echanges'); // echanges | circulaires

  // --- Justification d'absences ---
  const [motifs, setMotifs] = useState({});
  const [justifFiles, setJustifFiles] = useState({});
  const [submittingId, setSubmittingId] = useState(null);
  const [justifyForbidden, setJustifyForbidden] = useState(false);

  // --- Notifications ---
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  // --- Modules aperçu local (en attente d'API) ---
  const [autorisationsByChild, setAutorisationsByChild] = useState({});
  const [conversationsByChild, setConversationsByChild] = useState({});
  const [circulairesByChild, setCirculairesByChild] = useState({});
  const [edtByChild, setEdtByChild] = useState({});
  const [devoirsByChild, setDevoirsByChild] = useState({});
  const [vieScolaireByChild, setVieScolaireByChild] = useState({});
  const [bulletinsByChild, setBulletinsByChild] = useState({});

  const [activeConvId, setActiveConvId] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [composeOpen, setComposeOpen] = useState(false);
  const [newMsgRecipient, setNewMsgRecipient] = useState(DESTINATAIRES_ECOLE[0].value);
  const [newMsgSubject, setNewMsgSubject] = useState('');
  const [newMsgBody, setNewMsgBody] = useState('');

  // --- Modale de signature d'autorisation ---
  const [signTarget, setSignTarget] = useState(null);
  const [signDecision, setSignDecision] = useState('signee');
  const [signConsent, setSignConsent] = useState(false);
  const modalConfirmRef = useRef(null);
  const lastFocusRef = useRef(null);

  const nom = localStorage.getItem('nom') || '';
  const prenom = localStorage.getItem('prenom') || '';
  const selected = useMemo(
    () => children.find((c) => c.id === selectedId) || null,
    [children, selectedId]
  );

  // 1. Charger la liste des enfants
  async function loadChildren() {
    setLoadingChildren(true);
    setChildrenError('');
    try {
      const res = await api.get('/parent/eleves');
      const list = Array.isArray(res.data) ? res.data : [];
      setChildren(list);
      setSelectedId((prev) => {
        if (prev && list.some((c) => c.id === prev)) return prev;
        return list.length > 0 ? list[0].id : null;
      });
    } catch (err) {
      const msg =
        err.response?.data?.error || 'Impossible de charger la liste de vos enfants.';
      setChildrenError(msg);
      toast.error(msg);
    } finally {
      setLoadingChildren(false);
    }
  }

  useEffect(() => {
    loadChildren();
  }, []);

  // 2. Charger notes + absences de l'enfant actif
  async function loadChildDetails(eleveId, signal) {
    setLoadingData(true);
    setDataError('');
    setMotifs({});
    setJustifFiles({});
    setMatiereFilter('all');
    setAbsenceFilter('all');
    setDevoirMatiereFilter('all');
    setVieScolaireFilter('all');
    setJustifyForbidden(false);

    try {
      const [nRes, aRes] = await Promise.all([
        api.get(`/parent/eleves/${eleveId}/notes`),
        api.get(`/parent/eleves/${eleveId}/absences`),
      ]);
      if (signal?.cancelled) return;
      setNotes(Array.isArray(nRes.data) ? nRes.data : []);
      setAbsences(Array.isArray(aRes.data) ? aRes.data : []);
    } catch (err) {
      if (signal?.cancelled) return;
      const msg =
        err.response?.data?.error ||
        'Impossible de charger les données scolaires de cet enfant.';
      setDataError(msg);
      toast.error(msg);
    } finally {
      if (!signal?.cancelled) setLoadingData(false);
    }
  }

  useEffect(() => {
    if (!selectedId) return;
    const signal = { cancelled: false };
    loadChildDetails(selectedId, signal);
    return () => {
      signal.cancelled = true;
    };
  }, [selectedId]);

  // 3. Initialiser les données locales d'aperçu pour l'enfant actif
  useEffect(() => {
    if (!selected) return;
    setAutorisationsByChild((prev) =>
      prev[selected.id]
        ? prev
        : { ...prev, [selected.id]: buildInitialAutorisations(selected) }
    );
    setConversationsByChild((prev) =>
      prev[selected.id]
        ? prev
        : { ...prev, [selected.id]: buildInitialConversations(selected) }
    );
    setCirculairesByChild((prev) =>
      prev[selected.id]
        ? prev
        : { ...prev, [selected.id]: buildInitialCirculaires(selected) }
    );
    setEdtByChild((prev) =>
      prev[selected.id]
        ? prev
        : { ...prev, [selected.id]: buildInitialEmploiDuTemps(selected) }
    );
    setDevoirsByChild((prev) =>
      prev[selected.id]
        ? prev
        : { ...prev, [selected.id]: buildInitialDevoirs(selected) }
    );
    setVieScolaireByChild((prev) =>
      prev[selected.id]
        ? prev
        : { ...prev, [selected.id]: buildInitialVieScolaire(selected) }
    );
    setBulletinsByChild((prev) =>
      prev[selected.id]
        ? prev
        : { ...prev, [selected.id]: buildInitialBulletins(selected) }
    );
    setActiveConvId(null);
    setComposeOpen(false);
  }, [selected]);

  // Fermer le panneau notifications au clic extérieur ou Escape
  useEffect(() => {
    if (!notifOpen) return;
    function onDocMouseDown(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') setNotifOpen(false);
    }
    document.addEventListener('mousedown', onDocMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen]);

  // Gestion clavier & focus de la modale de signature
  useEffect(() => {
    if (!signTarget) return;
    const frame = requestAnimationFrame(() => {
      modalConfirmRef.current?.focus();
    });
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        closeSignModal();
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [signTarget]);

  // --- Données dérivées ---
  const absencesAJustifier = useMemo(
    () =>
      absences.filter(
        (a) =>
          a.statut_justification === 'non_justifiee' ||
          a.statut_justification === 'refusee'
      ),
    [absences]
  );

  const absencesEnAttente = useMemo(
    () => absences.filter((a) => a.statut_justification === 'en_attente'),
    [absences]
  );

  const absencesJustifiees = useMemo(
    () => absences.filter((a) => a.statut_justification === 'justifiee'),
    [absences]
  );

  const filteredAbsences = useMemo(() => {
    if (absenceFilter === 'a_justifier') return absencesAJustifier;
    if (absenceFilter === 'en_attente') return absencesEnAttente;
    if (absenceFilter === 'justifiee') return absencesJustifiees;
    return absences;
  }, [
    absenceFilter,
    absences,
    absencesAJustifier,
    absencesEnAttente,
    absencesJustifiees,
  ]);

  const moyenneGenerale = useMemo(() => computeMoyenne(notes), [notes]);

  const matieresStats = useMemo(() => {
    const map = new Map();
    notes.forEach((n) => {
      const key = n.matiere || 'Autre';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(n);
    });
    return Array.from(map.entries())
      .map(([matiere, list]) => ({
        matiere,
        count: list.length,
        moyenne: computeMoyenne(list),
      }))
      .sort((a, b) => a.matiere.localeCompare(b.matiere, 'fr'));
  }, [notes]);

  const filteredNotes = useMemo(() => {
    if (matiereFilter === 'all') return notes;
    return notes.filter((n) => (n.matiere || 'Autre') === matiereFilter);
  }, [notes, matiereFilter]);

  const bulletins = useMemo(
    () => (selected ? bulletinsByChild[selected.id] || [] : []),
    [bulletinsByChild, selected]
  );

  const emploiDuTemps = useMemo(
    () => (selected ? edtByChild[selected.id] || [] : []),
    [edtByChild, selected]
  );

  const edtChangements = useMemo(
    () => emploiDuTemps.filter((s) => s.statut !== 'normal'),
    [emploiDuTemps]
  );

  const todayDay = getTodaySchoolDay();
  const todaySchedule = useMemo(
    () => emploiDuTemps.filter((s) => s.jour === todayDay),
    [emploiDuTemps, todayDay]
  );

  const devoirs = useMemo(() => {
    const list = selected ? devoirsByChild[selected.id] || [] : [];
    return [...list].sort(
      (a, b) => new Date(a.date_echeance) - new Date(b.date_echeance)
    );
  }, [devoirsByChild, selected]);

  const devoirsMatieres = useMemo(
    () =>
      Array.from(new Set(devoirs.map((d) => d.matiere))).sort((a, b) =>
        a.localeCompare(b, 'fr')
      ),
    [devoirs]
  );

  const filteredDevoirs = useMemo(() => {
    if (devoirMatiereFilter === 'all') return devoirs;
    return devoirs.filter((d) => d.matiere === devoirMatiereFilter);
  }, [devoirs, devoirMatiereFilter]);

  const vieScolaireEvents = useMemo(
    () => (selected ? vieScolaireByChild[selected.id] || [] : []),
    [vieScolaireByChild, selected]
  );

  const filteredVieScolaire = useMemo(() => {
    if (vieScolaireFilter === 'all') return vieScolaireEvents;
    return vieScolaireEvents.filter((ev) => ev.type === vieScolaireFilter);
  }, [vieScolaireEvents, vieScolaireFilter]);

  const autorisations = useMemo(
    () => (selected ? autorisationsByChild[selected.id] || [] : []),
    [autorisationsByChild, selected]
  );

  const autorisationsASigner = useMemo(
    () => autorisations.filter((a) => a.statut === 'a_signer'),
    [autorisations]
  );

  const conversations = useMemo(
    () => (selected ? conversationsByChild[selected.id] || [] : []),
    [conversationsByChild, selected]
  );

  const unreadMessagesCount = useMemo(
    () => conversations.filter((c) => c.nonLu).length,
    [conversations]
  );

  const circulaires = useMemo(
    () => (selected ? circulairesByChild[selected.id] || [] : []),
    [circulairesByChild, selected]
  );

  const unreadCirculairesCount = useMemo(
    () => circulaires.filter((c) => !c.lu).length,
    [circulaires]
  );

  const totalMessagerieUnread = unreadMessagesCount + unreadCirculairesCount;

  const activeConversation = useMemo(() => {
    if (!conversations.length) return null;
    return conversations.find((c) => c.id === activeConvId) || conversations[0];
  }, [conversations, activeConvId]);

  const totalAlerts =
    absencesAJustifier.length + autorisationsASigner.length + totalMessagerieUnread;

  // --- Export Bulletin PDF (impression navigateur → Enregistrer en PDF) ---
  function handleDownloadBulletinPDF(bulletin) {
    if (!selected) return;

    const rowsHtml =
      matieresStats.length > 0
        ? matieresStats
            .map(
              (m) => `
                <tr>
                  <td><strong>${escapeHtml(m.matiere)}</strong></td>
                  <td>${m.count}</td>
                  <td><strong>${escapeHtml(formatMoyenne(m.moyenne))}</strong></td>
                </tr>`
            )
            .join('')
        : `<tr><td colspan="3" style="text-align:center;color:#64748b;">Aucune note publiée sur cette période.</td></tr>`;

    const html = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Bulletin ${escapeHtml(bulletin.periode)} - ${escapeHtml(selected.prenom)} ${escapeHtml(selected.nom)}</title>
  <style>
    body { font-family: Inter, Arial, sans-serif; color: #0f172a; margin: 32px; line-height: 1.5; }
    .header { background: #1e3a8a; color: #ffffff; padding: 20px 24px; border-radius: 10px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { margin: 0; font-size: 20px; }
    .header p { margin: 4px 0 0; font-size: 13px; color: #dbeafe; }
    .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 20px 0; padding: 14px; border: 1px solid #e2e8f0; border-radius: 8px; background: #f8fafc; font-size: 13px; }
    .meta strong { display: block; color: #1e3a8a; font-size: 11px; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13.5px; }
    th { background: #eff6ff; color: #1e3a8a; text-align: left; padding: 10px 12px; border-bottom: 2px solid #bfdbfe; }
    td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
    .summary { margin-top: 20px; padding: 16px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 8px; }
    .summary p { margin: 4px 0; font-size: 13.5px; }
    .footer { margin-top: 28px; font-size: 11.5px; color: #64748b; display: flex; justify-content: space-between; border-top: 1px solid #e2e8f0; padding-top: 12px; }
    @media print { body { margin: 16px; } .header { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>ÉduConnect — Bulletin Scolaire</h1>
      <p>${escapeHtml(bulletin.periode)} · Année scolaire ${escapeHtml(bulletin.annee)}</p>
    </div>
    <div style="text-align:right;font-size:13px;">
      <strong>Moyenne générale</strong><br />
      <span style="font-size:18px;font-weight:700;">${escapeHtml(formatMoyenne(moyenneGenerale))}</span>
    </div>
  </div>

  <div class="meta">
    <div><strong>Élève</strong>${escapeHtml(selected.prenom)} ${escapeHtml(selected.nom)}</div>
    <div><strong>Classe</strong>${escapeHtml(selected.classe || 'Non renseignée')}</div>
    <div><strong>Matricule</strong>${escapeHtml(selected.matricule || '—')}</div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Matière</th>
        <th>Évaluations</th>
        <th>Moyenne</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <div class="summary">
    <p><strong>Appréciation du conseil de classe :</strong> ${escapeHtml(bulletin.appreciation_generale)}</p>
    ${bulletin.mention ? `<p><strong>Mention :</strong> ${escapeHtml(bulletin.mention)}</p>` : ''}
  </div>

  <div class="footer">
    <span>Document généré depuis l’Espace Parent ÉduConnect</span>
    <span>Édité le ${escapeHtml(formatDate(new Date().toISOString(), true))}</span>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=880,height=720');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
      toast.success(`Bulletin ${bulletin.periode} prêt pour l’enregistrement PDF.`);
    } else {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bulletin-${selected.prenom}-${bulletin.periode.toLowerCase().replace(/\s+/g, '-')}.html`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Bulletin téléchargé (ouvrez-le pour imprimer en PDF).');
    }
  }

  // --- Actions réelles (Backend) ---
  function handleJustifFileChange(absenceId, e) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_JUSTIF_TYPES.includes(file.type)) {
      toast.error('Format non supporté. Utilisez un fichier PDF, JPG, PNG ou WebP.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_JUSTIF_FILE_SIZE) {
      toast.error('Le fichier dépasse la taille maximale autorisée (5 Mo).');
      e.target.value = '';
      return;
    }

    setJustifFiles((prev) => ({ ...prev, [absenceId]: file }));
  }

  function clearJustifFile(absenceId) {
    setJustifFiles((prev) => {
      const next = { ...prev };
      delete next[absenceId];
      return next;
    });
  }

  async function handleJustifier(e, absenceId) {
    e.preventDefault();
    const motif = (motifs[absenceId] || '').trim();
    const file = justifFiles[absenceId] || null;

    if (!motif) {
      toast.error('Veuillez saisir un motif de justification.');
      return;
    }

    setSubmittingId(absenceId);
    try {
      let res;
      if (file) {
        const formData = new FormData();
        formData.append('motif_justification', motif);
        formData.append('justificatif', file);
        res = await api.post(
          `/parent/eleves/${selectedId}/absences/${absenceId}/justifier`,
          formData,
          { headers: { 'Content-Type': 'multipart/form-data' } }
        );
      } else {
        res = await api.post(
          `/parent/eleves/${selectedId}/absences/${absenceId}/justifier`,
          { motif_justification: motif }
        );
      }

      const updated = file
        ? { ...res.data, piece_jointe_nom: res.data.piece_jointe_nom || file.name }
        : res.data;

      setAbsences((prev) =>
        prev.map((a) => (a.id === absenceId ? updated : a))
      );
      setMotifs((prev) => ({ ...prev, [absenceId]: '' }));
      clearJustifFile(absenceId);
      toast.success(
        file
          ? 'Justificatif et certificat envoyés à la vie scolaire.'
          : 'Justificatif envoyé à la vie scolaire.'
      );
    } catch (err) {
      const status = err.response?.status;
      const msg =
        err.response?.data?.error ||
        'Impossible d’envoyer la justification pour le moment.';
      if (status === 403) {
        setJustifyForbidden(true);
      }
      toast.error(msg);
    } finally {
      setSubmittingId(null);
    }
  }

  // --- Actions locales (Autorisations, Messagerie & Circulaires en attente d'API) ---
  function openSignModal(autorisation, decision) {
    lastFocusRef.current = document.activeElement;
    setSignTarget(autorisation);
    setSignDecision(decision);
    setSignConsent(false);
  }

  function closeSignModal() {
    setSignTarget(null);
    setSignConsent(false);
    requestAnimationFrame(() => {
      lastFocusRef.current?.focus?.();
    });
  }

  function confirmSignDecision(e) {
    e.preventDefault();
    if (!signTarget || !selected || !signConsent) return;

    const nowIso = new Date().toISOString();
    setAutorisationsByChild((prev) => ({
      ...prev,
      [selected.id]: (prev[selected.id] || []).map((item) =>
        item.id === signTarget.id
          ? { ...item, statut: signDecision, date_decision: nowIso }
          : item
      ),
    }));

    toast.success(
      signDecision === 'signee'
        ? 'Autorisation signée (mode aperçu local).'
        : 'Refus enregistré (mode aperçu local).'
    );
    closeSignModal();
  }

  function selectConversation(convId) {
    setActiveConvId(convId);
    setComposeOpen(false);
    if (!selected) return;
    setConversationsByChild((prev) => ({
      ...prev,
      [selected.id]: (prev[selected.id] || []).map((c) =>
        c.id === convId ? { ...c, nonLu: false } : c
      ),
    }));
  }

  function handleReplySubmit(e) {
    e.preventDefault();
    const texte = replyText.trim();
    if (!texte || !activeConversation || !selected) return;

    const msg = {
      id: `m-${Date.now()}`,
      expediteur: 'parent',
      auteur: `${prenom} ${nom}`.trim() || 'Parent',
      date: new Date().toISOString(),
      contenu: texte,
    };

    setConversationsByChild((prev) => ({
      ...prev,
      [selected.id]: (prev[selected.id] || []).map((c) =>
        c.id === activeConversation.id
          ? { ...c, nonLu: false, messages: [...c.messages, msg] }
          : c
      ),
    }));
    setReplyText('');
    toast.success('Réponse ajoutée (mode aperçu local).');
  }

  function handleNewMessageSubmit(e) {
    e.preventDefault();
    const objet = newMsgSubject.trim();
    const contenu = newMsgBody.trim();
    if (!objet || !contenu || !selected) {
      toast.error('Veuillez renseigner l’objet et le message.');
      return;
    }

    const newConv = {
      id: `conv-${Date.now()}`,
      destinataire: newMsgRecipient,
      service: `Concernant ${selected.prenom} ${selected.nom}`,
      objet,
      nonLu: false,
      messages: [
        {
          id: `m-${Date.now()}`,
          expediteur: 'parent',
          auteur: `${prenom} ${nom}`.trim() || 'Parent',
          date: new Date().toISOString(),
          contenu,
        },
      ],
    };

    setConversationsByChild((prev) => ({
      ...prev,
      [selected.id]: [newConv, ...(prev[selected.id] || [])],
    }));
    setActiveConvId(newConv.id);
    setComposeOpen(false);
    setNewMsgSubject('');
    setNewMsgBody('');
    toast.success('Message envoyé (mode aperçu local).');
  }

  function handleAcknowledgeCirculaire(circulaireId) {
    if (!selected) return;
    const nowIso = new Date().toISOString();
    setCirculairesByChild((prev) => ({
      ...prev,
      [selected.id]: (prev[selected.id] || []).map((c) =>
        c.id === circulaireId
          ? { ...c, lu: true, date_accuse_lecture: nowIso }
          : c
      ),
    }));
    toast.success('Accusé de lecture enregistré (mode aperçu local).');
  }

  function goToAbsencesToJustify() {
    setVieScolaireSubTab('absences');
    setAbsenceFilter('a_justifier');
    setTab('vie_scolaire');
  }

  const navItems = [
    {
      id: 'dashboard',
      label: 'Tableau de bord',
      shortLabel: 'Accueil',
      icon: FaHome,
      badge: 0,
    },
    {
      id: 'notes',
      label: 'Notes & Bulletins',
      shortLabel: 'Notes',
      icon: FaClipboardList,
      badge: 0,
    },
    {
      id: 'agenda',
      label: 'Agenda & Devoirs',
      shortLabel: 'Agenda',
      icon: FaCalendarAlt,
      badge: 0,
    },
    {
      id: 'vie_scolaire',
      label: 'Vie scolaire',
      shortLabel: 'Vie scol.',
      icon: FaCalendarCheck,
      badge: absencesAJustifier.length,
    },
    {
      id: 'autorisations',
      label: 'Autorisations',
      shortLabel: 'Signer',
      icon: FaFileSignature,
      badge: autorisationsASigner.length,
    },
    {
      id: 'messagerie',
      label: 'Messagerie École',
      shortLabel: 'Messages',
      icon: FaEnvelope,
      badge: totalMessagerieUnread,
    },
  ];

  const currentNav = navItems.find((item) => item.id === tab) || navItems[0];
  const fullParentName = `${prenom} ${nom}`.trim() || 'Responsable légal';

  return (
    <div className="p-shell">
      <a href="#contenu-parent" className="p-skip-link">
        Aller au contenu principal
      </a>

      {/* NAVIGATION LATÉRALE DESKTOP */}
      <aside className="p-sidebar" aria-label="Espace Parent">
        <div className="p-sidebar__top">
          <div className="p-brand">
            <div className="p-brand__mark" aria-hidden="true">
              <FaGraduationCap />
            </div>
            <div>
              <p className="p-brand__name">ÉduConnect</p>
              <p className="p-brand__role">Espace Parent</p>
            </div>
          </div>

          <ChildSelector
            childrenList={children}
            selected={selected}
            selectedId={selectedId}
            onSelect={setSelectedId}
            idPrefix="desktop"
          />

          <nav className="p-nav" aria-label="Navigation principale">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`p-nav__item ${active ? 'is-active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setTab(item.id)}
                >
                  <Icon className="p-nav__icon" aria-hidden="true" />
                  <span className="p-nav__label">{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className="p-nav__badge"
                      aria-label={`${item.badge} élément${item.badge > 1 ? 's' : ''} en attente`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-sidebar__footer">
          <div className="p-profile">
            <span className="p-avatar p-avatar--navy" aria-hidden="true">
              {getInitials(prenom, nom)}
            </span>
            <div className="p-profile__info">
              <p className="p-profile__name">{fullParentName}</p>
              <p className="p-profile__sub">Responsable légal</p>
            </div>
          </div>
        </div>
      </aside>

      {/* COLONNE PRINCIPALE */}
      <div className="p-workspace">
        <header className="p-topbar">
          {/* Identité & sélecteur enfant sur mobile */}
          <div className="p-topbar__mobile-left">
            <div className="p-brand__mark p-brand__mark--sm" aria-hidden="true">
              <FaGraduationCap />
            </div>
            <ChildSelector
              childrenList={children}
              selected={selected}
              selectedId={selectedId}
              onSelect={setSelectedId}
              compact
              idPrefix="mobile"
            />
          </div>

          {/* Titre de page desktop */}
          <div className="p-topbar__heading">
            <h1 className="p-topbar__title">{currentNav.label}</h1>
            {selected && (
              <p className="p-topbar__sub">
                Suivi de <strong>{selected.prenom} {selected.nom}</strong>
                {selected.classe ? ` · ${selected.classe}` : ''}
                {selected.matricule ? ` · Matricule ${selected.matricule}` : ''}
              </p>
            )}
          </div>

          {/* Actions rapides */}
          <div className="p-topbar__actions">
            {absencesAJustifier.length > 0 && tab !== 'vie_scolaire' && (
              <button
                type="button"
                className="p-btn p-btn--teal p-topbar__cta"
                onClick={goToAbsencesToJustify}
              >
                <FaCalendarCheck aria-hidden="true" />
                <span>Justifier ({absencesAJustifier.length})</span>
              </button>
            )}

            {/* Notifications fonctionnelles */}
            <div className="p-notif-wrap" ref={notifRef}>
              <button
                type="button"
                className="p-icon-btn"
                aria-label={
                  totalAlerts > 0
                    ? `Notifications : ${totalAlerts} action${totalAlerts > 1 ? 's' : ''} en attente`
                    : 'Notifications : aucune action en attente'
                }
                aria-expanded={notifOpen}
                aria-controls="p-notif-panel"
                onClick={() => setNotifOpen((o) => !o)}
              >
                <FaBell aria-hidden="true" />
                {totalAlerts > 0 && (
                  <span className="p-icon-btn__badge" aria-hidden="true">
                    {totalAlerts > 9 ? '9+' : totalAlerts}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  id="p-notif-panel"
                  className="p-notif-panel"
                  role="region"
                  aria-label="Centre de notifications"
                >
                  <div className="p-notif-panel__head">
                    <h2>Actions en attente</h2>
                    <button
                      type="button"
                      className="p-icon-btn p-icon-btn--sm"
                      aria-label="Fermer les notifications"
                      onClick={() => setNotifOpen(false)}
                    >
                      <FaTimes aria-hidden="true" />
                    </button>
                  </div>

                  {totalAlerts === 0 ? (
                    <p className="p-notif-panel__empty">
                      Tout est à jour pour {selected?.prenom || 'cet enfant'}.
                    </p>
                  ) : (
                    <ul className="p-notif-list">
                      {absencesAJustifier.map((a) => (
                        <li key={`notif-abs-${a.id}`}>
                          <button
                            type="button"
                            className="p-notif-item"
                            onClick={() => {
                              goToAbsencesToJustify();
                              setNotifOpen(false);
                            }}
                          >
                            <FaExclamationCircle
                              className="p-notif-item__icon is-danger"
                              aria-hidden="true"
                            />
                            <span>
                              <strong>
                                {a.type === 'retard' ? 'Retard' : 'Absence'} du{' '}
                                {formatDate(a.date_absence)}
                              </strong>
                              <small>
                                {STATUT_LABELS[a.statut_justification]} — cliquer pour justifier
                              </small>
                            </span>
                          </button>
                        </li>
                      ))}

                      {autorisationsASigner.map((auth) => (
                        <li key={`notif-auth-${auth.id}`}>
                          <button
                            type="button"
                            className="p-notif-item"
                            onClick={() => {
                              setTab('autorisations');
                              setNotifOpen(false);
                            }}
                          >
                            <FaFileSignature
                              className="p-notif-item__icon is-warning"
                              aria-hidden="true"
                            />
                            <span>
                              <strong>{auth.titre}</strong>
                              <small>
                                Autorisation à signer avant le {formatDate(auth.date_limite)}
                              </small>
                            </span>
                          </button>
                        </li>
                      ))}

                      {conversations
                        .filter((c) => c.nonLu)
                        .map((conv) => (
                          <li key={`notif-msg-${conv.id}`}>
                            <button
                              type="button"
                              className="p-notif-item"
                              onClick={() => {
                                selectConversation(conv.id);
                                setMsgSubTab('echanges');
                                setTab('messagerie');
                                setNotifOpen(false);
                              }}
                            >
                              <FaEnvelope
                                className="p-notif-item__icon is-info"
                                aria-hidden="true"
                              />
                              <span>
                                <strong>{conv.objet}</strong>
                                <small>Nouveau message · {conv.destinataire}</small>
                              </span>
                            </button>
                          </li>
                        ))}

                      {circulaires
                        .filter((c) => !c.lu)
                        .map((circ) => (
                          <li key={`notif-circ-${circ.id}`}>
                            <button
                              type="button"
                              className="p-notif-item"
                              onClick={() => {
                                setMsgSubTab('circulaires');
                                setTab('messagerie');
                                setNotifOpen(false);
                              }}
                            >
                              <FaBullhorn
                                className={`p-notif-item__icon ${
                                  circ.urgente ? 'is-danger' : 'is-info'
                                }`}
                                aria-hidden="true"
                              />
                              <span>
                                <strong>{circ.titre}</strong>
                                <small>
                                  Circulaire · Accusé de lecture attendu ({circ.emetteur})
                                </small>
                              </span>
                            </button>
                          </li>
                        ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Bouton Déconnexion unique (texte + icône sur desktop, icône seule sur mobile) */}
            <button
              type="button"
              className="p-btn p-btn--ghost-danger p-btn--sm"
              aria-label="Se déconnecter"
              title="Se déconnecter"
              onClick={onLogout}
            >
              <FaSignOutAlt aria-hidden="true" />
              <span className="p-topbar__cta">Déconnexion</span>
            </button>
          </div>
        </header>

        <main id="contenu-parent" className="p-content" aria-live="polite">
          {/* ÉTATS GLOBAUX : CHARGEMENT / ERREUR / AUCUN ENFANT */}
          {loadingChildren ? (
            <div className="p-state-card" role="status">
              <div className="p-spinner" aria-hidden="true" />
              <p>Chargement de votre espace parent…</p>
            </div>
          ) : childrenError ? (
            <div className="p-state-card p-state-card--error" role="alert">
              <FaExclamationCircle className="p-state-card__icon" aria-hidden="true" />
              <h2>Connexion au serveur interrompue</h2>
              <p>{childrenError}</p>
              <button type="button" className="p-btn p-btn--navy" onClick={loadChildren}>
                <FaRedo aria-hidden="true" /> Réessayer
              </button>
            </div>
          ) : !selected ? (
            <div className="p-state-card">
              <FaUsers className="p-state-card__icon" aria-hidden="true" />
              <h2>Aucun enfant rattaché</h2>
              <p>
                Votre compte est actif, mais aucun élève n’y est encore associé. Contactez le secrétariat de votre établissement.
              </p>
            </div>
          ) : loadingData ? (
            <div
              className="p-skeleton-stack"
              role="status"
              aria-label="Chargement des données de l'enfant"
            >
              <div className="p-skeleton p-skeleton--banner" />
              <div className="p-kpi-grid">
                <div className="p-skeleton p-skeleton--kpi" />
                <div className="p-skeleton p-skeleton--kpi" />
                <div className="p-skeleton p-skeleton--kpi" />
                <div className="p-skeleton p-skeleton--kpi" />
              </div>
              <div className="p-skeleton p-skeleton--card" />
            </div>
          ) : dataError ? (
            <div className="p-state-card p-state-card--error" role="alert">
              <FaExclamationCircle className="p-state-card__icon" aria-hidden="true" />
              <h2>Données indisponibles</h2>
              <p>{dataError}</p>
              <button
                type="button"
                className="p-btn p-btn--navy"
                onClick={() => loadChildDetails(selected.id)}
              >
                <FaRedo aria-hidden="true" /> Recharger
              </button>
            </div>
          ) : (
            <>
              {/* ================= VUE 1 : TABLEAU DE BORD ================= */}
              {tab === 'dashboard' && (
                <div className="p-stack">
                  <section className="p-summary-bar" aria-label="Synthèse de l'élève">
                    <div className="p-summary-bar__identity">
                      <span className="p-avatar p-avatar--lg" aria-hidden="true">
                        {getInitials(selected.prenom, selected.nom)}
                      </span>
                      <div>
                        <p className="p-summary-bar__eyebrow">Bonjour {fullParentName}</p>
                        <h2 className="p-summary-bar__name">
                          {selected.prenom} {selected.nom}
                        </h2>
                        <p className="p-summary-bar__meta">
                          {selected.classe || 'Classe non renseignée'}
                          {selected.matricule ? ` · Matricule ${selected.matricule}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="p-summary-bar__actions">
                      {absencesAJustifier.length > 0 ? (
                        <button
                          type="button"
                          className="p-btn p-btn--teal"
                          onClick={goToAbsencesToJustify}
                        >
                          <FaCalendarCheck aria-hidden="true" />
                          <span>
                            Justifier {absencesAJustifier.length} absence
                            {absencesAJustifier.length > 1 ? 's' : ''}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="p-btn p-btn--secondary"
                          onClick={() => setTab('notes')}
                        >
                          <FaClipboardList aria-hidden="true" />
                          <span>Notes & Bulletins</span>
                        </button>
                      )}
                    </div>
                  </section>

                  {/* 4 Indicateurs clés factuels */}
                  <section className="p-kpi-grid" aria-label="Indicateurs clés">
                    <button
                      type="button"
                      className="p-kpi"
                      onClick={() => setTab('notes')}
                    >
                      <span className="p-kpi__icon p-kpi__icon--navy" aria-hidden="true">
                        <FaGraduationCap />
                      </span>
                      <span className="p-kpi__body">
                        <span className="p-kpi__label">Moyenne générale</span>
                        <span className="p-kpi__value">
                          {formatMoyenne(moyenneGenerale)}
                        </span>
                        <span className="p-kpi__hint">
                          Sur {notes.length} note{notes.length > 1 ? 's' : ''} publiée{notes.length > 1 ? 's' : ''}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className="p-kpi"
                      onClick={() => {
                        setVieScolaireSubTab('absences');
                        setAbsenceFilter(
                          absencesAJustifier.length > 0 ? 'a_justifier' : 'all'
                        );
                        setTab('vie_scolaire');
                      }}
                    >
                      <span
                        className={`p-kpi__icon ${
                          absencesAJustifier.length > 0
                            ? 'p-kpi__icon--danger'
                            : 'p-kpi__icon--success'
                        }`}
                        aria-hidden="true"
                      >
                        <FaCalendarCheck />
                      </span>
                      <span className="p-kpi__body">
                        <span className="p-kpi__label">Absences à justifier</span>
                        <span className="p-kpi__value">{absencesAJustifier.length}</span>
                        <span className="p-kpi__hint">
                          {absences.length} événement{absences.length > 1 ? 's' : ''} au total
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className="p-kpi"
                      onClick={() => {
                        setAgendaSubTab('devoirs');
                        setTab('agenda');
                      }}
                    >
                      <span className="p-kpi__icon p-kpi__icon--accent" aria-hidden="true">
                        <FaBook />
                      </span>
                      <span className="p-kpi__body">
                        <span className="p-kpi__label">Prochains devoirs</span>
                        <span className="p-kpi__value">{devoirs.length}</span>
                        <span className="p-kpi__hint">
                          {devoirs.length > 0
                            ? `Prochain : ${formatDate(devoirs[0].date_echeance)}`
                            : 'Aucun devoir'}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      className="p-kpi"
                      onClick={() => setTab('autorisations')}
                    >
                      <span
                        className={`p-kpi__icon ${
                          autorisationsASigner.length > 0
                            ? 'p-kpi__icon--warning'
                            : 'p-kpi__icon--success'
                        }`}
                        aria-hidden="true"
                      >
                        <FaFileSignature />
                      </span>
                      <span className="p-kpi__body">
                        <span className="p-kpi__label">Autorisations à signer</span>
                        <span className="p-kpi__value">
                          {autorisationsASigner.length}
                        </span>
                        <span className="p-kpi__hint">
                          {autorisationsASigner.length > 0
                            ? 'Signature attendue'
                            : 'Toutes signées'}
                        </span>
                      </span>
                    </button>
                  </section>

                  {/* Grille principale 2 colonnes : Notes + Actions */}
                  <div className="p-dashboard-grid">
                    <section className="p-card" aria-labelledby="dash-notes-title">
                      <div className="p-card__head">
                        <h2 id="dash-notes-title" className="p-card__title">
                          <FaClipboardList aria-hidden="true" /> Dernières évaluations
                        </h2>
                        <button
                          type="button"
                          className="p-link-btn"
                          onClick={() => setTab('notes')}
                        >
                          Notes & Bulletins ({notes.length})
                        </button>
                      </div>

                      {notes.length === 0 ? (
                        <p className="p-empty-inline">
                          Aucune note n’a encore été publiée pour {selected.prenom}.
                        </p>
                      ) : (
                        <ul className="p-feed">
                          {notes.slice(0, 4).map((n, idx) => (
                            <li
                              key={`${n.matiere}-${n.date_evaluation}-${idx}`}
                              className="p-feed__item"
                            >
                              <div className="p-feed__main">
                                <div className="p-feed__meta-row">
                                  <span className="p-subject-tag">{n.matiere}</span>
                                  <time className="p-date">{formatDate(n.date_evaluation)}</time>
                                </div>
                                <p className="p-feed__desc">
                                  {n.appreciation || 'Aucune appréciation renseignée.'}
                                </p>
                              </div>
                              <div className="p-score-chip">
                                {formatScore(n.valeur, n.bareme)}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    <section className="p-card" aria-labelledby="dash-actions-title">
                      <div className="p-card__head">
                        <h2 id="dash-actions-title" className="p-card__title">
                          <FaExclamationCircle aria-hidden="true" /> Actions prioritaires
                        </h2>
                        <button
                          type="button"
                          className="p-link-btn"
                          onClick={() => {
                            setVieScolaireSubTab('absences');
                            setTab('vie_scolaire');
                          }}
                        >
                          Vie scolaire
                        </button>
                      </div>

                      {absencesAJustifier.length === 0 &&
                      autorisationsASigner.length === 0 ? (
                        <div className="p-all-clear">
                          <FaCheckCircle aria-hidden="true" />
                          <p>Aucune démarche urgente en attente pour {selected.prenom}.</p>
                        </div>
                      ) : (
                        <ul className="p-action-list">
                          {absencesAJustifier.slice(0, 3).map((a) => (
                            <li key={`dash-abs-${a.id}`} className="p-action-row">
                              <div>
                                <div className="p-feed__meta-row">
                                  <StatusBadge
                                    variant={STATUT_VARIANT[a.statut_justification] || 'neutral'}
                                    icon={FaExclamationCircle}
                                  >
                                    {STATUT_LABELS[a.statut_justification] || a.statut_justification}
                                  </StatusBadge>
                                  <span className="p-date">{formatDate(a.date_absence)}</span>
                                </div>
                                <p className="p-action-row__title">
                                  {a.type === 'retard' ? 'Retard' : 'Absence'}
                                  {a.duree_minutes ? ` (${a.duree_minutes} min)` : ''}
                                  {a.creneau ? ` · ${a.creneau}` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                className="p-btn p-btn--teal p-btn--sm"
                                onClick={goToAbsencesToJustify}
                              >
                                Justifier
                              </button>
                            </li>
                          ))}

                          {autorisationsASigner.slice(0, 2).map((auth) => (
                            <li key={`dash-auth-${auth.id}`} className="p-action-row">
                              <div>
                                <div className="p-feed__meta-row">
                                  <StatusBadge variant="warning" icon={FaFileSignature}>
                                    À signer
                                  </StatusBadge>
                                  <span className="p-date">
                                    Avant le {formatDate(auth.date_limite)}
                                  </span>
                                </div>
                                <p className="p-action-row__title">{auth.titre}</p>
                              </div>
                              <button
                                type="button"
                                className="p-btn p-btn--navy p-btn--sm"
                                onClick={() => setTab('autorisations')}
                              >
                                Examiner
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  </div>

                  {/* Grille secondaire : Emploi du temps du jour + Prochains devoirs */}
                  <div className="p-dashboard-grid">
                    <section className="p-card" aria-labelledby="dash-edt-title">
                      <div className="p-card__head">
                        <h2 id="dash-edt-title" className="p-card__title">
                          <FaCalendarAlt aria-hidden="true" /> Emploi du temps ({todayDay})
                        </h2>
                        <button
                          type="button"
                          className="p-link-btn"
                          onClick={() => {
                            setAgendaSubTab('edt');
                            setTab('agenda');
                          }}
                        >
                          Voir la semaine
                        </button>
                      </div>

                      {todaySchedule.length === 0 ? (
                        <p className="p-empty-inline">
                          Aucun cours prévu ce jour pour {selected.prenom}.
                        </p>
                      ) : (
                        <ul className="p-feed">
                          {todaySchedule.map((slot) => (
                            <li key={slot.id} className="p-feed__item">
                              <div>
                                <div className="p-feed__meta-row">
                                  <span className="p-subject-tag">{slot.matiere}</span>
                                  <span className="p-date">
                                    {slot.heure_debut} – {slot.heure_fin}
                                  </span>
                                  {slot.statut !== 'normal' && (
                                    <StatusBadge
                                      variant={EDT_STATUT_VARIANT[slot.statut]}
                                      icon={FaExclamationTriangle}
                                    >
                                      {EDT_STATUT_LABELS[slot.statut]}
                                    </StatusBadge>
                                  )}
                                </div>
                                <p className="p-feed__desc">
                                  {slot.enseignant} · {slot.salle}
                                  {slot.note_changement ? ` — ${slot.note_changement}` : ''}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>

                    <section className="p-card" aria-labelledby="dash-devoirs-title">
                      <div className="p-card__head">
                        <h2 id="dash-devoirs-title" className="p-card__title">
                          <FaBook aria-hidden="true" /> Prochains devoirs
                        </h2>
                        <button
                          type="button"
                          className="p-link-btn"
                          onClick={() => {
                            setAgendaSubTab('devoirs');
                            setTab('agenda');
                          }}
                        >
                          Tout voir ({devoirs.length})
                        </button>
                      </div>

                      {devoirs.length === 0 ? (
                        <p className="p-empty-inline">Aucun devoir à venir.</p>
                      ) : (
                        <ul className="p-action-list">
                          {devoirs.slice(0, 3).map((dev) => {
                            const dl = getDeadlineBadge(dev.date_echeance);
                            return (
                              <li key={dev.id} className="p-feed__item">
                                <div>
                                  <div className="p-feed__meta-row">
                                    <span className="p-subject-tag">{dev.matiere}</span>
                                    <StatusBadge variant={dl.variant} icon={FaClock}>
                                      {dl.label}
                                    </StatusBadge>
                                  </div>
                                  <p className="p-action-row__title">{dev.titre}</p>
                                  <p className="p-feed__desc">
                                    Pour le {formatDate(dev.date_echeance)}
                                  </p>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  </div>
                </div>
              )}

              {/* ================= VUE 2 : NOTES & BULLETINS PDF ================= */}
              {tab === 'notes' && (
                <div className="p-stack">
                  {/* Synthèse moyennes par matière */}
                  {matieresStats.length > 0 && (
                    <section className="p-card" aria-label="Moyennes par matière">
                      <div className="p-card__head">
                        <h2 className="p-card__title">
                          <FaGraduationCap aria-hidden="true" /> Moyennes par matière
                        </h2>
                        <span className="p-moyenne-pill">
                          Moyenne générale : <strong>{formatMoyenne(moyenneGenerale)}</strong>
                        </span>
                      </div>

                      <div className="p-subject-grid">
                        {matieresStats.map((m) => {
                          const isSelected = matiereFilter === m.matiere;
                          return (
                            <button
                              key={m.matiere}
                              type="button"
                              className={`p-subject-card ${isSelected ? 'is-selected' : ''}`}
                              aria-pressed={isSelected}
                              onClick={() =>
                                setMatiereFilter((prev) =>
                                  prev === m.matiere ? 'all' : m.matiere
                                )
                              }
                            >
                              <span className="p-subject-card__name">{m.matiere}</span>
                              <span className="p-subject-card__avg">
                                {formatMoyenne(m.moyenne)}
                              </span>
                              <span className="p-subject-card__count">
                                {m.count} évaluation{m.count > 1 ? 's' : ''}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Liste détaillée des notes */}
                  <section className="p-card" aria-labelledby="notes-list-title">
                    <div className="p-card__head p-card__head--wrap">
                      <h2 id="notes-list-title" className="p-card__title">
                        <FaClipboardList aria-hidden="true" /> Relevé détaillé
                        {matiereFilter !== 'all' ? ` — ${matiereFilter}` : ''}
                      </h2>

                      {matieresStats.length > 1 && (
                        <div className="p-inline-filter">
                          <label htmlFor="notes-subject-filter" className="p-inline-filter__label">
                            Matière
                          </label>
                          <select
                            id="notes-subject-filter"
                            className="p-select"
                            value={matiereFilter}
                            onChange={(e) => setMatiereFilter(e.target.value)}
                          >
                            <option value="all">Toutes ({notes.length})</option>
                            {matieresStats.map((m) => (
                              <option key={m.matiere} value={m.matiere}>
                                {m.matiere} ({m.count})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {filteredNotes.length === 0 ? (
                      <p className="p-empty-inline">
                        Aucune note publiée pour cette sélection.
                      </p>
                    ) : (
                      <div className="p-table-wrap">
                        <table className="p-table">
                          <caption className="p-sr-only">
                            Relevé de notes publiées de {selected.prenom} {selected.nom}
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Matière</th>
                              <th scope="col">Date</th>
                              <th scope="col">Note</th>
                              <th scope="col">Appréciation</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredNotes.map((n, idx) => (
                              <tr key={`${n.matiere}-${n.date_evaluation}-${idx}`}>
                                <td data-label="Matière">
                                  <strong>{n.matiere}</strong>
                                </td>
                                <td data-label="Date">
                                  {formatDate(n.date_evaluation)}
                                </td>
                                <td data-label="Note">
                                  <span className="p-score-chip p-score-chip--sm">
                                    {formatScore(n.valeur, n.bareme)}
                                  </span>
                                </td>
                                <td data-label="Appréciation" className="p-table__desc">
                                  {n.appreciation || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* Bulletins PDF par période */}
                  <section className="p-card" aria-labelledby="bulletins-title">
                    <div className="p-card__head p-card__head--wrap">
                      <div>
                        <h2 id="bulletins-title" className="p-card__title">
                          <FaFilePdf aria-hidden="true" /> Bulletins scolaires (PDF)
                        </h2>
                        <p className="p-card__sub">
                          Téléchargez ou imprimez les bulletins périodiques de {selected.prenom} {selected.nom}.
                        </p>
                      </div>
                    </div>

                    <div className="p-auth-grid">
                      {bulletins.map((bul) => (
                        <article key={bul.id} className="p-auth-card">
                          <div className="p-auth-card__head">
                            <span className="p-subject-tag">{bul.annee}</span>
                            <StatusBadge
                              variant={bul.statut === 'valide' ? 'success' : 'warning'}
                              icon={bul.statut === 'valide' ? FaCheckCircle : FaClock}
                            >
                              {bul.statut === 'valide' ? 'Validé' : 'Période en cours'}
                            </StatusBadge>
                          </div>

                          <h3 className="p-auth-card__title">{bul.periode}</h3>
                          <p className="p-auth-card__desc">{bul.appreciation_generale}</p>

                          <dl className="p-auth-meta">
                            <div>
                              <dt>Moyenne</dt>
                              <dd>{formatMoyenne(moyenneGenerale)}</dd>
                            </div>
                            {bul.mention && (
                              <div>
                                <dt>Mention</dt>
                                <dd>{bul.mention}</dd>
                              </div>
                            )}
                            {bul.date_publication && (
                              <div>
                                <dt>Publié le</dt>
                                <dd>{formatDate(bul.date_publication)}</dd>
                              </div>
                            )}
                          </dl>

                          <div className="p-auth-card__actions">
                            <button
                              type="button"
                              className="p-btn p-btn--navy p-btn--sm"
                              onClick={() => handleDownloadBulletinPDF(bul)}
                            >
                              <FaDownload aria-hidden="true" />
                              <span>Télécharger en PDF</span>
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                </div>
              )}

              {/* ================= VUE 3 : AGENDA & DEVOIRS ================= */}
              {tab === 'agenda' && (
                <div className="p-stack">
                  <div className="p-banner p-banner--info" role="status">
                    <FaInfoCircle aria-hidden="true" />
                    <p>
                      <strong>Aperçu local :</strong> l’emploi du temps et les devoirs présentés ici utilisent des données de démonstration en attendant l’activation des routes API dédiées.
                    </p>
                  </div>

                  {/* Sous-navigation Emploi du temps / Devoirs */}
                  <div className="p-subtabs" role="tablist" aria-label="Sections de l'agenda">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={agendaSubTab === 'edt'}
                      className={`p-subtab ${agendaSubTab === 'edt' ? 'is-active' : ''}`}
                      onClick={() => setAgendaSubTab('edt')}
                    >
                      <FaCalendarAlt aria-hidden="true" />
                      <span>Emploi du temps</span>
                      {edtChangements.length > 0 && (
                        <span className="p-count-chip">{edtChangements.length}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={agendaSubTab === 'devoirs'}
                      className={`p-subtab ${agendaSubTab === 'devoirs' ? 'is-active' : ''}`}
                      onClick={() => setAgendaSubTab('devoirs')}
                    >
                      <FaBook aria-hidden="true" />
                      <span>Devoirs & Échéances</span>
                      <span className="p-count-chip">{devoirs.length}</span>
                    </button>
                  </div>

                  {/* Sous-vue A : Emploi du temps (grille matricielle style officiel EDT-M1) */}
                  {agendaSubTab === 'edt' && (
                    <section className="p-card" aria-labelledby="edt-title">
                      <div className="p-edt-sheet-head">
                        <div>
                          <p className="p-edt-sheet-head__kicker">
                            ÉduConnect · Année scolaire 2026/2027
                          </p>
                          <h2 id="edt-title" className="p-card__title">
                            <FaCalendarAlt aria-hidden="true" /> Emploi du temps —{' '}
                            {selected.classe || `${selected.prenom} ${selected.nom}`}
                          </h2>
                          <p className="p-card__sub">
                            Élève : {selected.prenom} {selected.nom}
                          </p>
                        </div>

                        <div className="p-edt-sheet-head__controls">
                          <div className="p-filter-pills" role="group" aria-label="Mode d'affichage">
                            <button
                              type="button"
                              className={`p-pill-btn ${edtView === 'semaine' ? 'is-active' : ''}`}
                              aria-pressed={edtView === 'semaine'}
                              onClick={() => setEdtView('semaine')}
                            >
                              Grille semaine
                            </button>
                            <button
                              type="button"
                              className={`p-pill-btn ${edtView === 'jour' ? 'is-active' : ''}`}
                              aria-pressed={edtView === 'jour'}
                              onClick={() => setEdtView('jour')}
                            >
                              Vue jour
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Légende compacte des types de séances */}
                      <div className="p-edt-legend" aria-label="Légende">
                        <span className="p-edt-legend__item">
                          <span className="p-edt-type p-edt-type--cours">Cours</span> Cours magistral
                        </span>
                        <span className="p-edt-legend__item">
                          <span className="p-edt-type p-edt-type--td">TD</span> Travaux dirigés
                        </span>
                        <span className="p-edt-legend__item">
                          <span className="p-edt-type p-edt-type--tp">TP</span> Travaux pratiques
                        </span>
                      </div>

                      {edtChangements.length > 0 && (
                        <div className="p-banner p-banner--warning p-mb-16" role="status">
                          <FaExclamationTriangle aria-hidden="true" />
                          <p>
                            <strong>
                              {edtChangements.length} modification
                              {edtChangements.length > 1 ? 's' : ''} cette semaine :
                            </strong>{' '}
                            {edtChangements
                              .map(
                                (c) =>
                                  `${c.jour} ${c.heure_debut} (${c.matiere} : ${EDT_STATUT_LABELS[c.statut].toLowerCase()})`
                              )
                              .join(' · ')}
                          </p>
                        </div>
                      )}

                      {edtView === 'semaine' ? (
                        <div className="p-edt-matrix-wrap">
                          <table className="p-edt-matrix">
                            <caption className="p-sr-only">
                              Emploi du temps hebdomadaire de {selected.prenom} {selected.nom}
                            </caption>
                            <thead>
                              <tr>
                                <th scope="col" className="p-edt-matrix__corner">
                                  Jour / Horaire
                                </th>
                                {CRENEAUX_HORAIRES.map((cr) => (
                                  <th key={cr.id} scope="col" className="p-edt-matrix__time-th">
                                    <span>{cr.debut.replace(':', 'h')}</span>
                                    <span className="p-edt-matrix__time-sep">–</span>
                                    <span>{cr.fin.replace(':', 'h')}</span>
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {JOURS_SEMAINE.map((jour) => {
                                const isToday = jour === todayDay;
                                return (
                                  <tr key={jour} className={isToday ? 'is-today-row' : ''}>
                                    <th scope="row" className="p-edt-matrix__day-th">
                                      <span className="p-edt-matrix__day-name">{jour}</span>
                                      {isToday && (
                                        <span className="p-edt-matrix__today-dot">Aujourd’hui</span>
                                      )}
                                    </th>

                                    {CRENEAUX_HORAIRES.map((cr) => {
                                      const cellSlots = emploiDuTemps.filter(
                                        (s) => s.jour === jour && s.heure_debut === cr.debut
                                      );

                                      if (cellSlots.length === 0) {
                                        return (
                                          <td key={cr.id} className="p-edt-cell p-edt-cell--empty">
                                            <span className="p-edt-cell__dash" aria-label="Libre">
                                              —
                                            </span>
                                          </td>
                                        );
                                      }

                                      return (
                                        <td key={cr.id} className="p-edt-cell">
                                          <div className="p-edt-cell__stack">
                                            {cellSlots.map((slot) => {
                                              const typeKey = (slot.type_seance || 'Cours').toLowerCase();
                                              return (
                                                <div
                                                  key={slot.id}
                                                  className={`p-edt-entry ${
                                                    slot.statut === 'annule'
                                                      ? 'is-cancelled'
                                                      : slot.statut !== 'normal'
                                                      ? 'is-changed'
                                                      : ''
                                                  }`}
                                                >
                                                  <div className="p-edt-entry__top">
                                                    <span className={`p-edt-type p-edt-type--${typeKey}`}>
                                                      {slot.type_seance || 'Cours'}
                                                    </span>
                                                    <span className="p-edt-room">{slot.salle}</span>
                                                  </div>

                                                  <p className="p-edt-entry__title">
                                                    {slot.matiere}
                                                  </p>
                                                  <p className="p-edt-entry__teacher">
                                                    ({slot.enseignant})
                                                  </p>

                                                  {slot.statut !== 'normal' && (
                                                    <p className="p-edt-entry__status">
                                                      {EDT_STATUT_LABELS[slot.statut]}
                                                      {slot.note_changement
                                                        ? ` · ${slot.note_changement}`
                                                        : ''}
                                                    </p>
                                                  )}
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <>
                          <div
                            className="p-filter-pills p-mb-16"
                            role="group"
                            aria-label="Choisir un jour"
                          >
                            {JOURS_SEMAINE.map((jour) => (
                              <button
                                key={jour}
                                type="button"
                                className={`p-pill-btn ${selectedDay === jour ? 'is-active' : ''}`}
                                aria-pressed={selectedDay === jour}
                                onClick={() => setSelectedDay(jour)}
                              >
                                {jour}
                              </button>
                            ))}
                          </div>

                          <ul className="p-absence-list">
                            {CRENEAUX_HORAIRES.map((cr) => {
                              const slot = emploiDuTemps.find(
                                (s) => s.jour === selectedDay && s.heure_debut === cr.debut
                              );
                              if (!slot) return null;
                              const typeKey = (slot.type_seance || 'Cours').toLowerCase();
                              return (
                                <li
                                  key={slot.id}
                                  className={`p-absence-card ${
                                    slot.statut === 'annule'
                                      ? 'p-edt-day-card--cancelled'
                                      : slot.statut !== 'normal'
                                      ? 'p-edt-day-card--changed'
                                      : ''
                                  }`}
                                >
                                  <div className="p-absence-card__top">
                                    <div className="p-absence-card__title-group">
                                      <span className={`p-edt-type p-edt-type--${typeKey}`}>
                                        {slot.type_seance || 'Cours'}
                                      </span>
                                      <strong className="p-absence-card__date">
                                        {cr.label}
                                      </strong>
                                      <span className="p-edt-room">{slot.salle}</span>
                                    </div>
                                    {slot.statut !== 'normal' && (
                                      <StatusBadge
                                        variant={EDT_STATUT_VARIANT[slot.statut]}
                                        icon={FaExclamationTriangle}
                                      >
                                        {EDT_STATUT_LABELS[slot.statut]}
                                      </StatusBadge>
                                    )}
                                  </div>
                                  <p className="p-action-row__title">
                                    {slot.matiere}{' '}
                                    <span className="p-meta-inline">({slot.enseignant})</span>
                                  </p>
                                  {slot.note_changement && (
                                    <p className="p-feed__desc">{slot.note_changement}</p>
                                  )}
                                </li>
                              );
                            })}
                            {emploiDuTemps.filter((s) => s.jour === selectedDay).length === 0 && (
                              <li className="p-all-clear">
                                <FaCheckCircle aria-hidden="true" />
                                <p>Aucun cours prévu le {selectedDay}.</p>
                              </li>
                            )}
                          </ul>
                        </>
                      )}
                    </section>
                  )}

                  {/* Sous-vue B : Devoirs (intitulé + matière + date d'échéance) */}
                  {agendaSubTab === 'devoirs' && (
                    <section className="p-card" aria-labelledby="devoirs-title">
                      <div className="p-card__head p-card__head--wrap">
                        <div>
                          <h2 id="devoirs-title" className="p-card__title">
                            <FaBook aria-hidden="true" /> Devoirs & Échéances
                          </h2>
                          <p className="p-card__sub">
                            Travail à faire publié par les enseignants de {selected.prenom}.
                          </p>
                        </div>

                        {devoirsMatieres.length > 1 && (
                          <div className="p-inline-filter">
                            <label htmlFor="devoirs-matiere-filter" className="p-inline-filter__label">
                              Matière
                            </label>
                            <select
                              id="devoirs-matiere-filter"
                              className="p-select"
                              value={devoirMatiereFilter}
                              onChange={(e) => setDevoirMatiereFilter(e.target.value)}
                            >
                              <option value="all">Toutes ({devoirs.length})</option>
                              {devoirsMatieres.map((mat) => (
                                <option key={mat} value={mat}>
                                  {mat}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>

                      {filteredDevoirs.length === 0 ? (
                        <div className="p-all-clear">
                          <FaCheckCircle aria-hidden="true" />
                          <p>Aucun devoir à venir pour cette sélection.</p>
                        </div>
                      ) : (
                        <ul className="p-absence-list">
                          {filteredDevoirs.map((dev) => {
                            const dl = getDeadlineBadge(dev.date_echeance);
                            return (
                              <li key={dev.id} className="p-absence-card">
                                <div className="p-absence-card__top">
                                  <div className="p-absence-card__title-group">
                                    <span className="p-subject-tag">{dev.matiere}</span>
                                    <strong className="p-absence-card__date">
                                      Pour le {formatDate(dev.date_echeance)}
                                    </strong>
                                  </div>
                                  <StatusBadge variant={dl.variant} icon={FaClock}>
                                    {dl.label}
                                  </StatusBadge>
                                </div>
                                <p className="p-action-row__title">{dev.titre}</p>
                                <p className="p-feed__desc">Publié par {dev.enseignant}</p>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  )}
                </div>
              )}

              {/* ================= VUE 4 : VIE SCOLAIRE (ABSENCES + INCIDENTS/RÉCOMPENSES) ================= */}
              {tab === 'vie_scolaire' && (
                <div className="p-stack">
                  <div className="p-subtabs" role="tablist" aria-label="Sections Vie scolaire">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={vieScolaireSubTab === 'absences'}
                      className={`p-subtab ${
                        vieScolaireSubTab === 'absences' ? 'is-active' : ''
                      }`}
                      onClick={() => setVieScolaireSubTab('absences')}
                    >
                      <FaCalendarCheck aria-hidden="true" />
                      <span>Absences & Retards</span>
                      {absencesAJustifier.length > 0 && (
                        <span className="p-nav__badge">{absencesAJustifier.length}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={vieScolaireSubTab === 'evenements'}
                      className={`p-subtab ${
                        vieScolaireSubTab === 'evenements' ? 'is-active' : ''
                      }`}
                      onClick={() => setVieScolaireSubTab('evenements')}
                    >
                      <FaShieldAlt aria-hidden="true" />
                      <span>Incidents, Sanctions & Récompenses</span>
                      <span className="p-count-chip">{vieScolaireEvents.length}</span>
                    </button>
                  </div>

                  {/* Sous-vue A : Absences & Retards (API réelle conservée + certificat médical) */}
                  {vieScolaireSubTab === 'absences' && (
                    <>
                      {justifyForbidden && (
                        <div className="p-banner p-banner--danger" role="alert">
                          <FaExclamationCircle aria-hidden="true" />
                          <p>
                            Votre compte ne dispose pas du droit de justification pour{' '}
                            <strong>
                              {selected.prenom} {selected.nom}
                            </strong>
                            . Contactez la vie scolaire pour mettre à jour vos droits parentaux.
                          </p>
                        </div>
                      )}

                      <section className="p-card" aria-labelledby="absences-title">
                        <div className="p-card__head p-card__head--wrap">
                          <div>
                            <h2 id="absences-title" className="p-card__title">
                              <FaCalendarCheck aria-hidden="true" /> Suivi des absences et retards
                            </h2>
                            <p className="p-card__sub">
                              Les absences non justifiées ou refusées peuvent être régularisées ci-dessous.
                            </p>
                          </div>

                          <div className="p-filter-pills" role="group" aria-label="Filtrer par statut">
                            {[
                              { id: 'all', label: `Toutes (${absences.length})` },
                              {
                                id: 'a_justifier',
                                label: `À justifier (${absencesAJustifier.length})`,
                              },
                              {
                                id: 'en_attente',
                                label: `En attente (${absencesEnAttente.length})`,
                              },
                              {
                                id: 'justifiee',
                                label: `Justifiées (${absencesJustifiees.length})`,
                              },
                            ].map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                className={`p-pill-btn ${absenceFilter === f.id ? 'is-active' : ''}`}
                                aria-pressed={absenceFilter === f.id}
                                onClick={() => setAbsenceFilter(f.id)}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {filteredAbsences.length === 0 ? (
                          <div className="p-all-clear">
                            <FaCheckCircle aria-hidden="true" />
                            <p>
                              {absences.length === 0
                                ? `Aucune absence ni retard enregistré pour ${selected.prenom}.`
                                : 'Aucun élément ne correspond à ce filtre.'}
                            </p>
                          </div>
                        ) : (
                          <ul className="p-absence-list">
                            {filteredAbsences.map((a) => {
                              const canJustify =
                                !justifyForbidden &&
                                (a.statut_justification === 'non_justifiee' ||
                                  a.statut_justification === 'refusee');
                              const variant =
                                STATUT_VARIANT[a.statut_justification] || 'neutral';
                              const statusIcon =
                                variant === 'success'
                                  ? FaCheckCircle
                                  : variant === 'warning'
                                  ? FaClock
                                  : FaExclamationCircle;
                              const inputId = `motif-absence-${a.id}`;
                              const isBusy = submittingId === a.id;

                              return (
                                <li key={a.id} className="p-absence-card">
                                  <div className="p-absence-card__top">
                                    <div className="p-absence-card__title-group">
                                      <span
                                        className={`p-type-tag ${
                                          a.type === 'retard' ? 'is-retard' : 'is-absence'
                                        }`}
                                      >
                                        {a.type === 'retard' ? 'Retard' : 'Absence'}
                                      </span>
                                      <strong className="p-absence-card__date">
                                        {formatDate(a.date_absence)}
                                      </strong>
                                      {a.duree_minutes ? (
                                        <span className="p-meta-inline">
                                          · {a.duree_minutes} min
                                        </span>
                                      ) : null}
                                    </div>

                                    <StatusBadge variant={variant} icon={statusIcon}>
                                      {STATUT_LABELS[a.statut_justification] ||
                                        a.statut_justification}
                                    </StatusBadge>
                                  </div>

                                  <dl className="p-absence-meta">
                                    <div>
                                      <dt>Créneau</dt>
                                      <dd>{a.creneau || 'Journée entière'}</dd>
                                    </div>
                                    {a.motif && (
                                      <div>
                                        <dt>Note vie scolaire</dt>
                                        <dd>{a.motif}</dd>
                                      </div>
                                    )}
                                    {a.motif_justification && (
                                      <div>
                                        <dt>Motif transmis</dt>
                                        <dd>
                                          {a.motif_justification}
                                          {a.date_justification
                                            ? ` (le ${formatDate(a.date_justification, true)})`
                                            : ''}
                                        </dd>
                                      </div>
                                    )}
                                    {a.piece_jointe_nom && (
                                      <div>
                                        <dt>Pièce jointe</dt>
                                        <dd>
                                          <FaPaperclip aria-hidden="true" /> {a.piece_jointe_nom}
                                        </dd>
                                      </div>
                                    )}
                                  </dl>

                                  {canJustify && (
                                    <form
                                      className="p-justify-box"
                                      onSubmit={(e) => handleJustifier(e, a.id)}
                                      aria-busy={isBusy}
                                    >
                                      <label htmlFor={inputId} className="p-justify-box__label">
                                        {a.statut_justification === 'refusee'
                                          ? 'Soumettre un nouveau motif de justification'
                                          : 'Justifier cet événement'}
                                      </label>

                                      <div className="p-quick-chips" aria-label="Suggestions de motif">
                                        {MOTIFS_RAPIDES.map((suggestion) => (
                                          <button
                                            key={suggestion}
                                            type="button"
                                            className="p-quick-chip"
                                            disabled={isBusy}
                                            onClick={() =>
                                              setMotifs((prev) => ({
                                                ...prev,
                                                [a.id]: suggestion,
                                              }))
                                            }
                                          >
                                            {suggestion}
                                          </button>
                                        ))}
                                      </div>

                                      <div className="p-justify-box__row">
                                        <input
                                          id={inputId}
                                          type="text"
                                          className="p-input"
                                          required
                                          placeholder="Ex. : Rendez-vous médical, certificat disponible..."
                                          value={motifs[a.id] || ''}
                                          onChange={(e) =>
                                            setMotifs((prev) => ({
                                              ...prev,
                                              [a.id]: e.target.value,
                                            }))
                                          }
                                          disabled={isBusy}
                                        />
                                        <button
                                          type="submit"
                                          className="p-btn p-btn--teal"
                                          disabled={isBusy}
                                        >
                                          <FaPaperPlane aria-hidden="true" />
                                          <span>{isBusy ? 'Envoi…' : 'Envoyer'}</span>
                                        </button>
                                      </div>

                                      <div className="p-file-row">
                                        <label
                                          htmlFor={`justif-file-${a.id}`}
                                          className="p-file-btn"
                                        >
                                          <FaPaperclip aria-hidden="true" />
                                          <span>
                                            {justifFiles[a.id]
                                              ? 'Remplacer le certificat'
                                              : 'Joindre un certificat (PDF / image)'}
                                          </span>
                                          <input
                                            id={`justif-file-${a.id}`}
                                            type="file"
                                            className="p-sr-only"
                                            accept=".pdf,.jpg,.jpeg,.png,.webp"
                                            disabled={isBusy}
                                            onChange={(e) =>
                                              handleJustifFileChange(a.id, e)
                                            }
                                          />
                                        </label>

                                        {justifFiles[a.id] ? (
                                          <span className="p-file-chip">
                                            <span className="p-file-chip__name">
                                              {justifFiles[a.id].name} (
                                              {formatFileSize(justifFiles[a.id].size)})
                                            </span>
                                            <button
                                              type="button"
                                              className="p-file-chip__remove"
                                              aria-label="Retirer la pièce jointe"
                                              disabled={isBusy}
                                              onClick={() => clearJustifFile(a.id)}
                                            >
                                              <FaTimes aria-hidden="true" />
                                            </button>
                                          </span>
                                        ) : (
                                          <span className="p-file-hint">
                                            Optionnel · PDF, JPG ou PNG (5 Mo max.)
                                          </span>
                                        )}
                                      </div>
                                    </form>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>
                    </>
                  )}

                  {/* Sous-vue B : Incidents, Sanctions & Récompenses */}
                  {vieScolaireSubTab === 'evenements' && (
                    <>
                      <div className="p-banner p-banner--info" role="status">
                        <FaInfoCircle aria-hidden="true" />
                        <p>
                          <strong>Aperçu local :</strong> suivi en lecture seule des récompenses, incidents et sanctions validés par la direction (en attendant l’activation de l’API Vie scolaire).
                        </p>
                      </div>

                      <section className="p-card" aria-labelledby="vs-events-title">
                        <div className="p-card__head p-card__head--wrap">
                          <div>
                            <h2 id="vs-events-title" className="p-card__title">
                              <FaShieldAlt aria-hidden="true" /> Incidents, Sanctions & Récompenses
                            </h2>
                            <p className="p-card__sub">
                              Historique disciplinaire et encouragements de {selected.prenom} {selected.nom}.
                            </p>
                          </div>

                          <div className="p-filter-pills" role="group" aria-label="Filtrer par catégorie">
                            {[
                              { id: 'all', label: `Tous (${vieScolaireEvents.length})` },
                              {
                                id: 'recompense',
                                label: `Récompenses (${
                                  vieScolaireEvents.filter((e) => e.type === 'recompense').length
                                })`,
                              },
                              {
                                id: 'incident',
                                label: `Incidents (${
                                  vieScolaireEvents.filter((e) => e.type === 'incident').length
                                })`,
                              },
                              {
                                id: 'sanction',
                                label: `Sanctions (${
                                  vieScolaireEvents.filter((e) => e.type === 'sanction').length
                                })`,
                              },
                            ].map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                className={`p-pill-btn ${vieScolaireFilter === f.id ? 'is-active' : ''}`}
                                aria-pressed={vieScolaireFilter === f.id}
                                onClick={() => setVieScolaireFilter(f.id)}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {filteredVieScolaire.length === 0 ? (
                          <div className="p-all-clear">
                            <FaCheckCircle aria-hidden="true" />
                            <p>Aucun événement enregistré dans cette catégorie.</p>
                          </div>
                        ) : (
                          <ul className="p-absence-list">
                            {filteredVieScolaire.map((ev) => {
                              const variant = VIE_SCOLAIRE_VARIANT[ev.type] || 'neutral';
                              const Icon =
                                ev.type === 'recompense'
                                  ? FaAward
                                  : ev.type === 'sanction'
                                  ? FaShieldAlt
                                  : FaExclamationTriangle;

                              return (
                                <li key={ev.id} className="p-absence-card">
                                  <div className="p-absence-card__top">
                                    <div className="p-absence-card__title-group">
                                      <StatusBadge variant={variant} icon={Icon}>
                                        {VIE_SCOLAIRE_LABELS[ev.type] || ev.type}
                                      </StatusBadge>
                                      <strong className="p-absence-card__date">
                                        {ev.titre}
                                      </strong>
                                    </div>
                                    <span className="p-date">
                                      {formatDate(ev.date_evenement)}
                                    </span>
                                  </div>

                                  <p className="p-feed__desc p-mb-12">{ev.description}</p>

                                  <dl className="p-absence-meta">
                                    <div>
                                      <dt>Lieu</dt>
                                      <dd>{ev.lieu || 'Établissement'}</dd>
                                    </div>
                                    <div>
                                      <dt>Signalé / Validé par</dt>
                                      <dd>{ev.auteur}</dd>
                                    </div>
                                    {ev.decision && (
                                      <div>
                                        <dt>Suite / Décision</dt>
                                        <dd>{ev.decision}</dd>
                                      </div>
                                    )}
                                  </dl>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </section>
                    </>
                  )}
                </div>
              )}

              {/* ================= VUE 5 : AUTORISATIONS (APERÇU LOCAL) ================= */}
              {tab === 'autorisations' && (
                <div className="p-stack">
                  <div className="p-banner p-banner--info" role="status">
                    <FaInfoCircle aria-hidden="true" />
                    <p>
                      <strong>Aperçu local :</strong> les signatures enregistrées ici sont conservées pendant votre session en attendant l’activation de l’API Autorisations.
                    </p>
                  </div>

                  <section className="p-card" aria-labelledby="auth-title">
                    <div className="p-card__head">
                      <div>
                        <h2 id="auth-title" className="p-card__title">
                          <FaFileSignature aria-hidden="true" /> Autorisations parentales
                        </h2>
                        <p className="p-card__sub">
                          Consultez et signez les autorisations de sorties, droit à l’image et documents administratifs.
                        </p>
                      </div>
                    </div>

                    <div className="p-auth-grid">
                      {autorisations.map((auth) => {
                        const variant = AUTH_STATUT_VARIANT[auth.statut] || 'neutral';
                        const icon =
                          auth.statut === 'signee'
                            ? FaCheckCircle
                            : auth.statut === 'refusee'
                            ? FaTimesCircle
                            : FaClock;

                        return (
                          <article key={auth.id} className="p-auth-card">
                            <div className="p-auth-card__head">
                              <span className="p-subject-tag">{auth.categorie}</span>
                              <StatusBadge variant={variant} icon={icon}>
                                {AUTH_STATUT_LABELS[auth.statut]}
                              </StatusBadge>
                            </div>

                            <h3 className="p-auth-card__title">{auth.titre}</h3>
                            <p className="p-auth-card__desc">{auth.description}</p>

                            <dl className="p-auth-meta">
                              {auth.date_evenement && (
                                <div>
                                  <dt>Date prévue</dt>
                                  <dd>{formatDate(auth.date_evenement)}</dd>
                                </div>
                              )}
                              <div>
                                <dt>Date limite</dt>
                                <dd>{formatDate(auth.date_limite)}</dd>
                              </div>
                              {auth.date_decision && (
                                <div>
                                  <dt>Décision enregistrée</dt>
                                  <dd>{formatDate(auth.date_decision, true)}</dd>
                                </div>
                              )}
                            </dl>

                            {auth.statut === 'a_signer' && (
                              <div className="p-auth-card__actions">
                                <button
                                  type="button"
                                  className="p-btn p-btn--navy"
                                  onClick={() => openSignModal(auth, 'signee')}
                                >
                                  <FaFileSignature aria-hidden="true" />
                                  <span>Signer et autoriser</span>
                                </button>
                                <button
                                  type="button"
                                  className="p-btn p-btn--secondary"
                                  onClick={() => openSignModal(auth, 'refusee')}
                                >
                                  Refuser
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </section>
                </div>
              )}

              {/* ================= VUE 6 : MESSAGERIE & CIRCULAIRES (APERÇU LOCAL) ================= */}
              {tab === 'messagerie' && (
                <div className="p-stack">
                  <div className="p-banner p-banner--info" role="status">
                    <FaInfoCircle aria-hidden="true" />
                    <p>
                      <strong>Aperçu local :</strong> les échanges et accusés de lecture des circulaires sont conservés pendant votre session en attendant l’activation de l’API Messagerie.
                    </p>
                  </div>

                  {/* Sous-navigation Échanges / Circulaires */}
                  <div className="p-subtabs" role="tablist" aria-label="Sections de la messagerie">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={msgSubTab === 'echanges'}
                      className={`p-subtab ${msgSubTab === 'echanges' ? 'is-active' : ''}`}
                      onClick={() => setMsgSubTab('echanges')}
                    >
                      <FaEnvelope aria-hidden="true" />
                      <span>Échanges</span>
                      {unreadMessagesCount > 0 && (
                        <span className="p-nav__badge">{unreadMessagesCount}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={msgSubTab === 'circulaires'}
                      className={`p-subtab ${msgSubTab === 'circulaires' ? 'is-active' : ''}`}
                      onClick={() => setMsgSubTab('circulaires')}
                    >
                      <FaBullhorn aria-hidden="true" />
                      <span>Circulaires & Annonces</span>
                      {unreadCirculairesCount > 0 ? (
                        <span className="p-nav__badge">{unreadCirculairesCount}</span>
                      ) : (
                        <span className="p-count-chip">{circulaires.length}</span>
                      )}
                    </button>
                  </div>

                  {/* Sous-vue A : Échanges directs */}
                  {msgSubTab === 'echanges' && (
                    <section className="p-card p-card--flush" aria-labelledby="msg-title">
                      <div className="p-msg-head">
                        <div>
                          <h2 id="msg-title" className="p-card__title">
                            <FaEnvelope aria-hidden="true" /> Messagerie École
                          </h2>
                          <p className="p-card__sub">
                            Échanges concernant {selected.prenom} {selected.nom}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="p-btn p-btn--navy"
                          onClick={() => setComposeOpen((prev) => !prev)}
                        >
                          <FaPaperPlane aria-hidden="true" />
                          <span>{composeOpen ? 'Voir les échanges' : 'Nouveau message'}</span>
                        </button>
                      </div>

                      {composeOpen ? (
                        <form className="p-compose-form" onSubmit={handleNewMessageSubmit}>
                          <div className="p-field">
                            <label htmlFor="new-msg-recipient">Destinataire</label>
                            <select
                              id="new-msg-recipient"
                              className="p-select"
                              value={newMsgRecipient}
                              onChange={(e) => setNewMsgRecipient(e.target.value)}
                            >
                              {DESTINATAIRES_ECOLE.map((dest) => (
                                <option key={dest.value} value={dest.value}>
                                  {dest.label}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="p-field">
                            <label htmlFor="new-msg-subject">Objet</label>
                            <input
                              id="new-msg-subject"
                              type="text"
                              className="p-input"
                              required
                              placeholder="Ex. : Demande de rendez-vous pédagogique"
                              value={newMsgSubject}
                              onChange={(e) => setNewMsgSubject(e.target.value)}
                            />
                          </div>

                          <div className="p-field">
                            <label htmlFor="new-msg-body">Message</label>
                            <textarea
                              id="new-msg-body"
                              rows={4}
                              className="p-textarea"
                              required
                              placeholder="Rédigez votre message à l'équipe éducative..."
                              value={newMsgBody}
                              onChange={(e) => setNewMsgBody(e.target.value)}
                            />
                          </div>

                          <div className="p-compose-form__actions">
                            <button
                              type="button"
                              className="p-btn p-btn--secondary"
                              onClick={() => setComposeOpen(false)}
                            >
                              Annuler
                            </button>
                            <button type="submit" className="p-btn p-btn--navy">
                              <FaPaperPlane aria-hidden="true" />
                              <span>Envoyer le message</span>
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="p-msg-layout">
                          <ul className="p-thread-list" aria-label="Conversations">
                            {conversations.map((conv) => {
                              const isSelected = activeConversation?.id === conv.id;
                              const lastMsg = conv.messages[conv.messages.length - 1];
                              return (
                                <li key={conv.id}>
                                  <button
                                    type="button"
                                    className={`p-thread-item ${isSelected ? 'is-active' : ''}`}
                                    aria-current={isSelected ? 'true' : undefined}
                                    onClick={() => selectConversation(conv.id)}
                                  >
                                    <div className="p-thread-item__top">
                                      <strong>{conv.destinataire}</strong>
                                      {conv.nonLu && (
                                        <span className="p-unread-dot" aria-label="Non lu" />
                                      )}
                                    </div>
                                    <p className="p-thread-item__subject">{conv.objet}</p>
                                    <p className="p-thread-item__preview">
                                      {lastMsg?.contenu}
                                    </p>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>

                          {activeConversation && (
                            <div className="p-thread-view">
                              <div className="p-thread-view__head">
                                <h3>{activeConversation.objet}</h3>
                                <p>
                                  {activeConversation.destinataire} · {activeConversation.service}
                                </p>
                              </div>

                              <div className="p-messages-stream">
                                {activeConversation.messages.map((m) => (
                                  <article
                                    key={m.id}
                                    className={`p-bubble ${
                                      m.expediteur === 'parent'
                                        ? 'p-bubble--parent'
                                        : 'p-bubble--school'
                                    }`}
                                  >
                                    <header className="p-bubble__meta">
                                      <strong>{m.auteur}</strong>
                                      <time>{formatDate(m.date, true)}</time>
                                    </header>
                                    <p>{m.contenu}</p>
                                  </article>
                                ))}
                              </div>

                              <form className="p-reply-form" onSubmit={handleReplySubmit}>
                                <label htmlFor="reply-input" className="p-sr-only">
                                  Répondre à {activeConversation.destinataire}
                                </label>
                                <input
                                  id="reply-input"
                                  type="text"
                                  className="p-input"
                                  placeholder="Écrire une réponse..."
                                  value={replyText}
                                  onChange={(e) => setReplyText(e.target.value)}
                                />
                                <button
                                  type="submit"
                                  className="p-btn p-btn--navy"
                                  disabled={!replyText.trim()}
                                >
                                  <FaPaperPlane aria-hidden="true" />
                                  <span>Envoyer</span>
                                </button>
                              </form>
                            </div>
                          )}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Sous-vue B : Circulaires & Accusés de lecture */}
                  {msgSubTab === 'circulaires' && (
                    <section className="p-card" aria-labelledby="circulaires-title">
                      <div className="p-card__head p-card__head--wrap">
                        <div>
                          <h2 id="circulaires-title" className="p-card__title">
                            <FaBullhorn aria-hidden="true" /> Circulaires & Annonces
                          </h2>
                          <p className="p-card__sub">
                            Confirmez la réception des notes diffusées par l’établissement pour {selected.prenom}.
                          </p>
                        </div>
                        <span className="p-moyenne-pill">
                          {unreadCirculairesCount > 0
                            ? `${unreadCirculairesCount} accusé${unreadCirculairesCount > 1 ? 's' : ''} en attente`
                            : 'Toutes les circulaires sont lues'}
                        </span>
                      </div>

                      {circulaires.length === 0 ? (
                        <div className="p-all-clear">
                          <FaCheckCircle aria-hidden="true" />
                          <p>Aucune circulaire publiée pour le moment.</p>
                        </div>
                      ) : (
                        <ul className="p-circulaire-list">
                          {circulaires.map((circ) => (
                            <li
                              key={circ.id}
                              className={`p-circulaire-card ${
                                !circ.lu ? 'p-circulaire-card--unread' : ''
                              }`}
                            >
                              <div className="p-absence-card__top">
                                <div className="p-absence-card__title-group">
                                  <span className="p-subject-tag">{circ.cible}</span>
                                  {circ.urgente && (
                                    <StatusBadge
                                      variant="danger"
                                      icon={FaExclamationCircle}
                                    >
                                      Urgent
                                    </StatusBadge>
                                  )}
                                  <span className="p-date">
                                    Publiée le {formatDate(circ.date_publication)}
                                  </span>
                                </div>

                                <StatusBadge
                                  variant={circ.lu ? 'success' : 'warning'}
                                  icon={circ.lu ? FaCheckCircle : FaClock}
                                >
                                  {circ.lu ? 'Lu et confirmé' : 'Accusé attendu'}
                                </StatusBadge>
                              </div>

                              <h3 className="p-auth-card__title">{circ.titre}</h3>
                              <p className="p-auth-card__desc">{circ.contenu}</p>

                              <div className="p-circulaire-card__foot">
                                <span className="p-meta-inline">
                                  Émetteur : <strong>{circ.emetteur}</strong>
                                  {circ.lu && circ.date_accuse_lecture
                                    ? ` · Confirmé le ${formatDate(circ.date_accuse_lecture, true)}`
                                    : ''}
                                </span>

                                {!circ.lu && (
                                  <button
                                    type="button"
                                    className="p-btn p-btn--navy p-btn--sm"
                                    onClick={() => handleAcknowledgeCirculaire(circ.id)}
                                  >
                                    <FaCheck aria-hidden="true" />
                                    <span>J’ai pris connaissance</span>
                                  </button>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  )}
                </div>
              )}
            </>
          )}
        </main>

        {/* BARRE DE NAVIGATION MOBILE COMPLÈTE (6 ONGLETS DU RÔLE) */}
        <nav className="p-bottom-nav" aria-label="Navigation mobile">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={`mob-${item.id}`}
                type="button"
                className={`p-bottom-nav__item ${active ? 'is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                onClick={() => setTab(item.id)}
              >
                <span className="p-bottom-nav__icon-wrap">
                  <Icon aria-hidden="true" />
                  {item.badge > 0 && (
                    <span className="p-bottom-nav__badge" aria-hidden="true">
                      {item.badge > 9 ? '9+' : item.badge}
                    </span>
                  )}
                </span>
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* MODALE ACCESSIBLE DE CONFIRMATION DE SIGNATURE */}
      {signTarget && (
        <div
          className="p-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeSignModal();
          }}
        >
          <div
            className="p-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sign-modal-title"
          >
            <div className="p-modal__head">
              <h2 id="sign-modal-title">
                {signDecision === 'signee'
                  ? 'Confirmer la signature parentale'
                  : 'Confirmer le refus de l’autorisation'}
              </h2>
              <button
                type="button"
                className="p-icon-btn p-icon-btn--sm"
                aria-label="Fermer la fenêtre"
                onClick={closeSignModal}
              >
                <FaTimes aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={confirmSignDecision} className="p-modal__body">
              <div className="p-modal__summary">
                <p className="p-modal__summary-label">Document concerné</p>
                <p className="p-modal__summary-title">{signTarget.titre}</p>
                <p className="p-modal__summary-child">
                  Élève : {selected?.prenom} {selected?.nom} ({selected?.classe || '—'})
                </p>
              </div>

              <label className="p-checkbox-row">
                <input
                  ref={modalConfirmRef}
                  type="checkbox"
                  checked={signConsent}
                  onChange={(e) => setSignConsent(e.target.checked)}
                />
                <span>
                  {signDecision === 'signee'
                    ? `En tant que responsable légal (${fullParentName}), je confirme avoir pris connaissance de ce document et j’autorise cette activité.`
                    : `En tant que responsable légal (${fullParentName}), je confirme refuser cette autorisation.`}
                </span>
              </label>

              <div className="p-modal__actions">
                <button
                  type="button"
                  className="p-btn p-btn--secondary"
                  onClick={closeSignModal}
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className={`p-btn ${
                    signDecision === 'signee' ? 'p-btn--navy' : 'p-btn--danger'
                  }`}
                  disabled={!signConsent}
                >
                  <FaCheck aria-hidden="true" />
                  <span>
                    {signDecision === 'signee' ? 'Valider la signature' : 'Confirmer le refus'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}