import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const config = {
  root,
  // 127.0.0.1 par défaut : l'app n'est visible que depuis ton ordinateur.
  host: process.env.HOST || '127.0.0.1',
  port: Number(process.env.PORT) || 3000,
  dbPath: path.resolve(root, process.env.DB_PATH || 'data/paris.db'),
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-5.4-mini',
  },
};
