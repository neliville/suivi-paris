import { Router } from 'express';
import { parse, settingsSchema } from '../validation.js';

export function settingsRouter({ repo }) {
  const router = Router();

  router.get('/', (req, res) => res.json(repo.getSettings()));

  router.put('/', (req, res) => {
    res.json(repo.updateSettings(parse(settingsSchema, req.body)));
  });

  return router;
}
