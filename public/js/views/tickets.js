import { MARKETS, SELECTION_RESULTS, TICKET_STATUSES } from '/shared/markets.js';
import { api } from '../api.js';
import { dateTime, eur, eurSign, h, mount, odds, signClass, toast } from '../dom.js';

const FILTERS = [
  ['', 'Tous'],
  ['pending', 'En cours'],
  ['won', 'Gagnés'],
  ['lost', 'Perdus'],
];

let currentFilter = '';

const netOf = (t) => (t.status === 'pending' ? null : t.payout - (t.is_freebet ? 0 : t.stake));

function selectionRow(s) {
  return h(
    'li',
    { class: `leg leg--${s.result}` },
    h('span', { class: 'leg__match' }, `${s.home} – ${s.away}`, s.score ? h('span', { class: 'leg__score' }, ` ${s.score}`) : null),
    h('span', { class: 'leg__pick' }, s.label, h('span', { class: 'leg__market' }, ` ${MARKETS[s.market]}`)),
    h('span', { class: 'leg__odds' }, odds(s.odds)),
    h('span', { class: 'leg__result' }, SELECTION_RESULTS[s.result]),
  );
}

async function settle(ticket, status, refresh) {
  const { id, created_at, updated_at, kind, ...rest } = ticket;
  try {
    await api.updateTicket(id, { ...rest, status, payout: null });
    toast(`Ticket marqué « ${TICKET_STATUSES[status]} »`);
    refresh();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function remove(ticket, refresh) {
  if (!confirm('Supprimer ce ticket ? Cette action est définitive.')) return;
  try {
    await api.deleteTicket(ticket.id);
    toast('Ticket supprimé');
    refresh();
  } catch (err) {
    toast(err.message, 'error');
  }
}

function slip(t, refresh) {
  const net = netOf(t);
  const kind = t.legs_count === 1 ? 'Simple' : `Combiné de ${t.legs_count}`;
  return h(
    'details',
    { class: `slip slip--${t.status}` },
    h(
      'summary',
      { class: 'slip__face' },
      h(
        'span',
        { class: 'slip__main' },
        h('span', { class: 'slip__kind' }, kind, t.origin === 'ia' ? h('span', { class: 'tag' }, 'IA') : null),
        h('span', { class: 'slip__date' }, dateTime(t.placed_at)),
        h('span', { class: 'slip__odds' }, odds(t.boosted_odds ?? t.odds), t.boosted_odds ? h('span', { class: 'slip__boost' }, ` boostée de ${odds(t.odds)}`) : null),
      ),
      h(
        'span',
        { class: 'slip__stub' },
        h('span', { class: 'slip__status' }, TICKET_STATUSES[t.status]),
        h('span', { class: `slip__net ${signClass(net)}` }, net === null ? eur(t.stake) : eurSign(net)),
        h('span', { class: 'slip__stake' }, t.is_freebet ? `Freebet de ${eur(t.stake)}` : `Mise ${eur(t.stake)}`),
      ),
    ),
    h(
      'div',
      { class: 'slip__body' },
      t.selections.length
        ? h('ol', { class: 'legs' }, t.selections.map(selectionRow))
        : h('p', { class: 'muted' }, 'Détail des sélections non saisi.'),
      t.notes ? h('p', { class: 'slip__notes' }, t.notes) : null,
      t.ref ? h('p', { class: 'muted' }, `Référence Betclic ${t.ref}`) : null,
      h(
        'p',
        { class: 'actions' },
        t.status === 'pending'
          ? [
              h('button', { type: 'button', class: 'button', onclick: () => settle(t, 'won', refresh) }, 'Marquer gagné'),
              h('button', { type: 'button', class: 'button', onclick: () => settle(t, 'lost', refresh) }, 'Marquer perdu'),
              h('button', { type: 'button', class: 'button button--quiet', onclick: () => settle(t, 'void', refresh) }, 'Remboursé'),
            ]
          : null,
        h('a', { class: 'button button--quiet', href: `#/tickets/${t.id}/modifier` }, 'Modifier'),
        h('button', { type: 'button', class: 'button button--danger', onclick: () => remove(t, refresh) }, 'Supprimer'),
      ),
    ),
  );
}

export async function ticketsView(root) {
  const refresh = () => ticketsView(root);
  const tickets = await api.tickets(currentFilter);

  const filters = h(
    'div',
    { class: 'segmented', role: 'group', 'aria-label': 'Filtrer les tickets' },
    FILTERS.map(([value, label]) =>
      h(
        'button',
        {
          type: 'button',
          'aria-pressed': String(value === currentFilter),
          onclick: () => {
            currentFilter = value;
            refresh();
          },
        },
        label,
      ),
    ),
  );

  mount(
    root,
    h('div', { class: 'page-head' }, h('h1', {}, 'Tickets'), h('a', { class: 'button', href: '#/ajouter' }, 'Ajouter un ticket')),
    filters,
    tickets.length
      ? h('div', { class: 'slips' }, tickets.map((t) => slip(t, refresh)))
      : h('p', { class: 'lede' }, currentFilter ? 'Aucun ticket dans cette catégorie.' : 'Aucun ticket pour l’instant. Importe une capture pour commencer.'),
  );
}
