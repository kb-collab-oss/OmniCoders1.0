/**
 * Données locales de démonstration pour les modules sans endpoint backend actif
 * (Autorisations & Messagerie).
 * Remplacer ces helpers par des appels `api.get` / `api.post` dès que les routes
 * `/api/parent/eleves/:id/autorisations` et `/api/parent/messages` seront disponibles.
 */

export function buildInitialAutorisations(eleve) {
  const prenom = eleve?.prenom || 'votre enfant';
  const classe = eleve?.classe || 'sa classe';

  return [
    {
      id: `auth-${eleve?.id || 0}-1`,
      titre: 'Sortie pédagogique — Musée des Sciences',
      categorie: 'Sortie scolaire',
      date_evenement: '2027-01-22',
      date_limite: '2027-01-15',
      description: `Autorisation de participation pour ${prenom} (${classe}) à la sortie encadrée de 8h30 à 16h30, transport en autocar scolaire inclus.`,
      statut: 'a_signer', // a_signer | signee | refusee
      date_decision: null,
    },
    {
      id: `auth-${eleve?.id || 0}-2`,
      titre: 'Autorisation de droit à l’image (année scolaire)',
      categorie: 'Vie scolaire',
      date_evenement: null,
      date_limite: '2027-01-30',
      description: `Autorisation de diffusion interne (journal et site privé de l'établissement) de photographies prises lors des activités pédagogiques de ${prenom}.`,
      statut: 'a_signer',
      date_decision: null,
    },
    {
      id: `auth-${eleve?.id || 0}-3`,
      titre: 'Règlement intérieur de l’établissement',
      categorie: 'Administratif',
      date_evenement: null,
      date_limite: '2026-09-30',
      description: `Prise de connaissance et acceptation du règlement intérieur pour l'année scolaire en cours.`,
      statut: 'signee',
      date_decision: '2026-09-12T09:15:00.000Z',
    },
  ];
}

export function buildInitialConversations(eleve) {
  const prenom = eleve?.prenom || 'votre enfant';
  const classe = eleve?.classe || 'la classe';

  return [
    {
      id: `conv-${eleve?.id || 0}-1`,
      destinataire: 'Professeur principal',
      service: `Suivi pédagogique (${classe})`,
      objet: `Bilan intermédiaire de ${prenom}`,
      nonLu: true,
      messages: [
        {
          id: 'm-1',
          expediteur: 'ecole',
          auteur: 'Professeur principal',
          date: '2026-12-28T14:20:00.000Z',
          contenu: `Bonjour, les résultats récents de ${prenom} montrent un investissement régulier. N'hésitez pas à nous écrire si vous souhaitez convenir d'un point rapide avant le prochain conseil.`,
        },
      ],
    },
    {
      id: `conv-${eleve?.id || 0}-2`,
      destinataire: 'Bureau de la Vie Scolaire',
      service: 'Absences & retards',
      objet: 'Rappel des délais de justification',
      nonLu: false,
      messages: [
        {
          id: 'm-2',
          expediteur: 'ecole',
          auteur: 'Vie Scolaire',
          date: '2026-12-20T10:05:00.000Z',
          contenu: `Bonjour, vous pouvez justifier les absences et retards de ${prenom} directement depuis l'onglet « Absences & Retards » dans un délai de 48 heures.`,
        },
      ],
    },
  ];
}

export const DESTINATAIRES_ECOLE = [
  { value: 'Professeur principal', label: 'Professeur principal' },
  { value: 'Bureau de la Vie Scolaire', label: 'Bureau de la Vie Scolaire' },
  { value: 'Direction de l’établissement', label: 'Secrétariat de Direction' },
];

export const MOTIFS_RAPIDES = [
  'Rendez-vous médical',
  'Maladie / repos à domicile',
  'Raison familiale',
  'Retard de transport',
];