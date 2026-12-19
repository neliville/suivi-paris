// Lecture d'une capture de ticket Betclic avec l'API OpenAI (sortie JSON structurée).
// Le résultat n'est jamais enregistré directement : l'utilisatrice le relit d'abord.
import OpenAI from 'openai';
import { MARKETS, MARKET_KEYS } from '../../shared/markets.js';

const nullable = (type) => ({ type: [type, 'null'] });

const selectionJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['event_at', 'competition', 'home', 'away', 'market', 'label', 'odds', 'is_bet_builder', 'result', 'score'],
  properties: {
    event_at: { ...nullable('string'), description: 'AAAA-MM-JJTHH:MM, heure affichée' },
    competition: nullable('string'),
    home: { type: 'string' },
    away: { type: 'string' },
    market: { type: 'string', enum: MARKET_KEYS },
    label: { type: 'string', description: 'Libellé du pari tel qu’affiché, ex. "Shamakhi FK / Nul & Oui"' },
    odds: { type: 'number' },
    is_bet_builder: { type: 'boolean', description: 'true si la sélection est un MyCombi' },
    result: { type: 'string', enum: ['pending', 'won', 'lost', 'void'] },
    score: { ...nullable('string'), description: 'Score affiché, ex. "1-2"' },
  },
};

const ticketJsonSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['ref', 'placed_at', 'stake', 'is_freebet', 'odds', 'boosted_odds', 'legs_count', 'status', 'payout', 'selections'],
  properties: {
    ref: nullable('string'),
    placed_at: { ...nullable('string'), description: 'AAAA-MM-JJTHH:MM, date en bas du ticket' },
    stake: { type: 'number' },
    is_freebet: { type: 'boolean' },
    odds: { type: 'number', description: 'Cote totale avant boost' },
    boosted_odds: { ...nullable('number'), description: 'Cote après boost (Multiboost), sinon null' },
    legs_count: { type: 'integer', description: 'Nombre entre parenthèses après "Combiné", 1 pour un simple' },
    status: { type: 'string', enum: ['pending', 'won', 'lost', 'void', 'cashout'] },
    payout: { type: 'number', description: 'Gains affichés (0 si perdu)' },
    selections: { type: 'array', items: selectionJsonSchema },
  },
};

export const extractionSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['tickets'],
  properties: { tickets: { type: 'array', items: ticketJsonSchema } },
};

export function buildInstructions(today) {
  const markets = Object.entries(MARKETS)
    .map(([k, v]) => `- ${k} : ${v}`)
    .join('\n');
  return `Tu lis des captures d'écran de l'historique de paris Betclic et tu les transcris en JSON.
Date du jour : ${today}. Convertis "Aujourd'hui", "Hier" et "Jeu. 17/12" en dates réelles.

Règles :
- Transcris uniquement ce qui est visible. N'invente jamais une valeur : mets null si elle n'est pas lisible.
- Un ticket replié (sans le détail des matchs) a une liste "selections" vide, mais garde legs_count.
- Un ticket coupé en haut ou en bas de l'image n'est transcrit que si sa cote totale ET sa mise sont visibles.
- Statut du ticket : "Gagné" = won, "Perdu" = lost, sinon pending.
- Résultat d'une sélection : libellé vert = won, rouge = lost, sinon pending.
- Mise avec une icône "F" = freebet (is_freebet = true).
- Cote barrée suivie d'une cote orange ou jaune = boost : odds = cote barrée, boosted_odds = nouvelle cote.
- Une sélection MyCombi qui regroupe plusieurs conditions est UNE seule sélection (is_bet_builder = true) ;
  son label réunit les conditions, ex. "Elversberg ou Nul + de 1,5".
- Types de pari (champ market) :
${markets}
  "Équipe / Nul & Oui" = dc_btts ; "Équipe / Nul & + de 1,5" = dc_goals ; "+ de 1,5" seul = over_goals ;
  "1ère mi-temps - Nombre total de buts" = halftime_goals ; un MyCombi "Équipe ou Nul" + "+ de 1,5" = dc_goals ;
  un MyCombi "Équipe" (résultat) + buts = result_goals.
- Les nombres utilisent un point décimal (1,46 devient 1.46).`;
}

export function createOpenAIExtractor({ apiKey, model, client } = {}) {
  if (!client && !apiKey) return null;
  const openai = client ?? new OpenAI({ apiKey });

  return async function extract(imageDataUrl, { today }) {
    const response = await openai.responses.create({
      model,
      instructions: buildInstructions(today),
      input: [
        {
          role: 'user',
          content: [
            { type: 'input_text', text: 'Transcris tous les tickets visibles sur cette capture.' },
            { type: 'input_image', image_url: imageDataUrl, detail: 'high' },
          ],
        },
      ],
      text: {
        format: { type: 'json_schema', name: 'betclic_tickets', strict: true, schema: extractionSchema },
      },
    });
    return JSON.parse(response.output_text).tickets;
  };
}
