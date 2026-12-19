import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkDiscipline, defaultPayout, normalizeTeam, summarize } from '../server/domain.js';
import { legsBucket } from '../shared/markets.js';

const ticket = (over = {}) => ({
  stake: 2,
  odds: 3,
  boosted_odds: null,
  is_freebet: false,
  legs_count: 3,
  status: 'won',
  payout: 6,
  origin: 'perso',
  placed_at: '2026-12-19T18:00',
  selections: [],
  ...over,
});

describe('defaultPayout', () => {
  it('rend mise × cote pour un pari gagné', () => {
    assert.equal(defaultPayout(ticket()), 6);
  });
  it('utilise la cote boostée si elle existe', () => {
    assert.equal(defaultPayout(ticket({ stake: 1.5, odds: 3.14, boosted_odds: 3.18 })), 4.77);
  });
  it('ne rend que le bénéfice pour un freebet', () => {
    assert.equal(defaultPayout(ticket({ stake: 1, odds: 5, is_freebet: true })), 4);
  });
  it('rembourse la mise si le pari est annulé, sauf freebet', () => {
    assert.equal(defaultPayout(ticket({ status: 'void' })), 2);
    assert.equal(defaultPayout(ticket({ status: 'void', is_freebet: true })), 0);
  });
  it('vaut 0 pour un pari perdu ou en cours', () => {
    assert.equal(defaultPayout(ticket({ status: 'lost' })), 0);
    assert.equal(defaultPayout(ticket({ status: 'pending' })), 0);
  });
});

describe('summarize', () => {
  it('exclut les freebets de l’argent misé et les paris en cours des résultats', () => {
    const s = summarize([
      ticket({ stake: 2, payout: 6, status: 'won' }),
      ticket({ stake: 2, payout: 0, status: 'lost' }),
      ticket({ stake: 1, payout: 0, status: 'lost', is_freebet: true }),
      ticket({ stake: 5, payout: 0, status: 'pending' }),
    ]);
    assert.equal(s.settled, 3);
    assert.equal(s.staked, 4);
    assert.equal(s.freebets, 1);
    assert.equal(s.net, 2);
    assert.equal(s.roi, 0.5);
    assert.equal(s.pending, 1);
    assert.equal(s.pending_stake, 5);
  });
  it('renvoie un ROI nul (null) quand rien n’est misé', () => {
    assert.equal(summarize([]).roi, null);
  });
});

describe('legsBucket', () => {
  it('range les combinés par tranche', () => {
    assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 17].map(legsBucket), ['1', '2', '3-4', '3-4', '5-6', '5-6', '7+', '7+']);
  });
});

describe('checkDiscipline', () => {
  const settings = { max_legs: 4, max_stake: 5, max_tickets_per_day: 2, monthly_budget: 50 };
  const sel = (home, away, odds = 1.5) => ({ home, away, odds, event_at: '2026-12-19T20:00' });

  it('ne signale rien pour un ticket dans les clous', () => {
    const t = ticket({ legs_count: 2, odds: 2.25, selections: [sel('A', 'B'), sel('C', 'D')] });
    assert.deepEqual(checkDiscipline(t, { settings, otherTickets: [] }), []);
  });

  it('signale trop de sélections, une mise trop haute et la limite quotidienne', () => {
    const t = ticket({ legs_count: 6, stake: 8 });
    const others = [ticket(), ticket()];
    const w = checkDiscipline(t, { settings, otherTickets: others });
    assert.equal(w.length, 3);
    assert.match(w[0], /6 sélections/);
    assert.match(w[1], /Mise de 8/);
    assert.match(w[2], /Déjà 2 ticket/);
  });

  it('signale le dépassement du budget mensuel', () => {
    const others = [ticket({ stake: 48, placed_at: '2026-12-01T10:00' })];
    const w = checkDiscipline(ticket({ stake: 4 }), { settings, otherTickets: others });
    assert.ok(w.some((m) => m.includes('Budget du mois')));
  });

  it('repère un match déjà joué dans un autre ticket, malgré accents et casse', () => {
    const t = ticket({ legs_count: 1, odds: 1.5, selections: [sel('Séville', 'Racing Santander')] });
    const other = ticket({ placed_at: '2026-12-18T10:00', selections: [sel('seville', 'Racing  Santander')] });
    const w = checkDiscipline(t, { settings, otherTickets: [other] });
    assert.deepEqual(w, ['Séville – Racing Santander est déjà dans un autre ticket.']);
  });

  it('contrôle que la cote totale correspond au produit des cotes', () => {
    const t = ticket({ legs_count: 2, odds: 4, selections: [sel('A', 'B', 1.5), sel('C', 'D', 1.5)] });
    const w = checkDiscipline(t, { settings, otherTickets: [] });
    assert.ok(w.some((m) => m.includes('produit des cotes (2.25)')));
  });
});

describe('normalizeTeam', () => {
  it('ignore accents, casse et ponctuation', () => {
    assert.equal(normalizeTeam("  Connah's Quay "), 'connah s quay');
    assert.equal(normalizeTeam('Espérance Sportive'), 'esperance sportive');
  });
});
