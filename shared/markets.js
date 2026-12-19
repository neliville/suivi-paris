// Référentiel partagé entre le serveur et l'interface.
// Ajouter un type de pari ici suffit : la validation, les stats et les formulaires suivent.

export const MARKETS = {
  result: 'Résultat (1N2)',
  double_chance: 'Double chance',
  over_goals: 'Plus de X buts',
  under_goals: 'Moins de X buts',
  halftime_goals: 'Buts en 1re mi-temps',
  btts: 'Les 2 équipes marquent',
  dc_goals: 'Double chance + nombre de buts',
  dc_btts: 'Double chance + les 2 équipes marquent',
  result_goals: 'Résultat + nombre de buts',
  scorer: 'Buteur',
  other: 'Autre',
};

export const MARKET_KEYS = Object.keys(MARKETS);

export const TICKET_STATUSES = {
  pending: 'En cours',
  won: 'Gagné',
  lost: 'Perdu',
  void: 'Remboursé',
  cashout: 'Cash out',
};

export const SELECTION_RESULTS = {
  pending: 'En cours',
  won: 'Gagnée',
  lost: 'Perdue',
  void: 'Annulée',
};

export const ORIGINS = {
  perso: 'Perso',
  ia: 'Suggestion IA',
};

// Tranches utilisées pour comparer les combinés selon leur nombre de sélections.
export const LEGS_BUCKETS = ['1', '2', '3-4', '5-6', '7+'];

export function legsBucket(n) {
  if (n <= 1) return '1';
  if (n === 2) return '2';
  if (n <= 4) return '3-4';
  if (n <= 6) return '5-6';
  return '7+';
}
