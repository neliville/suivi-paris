import assert from 'node:assert/strict';
import fs from 'node:fs';
import { beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';
import { createRepo } from '../server/repo.js';
import { seed } from '../scripts/seed.js';

const validTicket = {
  ref: 'abc123',
  placed_at: '2026-12-19T17:00',
  stake: 2,
  odds: 2.25,
  status: 'pending',
  selections: [
    { event_at: '2026-12-19T20:45', home: 'Roma', away: 'Juventus', market: 'double_chance', label: 'Roma ou Nul', odds: 1.5 },
    { event_at: '2026-12-19T18:30', home: 'Liverpool', away: 'Tottenham', market: 'double_chance', label: 'Liverpool ou Nul', odds: 1.5 },
  ],
};

let app;
let db;

beforeEach(() => {
  db = openDb(':memory:');
  app = createApp({ db });
});

describe('API tickets', () => {
  it('crée, relit, règle puis supprime un ticket', async () => {
    const created = await request(app).post('/api/tickets').send(validTicket).expect(201);
    const { id, legs_count, payout } = created.body.ticket;
    assert.equal(legs_count, 2);
    assert.equal(payout, 0);
    assert.deepEqual(created.body.warnings, []);

    const got = await request(app).get(`/api/tickets/${id}`).expect(200);
    assert.equal(got.body.selections.length, 2);
    assert.equal(got.body.selections[0].home, 'Roma');

    // Passer le ticket à "gagné" sans saisir de gain : calcul automatique mise × cote.
    const settled = await request(app)
      .put(`/api/tickets/${id}`)
      .send({ ...validTicket, status: 'won', payout: null })
      .expect(200);
    assert.equal(settled.body.ticket.payout, 4.5);

    await request(app).delete(`/api/tickets/${id}`).expect(204);
    await request(app).get(`/api/tickets/${id}`).expect(404);
  });

  it('refuse un ticket invalide avec des messages précis', async () => {
    const res = await request(app)
      .post('/api/tickets')
      .send({ ...validTicket, stake: -1, legs_count: 3 })
      .expect(400);
    const paths = res.body.issues.map((i) => i.path);
    assert.ok(paths.includes('stake'));
    assert.ok(paths.includes('legs_count'));
  });

  it('refuse une référence Betclic déjà enregistrée', async () => {
    await request(app).post('/api/tickets').send(validTicket).expect(201);
    const res = await request(app).post('/api/tickets').send(validTicket).expect(409);
    assert.match(res.body.error, /déjà enregistré/);
  });

  it('avertit quand un match est déjà dans un autre ticket', async () => {
    await request(app).post('/api/tickets').send(validTicket).expect(201);
    const res = await request(app)
      .post('/api/tickets/check')
      .send({ ...validTicket, ref: 'autre', odds: 1.5, selections: [validTicket.selections[0]] })
      .expect(200);
    assert.ok(res.body.warnings.some((w) => w.includes('Roma – Juventus')));
  });

  it('met à jour les réglages et rejette une valeur invalide', async () => {
    const res = await request(app).put('/api/settings').send({ max_legs: 3 }).expect(200);
    assert.equal(res.body.max_legs, 3);
    await request(app).put('/api/settings').send({ max_legs: -2 }).expect(400);
  });
});

describe('Statistiques sur l’historique réel', () => {
  it('retrouve les chiffres calculés à la main sur les 26 tickets', async () => {
    const { tickets } = JSON.parse(fs.readFileSync(new URL('../seed/historique-betclic-2026-12.json', import.meta.url)));
    seed(createRepo(db), tickets);

    const { body } = await request(app).get('/api/stats').expect(200);
    assert.equal(body.summary.settled, 26);
    assert.equal(body.summary.won, 4);
    assert.equal(body.summary.staked, 45.68);
    assert.equal(body.summary.payout, 32.6);
    assert.equal(body.summary.net, -13.08);

    const net = Object.fromEntries(body.by_legs.map((g) => [g.key, g.net]));
    assert.deepEqual(net, { '3-4': 9.99, '5-6': -12.97, '7+': -10.1 });

    const btts = body.by_market.find((m) => m.key === 'btts');
    assert.equal(btts.count, 12);
    assert.equal(btts.won, 7);
  });

  it('ne duplique rien si on relance l’import', () => {
    const { tickets } = JSON.parse(fs.readFileSync(new URL('../seed/historique-betclic-2026-12.json', import.meta.url)));
    const repo = createRepo(db);
    assert.deepEqual(seed(repo, tickets), { added: 26, skipped: 0 });
    assert.deepEqual(seed(repo, tickets), { added: 0, skipped: 26 });
  });
});

describe('Import de captures', () => {
  const image = 'data:image/png;base64,iVBORw0KGgo=';

  it('répond 503 tant qu’aucune clé OpenAI n’est configurée', async () => {
    const res = await request(app).post('/api/import/screenshot').send({ image }).expect(503);
    assert.match(res.body.error, /OPENAI_API_KEY/);
  });

  it('renvoie des brouillons validés, sans rien enregistrer', async () => {
    const fakeExtractor = async (img, { today }) => {
      assert.equal(img, image);
      assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
      return [
        { ...validTicket, ref: 'ok1', legs_count: 2, boosted_odds: null, is_freebet: false, payout: 0 },
        { ...validTicket, ref: 'ko1', stake: 0, legs_count: 2, boosted_odds: null, is_freebet: false, payout: 0 },
      ];
    };
    const appWithAi = createApp({ db, extractor: fakeExtractor });
    const { body } = await request(appWithAi).post('/api/import/screenshot').send({ image }).expect(200);

    assert.equal(body.drafts.length, 2);
    assert.deepEqual(body.drafts[0].issues, []);
    assert.ok(body.drafts[1].issues.some((i) => i.path === 'stake'));

    const list = await request(appWithAi).get('/api/tickets').expect(200);
    assert.equal(list.body.length, 0);
  });

  it('refuse un fichier qui n’est pas une image', async () => {
    const appWithAi = createApp({ db, extractor: async () => [] });
    await request(appWithAi).post('/api/import/screenshot').send({ image: 'data:text/plain;base64,AAAA' }).expect(400);
  });
});
