import { createApp } from './app.js';
import { config } from './config.js';
import { openDb } from './db.js';
import { createOpenAIExtractor } from './services/extractor.js';

const db = openDb(config.dbPath);
const extractor = createOpenAIExtractor(config.openai);
const app = createApp({ db, extractor, root: config.root });

const server = app.listen(config.port, config.host, () => {
  console.log(`Suivi Paris : http://${config.host === '0.0.0.0' ? 'localhost' : config.host}:${config.port}`);
  console.log(extractor ? `Import IA actif (${config.openai.model})` : 'Import IA inactif : pas de clé OpenAI');
});

// Arrêt propre : la base SQLite est fermée correctement.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}
