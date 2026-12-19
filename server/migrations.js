import { MARKET_KEYS } from '../shared/markets.js';

const list = (values) => values.map((v) => `'${v}'`).join(', ');

// Une migration = un élément du tableau. Ne jamais modifier une migration déjà
// appliquée : en ajouter une nouvelle à la fin. Le numéro de version est stocké
// dans PRAGMA user_version.
export const migrations = [
  `
  CREATE TABLE tickets (
    id            INTEGER PRIMARY KEY,
    bookmaker     TEXT    NOT NULL DEFAULT 'betclic',
    ref           TEXT    UNIQUE,
    placed_at     TEXT,
    stake         REAL    NOT NULL CHECK (stake > 0),
    is_freebet    INTEGER NOT NULL DEFAULT 0 CHECK (is_freebet IN (0, 1)),
    odds          REAL    NOT NULL CHECK (odds >= 1),
    boosted_odds  REAL             CHECK (boosted_odds IS NULL OR boosted_odds >= 1),
    legs_count    INTEGER NOT NULL CHECK (legs_count >= 1),
    status        TEXT    NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'won', 'lost', 'void', 'cashout')),
    payout        REAL    NOT NULL DEFAULT 0 CHECK (payout >= 0),
    origin        TEXT    NOT NULL DEFAULT 'perso' CHECK (origin IN ('perso', 'ia')),
    notes         TEXT,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX idx_tickets_placed_at ON tickets (placed_at);

  CREATE TABLE selections (
    id             INTEGER PRIMARY KEY,
    ticket_id      INTEGER NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
    position       INTEGER NOT NULL,
    event_at       TEXT,
    competition    TEXT,
    home           TEXT    NOT NULL,
    away           TEXT    NOT NULL,
    market         TEXT    NOT NULL CHECK (market IN (${list(MARKET_KEYS)})),
    label          TEXT    NOT NULL,
    odds           REAL    NOT NULL CHECK (odds >= 1),
    is_bet_builder INTEGER NOT NULL DEFAULT 0 CHECK (is_bet_builder IN (0, 1)),
    result         TEXT    NOT NULL DEFAULT 'pending'
                   CHECK (result IN ('pending', 'won', 'lost', 'void')),
    score          TEXT,
    UNIQUE (ticket_id, position)
  );

  CREATE INDEX idx_selections_match ON selections (home, away);

  CREATE TABLE settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  INSERT INTO settings (key, value) VALUES
    ('monthly_budget', '50'),
    ('max_stake', '5'),
    ('max_tickets_per_day', '2'),
    ('max_legs', '4');
  `,
];
