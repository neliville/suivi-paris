// Importe un fichier JSON de tickets dans la base.
// Usage : npm run seed            (fichier par défaut)
//         npm run seed -- chemin/vers/fichier.json
// Idempotent : un ticket déjà présent (même référence) est ignoré.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from '../server/config.js';
import { openDb } from '../server/db.js';
import { createRepo } from '../server/repo.js';
import { parse, ticketSchema } from '../server/validation.js';

export function seed(repo, tickets) {
  let added = 0;
  let skipped = 0;
  const existing = repo.listTickets({ limit: 100000 });
  for (const raw of tickets) {
    const ticket = parse(ticketSchema, raw);
    // Sans référence, on reconnaît un doublon à sa date, sa cote et sa mise.
    const duplicate = ticket.ref
      ? repo.findIdByRef(ticket.ref)
      : existing.some(
          (t) => !t.ref && t.placed_at === ticket.placed_at && t.odds === ticket.odds && t.stake === ticket.stake,
        );
    if (duplicate) {
      skipped += 1;
      continue;
    }
    repo.createTicket(ticket);
    added += 1;
  }
  return { added, skipped };
}

// fileURLToPath gère aussi les chemins Windows (C:\...).
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const file = path.resolve(process.argv[2] || path.join(config.root, 'seed/historique-betclic-2026-12.json'));
  const { tickets } = JSON.parse(fs.readFileSync(file, 'utf8'));
  const db = openDb(config.dbPath);
  const { added, skipped } = seed(createRepo(db), tickets);
  db.close();
  console.log(`${added} ticket(s) ajouté(s), ${skipped} déjà présent(s) — base : ${config.dbPath}`);
}
