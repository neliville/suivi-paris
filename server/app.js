import path from 'node:path';
import express from 'express';
import { createRepo } from './repo.js';
import { importRouter } from './routes/import.js';
import { settingsRouter } from './routes/settings.js';
import { statsRouter } from './routes/stats.js';
import { ticketsRouter } from './routes/tickets.js';

// L'application reçoit ses dépendances (base, extracteur IA) : les tests peuvent
// ainsi utiliser une base en mémoire et un faux extracteur, sans clé ni réseau.
export function createApp({ db, extractor = null, root }) {
  const repo = createRepo(db);
  const app = express();

  app.disable('x-powered-by');

  app.use('/api/import', importRouter({ repo, extractor }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true, ai: Boolean(extractor) }));
  app.use('/api/tickets', ticketsRouter({ repo }));
  app.use('/api/stats', statsRouter({ repo }));
  app.use('/api/settings', settingsRouter({ repo }));

  // Sauvegarde complète en JSON (bonne habitude : exporter régulièrement).
  app.get('/api/export', (req, res) => {
    const stamp = new Date().toISOString().slice(0, 10);
    res.attachment(`suivi-paris-${stamp}.json`);
    res.json({ exported_at: new Date().toISOString(), settings: repo.getSettings(), tickets: repo.listTickets({ limit: 100000 }) });
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Route inconnue' }));

  if (root) {
    app.use('/shared', express.static(path.join(root, 'shared')));
    app.use(express.static(path.join(root, 'public')));
  }

  // Gestion d'erreurs centralisée : message lisible, jamais de trace technique côté client.
  // Une erreur avec un statut est prévue (message destiné à l'utilisatrice) ;
  // sans statut, c'est un bug : on le journalise et on masque le détail.
  app.use((err, req, res, next) => {
    const expected = Boolean(err.status || err.statusCode);
    const status = err.status || err.statusCode || 500;
    if (!expected) console.error(err);
    res.status(status).json({
      error: expected ? err.message : 'Erreur interne du serveur',
      ...(err.issues && { issues: err.issues }),
    });
  });

  return app;
}
