import { Router } from 'express';
import { byLegs, byMarket, byMonth, byOrigin, summarize } from '../domain.js';

export function statsRouter({ repo }) {
  const router = Router();

  router.get('/', (req, res) => {
    const tickets = repo.listTickets({ limit: 100000 });
    res.json({
      summary: summarize(tickets),
      by_legs: byLegs(tickets),
      by_origin: byOrigin(tickets),
      by_month: byMonth(tickets),
      by_market: byMarket(repo.allSelections()),
      detailed_tickets: tickets.filter((t) => t.selections.length).length,
    });
  });

  return router;
}
