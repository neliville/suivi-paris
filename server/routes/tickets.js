import { Router } from 'express';
import { checkDiscipline } from '../domain.js';
import { parse, ticketSchema } from '../validation.js';

const notFound = () => Object.assign(new Error('Ticket introuvable'), { status: 404 });

export function ticketsRouter({ repo }) {
  const router = Router();

  const warningsFor = (ticket, excludeId) =>
    checkDiscipline(ticket, {
      settings: repo.getSettings(),
      otherTickets: repo.listTickets({ limit: 2000 }).filter((t) => t.id !== excludeId),
    });

  router.get('/', (req, res) => {
    const { status } = req.query;
    res.json(repo.listTickets({ status: status || undefined }));
  });

  // Vérifie un ticket sans l'enregistrer (avertissements de discipline).
  router.post('/check', (req, res) => {
    const ticket = parse(ticketSchema, req.body);
    res.json({ warnings: warningsFor(ticket, Number(req.body.id) || undefined) });
  });

  router.get('/:id', (req, res) => {
    const ticket = repo.getTicket(Number(req.params.id));
    if (!ticket) throw notFound();
    res.json(ticket);
  });

  router.post('/', (req, res) => {
    const data = parse(ticketSchema, req.body);
    if (repo.findIdByRef(data.ref)) {
      throw Object.assign(new Error(`Le ticket ${data.ref} est déjà enregistré`), { status: 409 });
    }
    const warnings = warningsFor(data);
    res.status(201).json({ ticket: repo.createTicket(data), warnings });
  });

  router.put('/:id', (req, res) => {
    const id = Number(req.params.id);
    const data = parse(ticketSchema, req.body);
    const existing = repo.findIdByRef(data.ref);
    if (existing && existing !== id) {
      throw Object.assign(new Error(`La référence ${data.ref} appartient à un autre ticket`), { status: 409 });
    }
    const ticket = repo.updateTicket(id, data);
    if (!ticket) throw notFound();
    res.json({ ticket, warnings: warningsFor(data, id) });
  });

  router.delete('/:id', (req, res) => {
    if (!repo.deleteTicket(Number(req.params.id))) throw notFound();
    res.status(204).end();
  });

  return router;
}
