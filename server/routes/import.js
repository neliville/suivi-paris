import express, { Router } from 'express';
import { checkDiscipline } from '../domain.js';
import { ticketSchema } from '../validation.js';

const IMAGE_DATA_URL = /^data:image\/(png|jpe?g|webp);base64,/;

const todayInParis = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(new Date());

export function importRouter({ repo, extractor }) {
  const router = Router();

  // Les captures sont lourdes : limite relevée pour cette route uniquement.
  router.post('/screenshot', express.json({ limit: '15mb' }), async (req, res) => {
    if (!extractor) {
      throw Object.assign(new Error('Clé OpenAI absente : renseigne OPENAI_API_KEY dans le fichier .env'), {
        status: 503,
      });
    }
    const { image } = req.body ?? {};
    if (typeof image !== 'string' || !IMAGE_DATA_URL.test(image)) {
      throw Object.assign(new Error('Image PNG, JPEG ou WebP attendue'), { status: 400 });
    }

    let raw;
    try {
      raw = await extractor(image, { today: todayInParis() });
    } catch (err) {
      // Clé invalide, quota dépassé, modèle inconnu… : message clair, statut 502.
      console.error('Extraction OpenAI :', err.message);
      throw Object.assign(new Error(`L'API OpenAI n'a pas pu lire la capture : ${err.message}`), { status: 502 });
    }
    const settings = repo.getSettings();
    const otherTickets = repo.listTickets({ limit: 2000 });

    // Chaque brouillon est validé ; les erreurs sont renvoyées pour correction, pas cachées.
    const drafts = raw.map((draft) => {
      const parsed = ticketSchema.safeParse(draft);
      const issues = parsed.success
        ? []
        : parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
      const warnings = parsed.success ? checkDiscipline(parsed.data, { settings, otherTickets }) : [];
      return {
        draft,
        issues,
        warnings,
        already_saved: Boolean(repo.findIdByRef(draft.ref)),
      };
    });

    res.json({ drafts });
  });

  return router;
}
