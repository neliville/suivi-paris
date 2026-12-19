// Règles métier pures (sans base de données) : faciles à tester.
import { LEGS_BUCKETS, MARKET_KEYS, legsBucket } from '../shared/markets.js';

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const effectiveOdds = (t) => t.boosted_odds ?? t.odds;

// Argent réellement engagé : un freebet ne coûte rien.
export const moneyStake = (t) => (t.is_freebet ? 0 : t.stake);

// Gain par défaut selon le statut. Chez Betclic, un freebet ne rend pas la mise :
// seul le bénéfice est crédité. Le cash out doit être saisi à la main.
export function defaultPayout(t) {
  const odds = effectiveOdds(t);
  switch (t.status) {
    case 'won':
      return round2(t.is_freebet ? t.stake * (odds - 1) : t.stake * odds);
    case 'void':
      return t.is_freebet ? 0 : t.stake;
    default:
      return 0;
  }
}

const isSettled = (t) => t.status !== 'pending';

export function summarize(tickets) {
  const settled = tickets.filter(isSettled);
  const pending = tickets.filter((t) => !isSettled(t));
  const staked = round2(settled.reduce((s, t) => s + moneyStake(t), 0));
  const payout = round2(settled.reduce((s, t) => s + t.payout, 0));
  const net = round2(payout - staked);
  const won = settled.filter((t) => t.status === 'won').length;
  return {
    settled: settled.length,
    won,
    lost: settled.filter((t) => t.status === 'lost').length,
    hit_rate: settled.length ? won / settled.length : null,
    staked,
    freebets: round2(settled.filter((t) => t.is_freebet).reduce((s, t) => s + t.stake, 0)),
    payout,
    net,
    roi: staked ? net / staked : null,
    avg_legs: settled.length ? settled.reduce((s, t) => s + t.legs_count, 0) / settled.length : null,
    avg_odds: settled.length ? settled.reduce((s, t) => s + effectiveOdds(t), 0) / settled.length : null,
    pending: pending.length,
    pending_stake: round2(pending.reduce((s, t) => s + moneyStake(t), 0)),
  };
}

function groupSummaries(tickets, keyOf, order) {
  const groups = new Map();
  for (const t of tickets) {
    const k = keyOf(t);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const keys = order ? order.filter((k) => groups.has(k)) : [...groups.keys()].sort();
  return keys.map((key) => ({ key, ...summarize(groups.get(key)) }));
}

export const byLegs = (tickets) => groupSummaries(tickets, (t) => legsBucket(t.legs_count), LEGS_BUCKETS);
export const byOrigin = (tickets) => groupSummaries(tickets, (t) => t.origin);
export const byMonth = (tickets) =>
  groupSummaries(tickets.filter((t) => t.placed_at), (t) => t.placed_at.slice(0, 7));

// Fiabilité par type de pari : taux réel comparé à la probabilité implicite
// (1 / cote, marge du bookmaker incluse). Un taux réel inférieur signale une fuite.
export function byMarket(selections) {
  const settled = selections.filter((s) => s.result === 'won' || s.result === 'lost');
  return MARKET_KEYS.map((market) => {
    const rows = settled.filter((s) => s.market === market);
    if (!rows.length) return null;
    const won = rows.filter((s) => s.result === 'won').length;
    return {
      key: market,
      count: rows.length,
      won,
      hit_rate: won / rows.length,
      avg_odds: rows.reduce((s, r) => s + r.odds, 0) / rows.length,
      implied: rows.reduce((s, r) => s + 1 / r.odds, 0) / rows.length,
    };
  }).filter(Boolean);
}

export const normalizeTeam = (name) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const matchKey = (s) => `${normalizeTeam(s.home)}|${normalizeTeam(s.away)}`;
const day = (iso) => (iso ? iso.slice(0, 10) : null);

// Garde-fous : renvoie des avertissements, ne bloque jamais l'enregistrement.
// context = { settings, otherTickets } ; otherTickets contient leurs sélections.
export function checkDiscipline(ticket, { settings, otherTickets }) {
  const warnings = [];
  const legs = ticket.legs_count ?? (ticket.selections?.length || 1);

  if (settings.max_legs && legs > settings.max_legs) {
    warnings.push(`${legs} sélections : au-delà de ta limite de ${settings.max_legs}.`);
  }
  if (settings.max_stake && !ticket.is_freebet && ticket.stake > settings.max_stake) {
    warnings.push(`Mise de ${ticket.stake} € : au-delà de ta mise max de ${settings.max_stake} €.`);
  }

  const ticketDay = day(ticket.placed_at);
  if (ticketDay && settings.max_tickets_per_day) {
    const sameDay = otherTickets.filter((t) => day(t.placed_at) === ticketDay).length;
    if (sameDay >= settings.max_tickets_per_day) {
      warnings.push(`Déjà ${sameDay} ticket(s) ce jour-là : ta limite est de ${settings.max_tickets_per_day}.`);
    }
  }

  if (ticketDay && settings.monthly_budget) {
    const month = ticketDay.slice(0, 7);
    const spent = otherTickets
      .filter((t) => t.placed_at?.startsWith(month))
      .reduce((s, t) => s + moneyStake(t), 0);
    const total = round2(spent + moneyStake(ticket));
    if (total > settings.monthly_budget) {
      warnings.push(`Budget du mois dépassé : ${total} € misés pour ${settings.monthly_budget} € prévus.`);
    }
  }

  // Un match = un seul ticket : sinon c'est le même risque joué plusieurs fois.
  const mine = new Map((ticket.selections || []).map((s) => [matchKey(s), s]));
  const seen = new Set();
  for (const other of otherTickets) {
    for (const s of other.selections || []) {
      const k = matchKey(s);
      const own = mine.get(k);
      if (!own || seen.has(k)) continue;
      if (own.event_at && s.event_at && day(own.event_at) !== day(s.event_at)) continue;
      seen.add(k);
      warnings.push(`${own.home} – ${own.away} est déjà dans un autre ticket.`);
    }
  }

  // Contrôle de saisie : la cote totale doit correspondre au produit des cotes.
  if (ticket.selections?.length === legs && legs > 1) {
    const product = ticket.selections.reduce((p, s) => p * s.odds, 1);
    const total = effectiveOdds(ticket);
    if (Math.abs(product - total) / total > 0.02) {
      warnings.push(
        `Cote totale ${total} différente du produit des cotes (${round2(product)}) : vérifie la saisie.`,
      );
    }
  }

  return warnings;
}
