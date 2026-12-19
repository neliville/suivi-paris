import { z } from 'zod';
import { MARKET_KEYS, ORIGINS, SELECTION_RESULTS, TICKET_STATUSES } from '../shared/markets.js';

// Date locale "AAAA-MM-JJ" ou "AAAA-MM-JJTHH:MM" (heure de Paris, sans fuseau).
const localDateTime = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/, 'Format attendu : AAAA-MM-JJ ou AAAA-MM-JJTHH:MM');

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const odds = z.number().min(1, 'Une cote est au moins 1').max(100000);

export const selectionSchema = z.object({
  event_at: localDateTime.nullish().transform((v) => v ?? null),
  competition: optionalText(80),
  home: z.string().trim().min(1, 'Équipe à domicile requise').max(80),
  away: z.string().trim().min(1, 'Équipe à l’extérieur requise').max(80),
  market: z.enum(MARKET_KEYS),
  label: z.string().trim().min(1, 'Libellé du pari requis').max(160),
  odds,
  is_bet_builder: z.boolean().default(false),
  result: z.enum(Object.keys(SELECTION_RESULTS)).default('pending'),
  score: optionalText(20),
});

export const ticketSchema = z
  .object({
    bookmaker: z.string().trim().min(1).max(40).default('betclic'),
    ref: optionalText(64),
    placed_at: localDateTime.nullish().transform((v) => v ?? null),
    stake: z.number().positive('La mise doit être positive').max(100000),
    is_freebet: z.boolean().default(false),
    odds,
    boosted_odds: odds.nullish().transform((v) => v ?? null),
    legs_count: z.number().int().min(1).max(60).optional(),
    status: z.enum(Object.keys(TICKET_STATUSES)).default('pending'),
    payout: z.number().min(0).nullish().transform((v) => v ?? null),
    origin: z.enum(Object.keys(ORIGINS)).default('perso'),
    notes: optionalText(1000),
    selections: z.array(selectionSchema).max(60).default([]),
  })
  .superRefine((t, ctx) => {
    if (t.selections.length && t.legs_count && t.legs_count !== t.selections.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['legs_count'],
        message: `${t.legs_count} sélections annoncées mais ${t.selections.length} saisies`,
      });
    }
    if (t.status === 'cashout' && t.payout === null) {
      ctx.addIssue({ code: 'custom', path: ['payout'], message: 'Montant du cash out requis' });
    }
  })
  .transform((t) => ({ ...t, legs_count: t.legs_count ?? (t.selections.length || 1) }));

export const settingsSchema = z
  .object({
    monthly_budget: z.number().min(0).max(100000),
    max_stake: z.number().min(0).max(100000),
    max_tickets_per_day: z.number().int().min(0).max(100),
    max_legs: z.number().int().min(0).max(60),
  })
  .partial();

export class ValidationError extends Error {
  constructor(issues) {
    super('Données invalides');
    this.status = 400;
    this.issues = issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  }
}

export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) throw new ValidationError(result.error.issues);
  return result.data;
}
