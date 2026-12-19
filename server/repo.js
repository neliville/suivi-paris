// Accès aux données : seul fichier qui écrit du SQL pour les tickets.
import { defaultPayout } from './domain.js';

const bool = (v) => (v ? 1 : 0);

function rowToTicket(row) {
  return { ...row, is_freebet: Boolean(row.is_freebet) };
}

function rowToSelection(row) {
  const { ticket_id, ...rest } = row;
  return { ...rest, is_bet_builder: Boolean(row.is_bet_builder) };
}

export function createRepo(db) {
  const stmts = {
    insertTicket: db.prepare(`
      INSERT INTO tickets (bookmaker, ref, placed_at, stake, is_freebet, odds, boosted_odds,
                           legs_count, status, payout, origin, notes)
      VALUES (@bookmaker, @ref, @placed_at, @stake, @is_freebet, @odds, @boosted_odds,
              @legs_count, @status, @payout, @origin, @notes)`),
    updateTicket: db.prepare(`
      UPDATE tickets SET bookmaker = @bookmaker, ref = @ref, placed_at = @placed_at, stake = @stake,
             is_freebet = @is_freebet, odds = @odds, boosted_odds = @boosted_odds,
             legs_count = @legs_count, status = @status, payout = @payout, origin = @origin,
             notes = @notes, updated_at = datetime('now')
      WHERE id = @id`),
    insertSelection: db.prepare(`
      INSERT INTO selections (ticket_id, position, event_at, competition, home, away, market,
                              label, odds, is_bet_builder, result, score)
      VALUES (@ticket_id, @position, @event_at, @competition, @home, @away, @market,
              @label, @odds, @is_bet_builder, @result, @score)`),
    deleteSelections: db.prepare('DELETE FROM selections WHERE ticket_id = ?'),
    getTicket: db.prepare('SELECT * FROM tickets WHERE id = ?'),
    getByRef: db.prepare('SELECT id FROM tickets WHERE ref = ?'),
    deleteTicket: db.prepare('DELETE FROM tickets WHERE id = ?'),
    selectionsOf: db.prepare('SELECT * FROM selections WHERE ticket_id = ? ORDER BY position'),
    allSelections: db.prepare('SELECT * FROM selections ORDER BY ticket_id, position'),
    settings: db.prepare('SELECT key, value FROM settings'),
    upsertSetting: db.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT (key) DO UPDATE SET value = excluded.value`),
  };

  function toRow(t) {
    return {
      ...t,
      is_freebet: bool(t.is_freebet),
      payout: t.payout ?? defaultPayout(t),
    };
  }

  function writeSelections(ticketId, selections) {
    stmts.deleteSelections.run(ticketId);
    selections.forEach((s, i) =>
      stmts.insertSelection.run({
        ...s,
        ticket_id: ticketId,
        position: i + 1,
        is_bet_builder: bool(s.is_bet_builder),
      }),
    );
  }

  const repo = {
    getTicket(id) {
      const row = stmts.getTicket.get(id);
      if (!row) return null;
      return { ...rowToTicket(row), selections: stmts.selectionsOf.all(id).map(rowToSelection) };
    },

    findIdByRef(ref) {
      return ref ? (stmts.getByRef.get(ref)?.id ?? null) : null;
    },

    listTickets({ status, limit = 500 } = {}) {
      const where = status ? 'WHERE status = @status' : '';
      const rows = db
        .prepare(
          `SELECT * FROM tickets ${where}
           ORDER BY placed_at IS NULL, placed_at DESC, id DESC LIMIT @limit`,
        )
        .all({ status, limit });
      const byTicket = new Map();
      for (const s of stmts.allSelections.all()) {
        if (!byTicket.has(s.ticket_id)) byTicket.set(s.ticket_id, []);
        byTicket.get(s.ticket_id).push(rowToSelection(s));
      }
      return rows.map((r) => ({ ...rowToTicket(r), selections: byTicket.get(r.id) || [] }));
    },

    allSelections() {
      return stmts.allSelections.all().map((r) => ({ ...rowToSelection(r), ticket_id: r.ticket_id }));
    },

    createTicket: db.transaction((ticket) => {
      const { selections, ...fields } = ticket;
      const { lastInsertRowid } = stmts.insertTicket.run(toRow(fields));
      writeSelections(lastInsertRowid, selections);
      return repo.getTicket(lastInsertRowid);
    }),

    updateTicket: db.transaction((id, ticket) => {
      const { selections, ...fields } = ticket;
      const { changes } = stmts.updateTicket.run({ ...toRow(fields), id });
      if (!changes) return null;
      writeSelections(id, selections);
      return repo.getTicket(id);
    }),

    deleteTicket(id) {
      return stmts.deleteTicket.run(id).changes > 0;
    },

    getSettings() {
      return Object.fromEntries(stmts.settings.all().map(({ key, value }) => [key, Number(value)]));
    },

    updateSettings: db.transaction((values) => {
      for (const [key, value] of Object.entries(values)) stmts.upsertSetting.run(key, String(value));
      return repo.getSettings();
    }),
  };

  return repo;
}
