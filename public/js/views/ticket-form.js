import { MARKETS, ORIGINS, SELECTION_RESULTS, TICKET_STATUSES } from '/shared/markets.js';
import { api } from '../api.js';
import { h, mount, notice, odds, toNumber, toast } from '../dom.js';

const options = (map, selected) =>
  Object.entries(map).map(([value, label]) => h('option', { value, selected: value === selected }, label));

const splitDateTime = (iso) => {
  if (!iso) return ['', ''];
  const [d, t = ''] = iso.split('T');
  return [d, t];
};

const joinDateTime = (d, t) => (d ? (t ? `${d}T${t}` : d) : null);

const field = (label, input, hint) =>
  h('label', { class: 'field' }, h('span', { class: 'field__label' }, label), input, hint ? h('span', { class: 'field__hint' }, hint) : null);

const todayParts = () => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return [`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`, `${pad(now.getHours())}:${pad(now.getMinutes())}`];
};

function selectionFieldset(s = {}, onChange, onRemove) {
  const [d, t] = splitDateTime(s.event_at);
  const fs = h(
    'fieldset',
    { class: 'leg-form' },
    h('legend', {}, 'Sélection'),
    h(
      'div',
      { class: 'grid grid--leg' },
      field('Domicile', h('input', { name: 'home', value: s.home ?? '', required: true, autocomplete: 'off' })),
      field('Extérieur', h('input', { name: 'away', value: s.away ?? '', required: true, autocomplete: 'off' })),
      field('Type de pari', h('select', { name: 'market' }, options(MARKETS, s.market ?? 'over_goals'))),
      field('Pari tel qu’affiché', h('input', { name: 'label', value: s.label ?? '', required: true, placeholder: 'Ex. + de 1,5' })),
      field('Cote', h('input', { name: 'odds', value: s.odds ? String(s.odds).replace('.', ',') : '', inputmode: 'decimal', required: true })),
      field('Résultat', h('select', { name: 'result' }, options(SELECTION_RESULTS, s.result ?? 'pending'))),
      field('Date du match', h('input', { name: 'event_date', type: 'date', value: d })),
      field('Heure', h('input', { name: 'event_time', type: 'time', value: t })),
      field('Score', h('input', { name: 'score', value: s.score ?? '', placeholder: 'Ex. 2-1' })),
      field('Compétition', h('input', { name: 'competition', value: s.competition ?? '' })),
    ),
    h(
      'div',
      { class: 'leg-form__foot' },
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'is_bet_builder', checked: Boolean(s.is_bet_builder) }), 'MyCombi'),
      h('button', { type: 'button', class: 'button button--quiet', onclick: () => { fs.remove(); onRemove(); } }, 'Retirer cette sélection'),
    ),
  );
  fs.addEventListener('input', onChange);
  return fs;
}

function readSelection(fs) {
  const v = (name) => fs.querySelector(`[name="${name}"]`);
  return {
    home: v('home').value,
    away: v('away').value,
    market: v('market').value,
    label: v('label').value,
    odds: toNumber(v('odds').value),
    result: v('result').value,
    event_at: joinDateTime(v('event_date').value, v('event_time').value),
    score: v('score').value || null,
    competition: v('competition').value || null,
    is_bet_builder: v('is_bet_builder').checked,
  };
}

/**
 * Formulaire de ticket réutilisé pour l'ajout, la modification et la relecture d'un import.
 * onSaved(ticket, warnings) est appelé après un enregistrement réussi.
 */
export function ticketForm({ initial = {}, ticketId = null, submitLabel = 'Enregistrer le ticket', onSaved }) {
  const [pd, pt] = initial.placed_at !== undefined ? splitDateTime(initial.placed_at) : todayParts();
  const feedback = h('div', { class: 'feedback', 'aria-live': 'polite' });
  const product = h('p', { class: 'product muted' });
  const legsList = h('div', { class: 'legs-form' });

  const form = h(
    'form',
    { class: 'ticket-form', novalidate: true },
    h(
      'div',
      { class: 'grid' },
      field('Mise (€)', h('input', { name: 't-stake', value: initial.stake ? String(initial.stake).replace('.', ',') : '', inputmode: 'decimal', required: true })),
      field('Cote totale', h('input', { name: 't-odds', value: initial.odds ? String(initial.odds).replace('.', ',') : '', inputmode: 'decimal', required: true })),
      field('Cote boostée', h('input', { name: 't-boosted_odds', value: initial.boosted_odds ? String(initial.boosted_odds).replace('.', ',') : '', inputmode: 'decimal' }), 'Si Multiboost ou cote boostée'),
      field('Nombre de sélections', h('input', { name: 't-legs_count', type: 'number', min: 1, value: initial.legs_count ?? '' }), 'Calculé tout seul si tu saisis le détail'),
      field('Statut', h('select', { name: 't-status' }, options(TICKET_STATUSES, initial.status ?? 'pending'))),
      field('Gains (€)', h('input', { name: 't-payout', value: initial.payout ? String(initial.payout).replace('.', ',') : '', inputmode: 'decimal' }), 'Vide = calcul automatique'),
      field('Date du pari', h('input', { name: 't-placed_date', type: 'date', value: pd })),
      field('Heure', h('input', { name: 't-placed_time', type: 'time', value: pt })),
      field('Origine', h('select', { name: 't-origin' }, options(ORIGINS, initial.origin ?? 'perso'))),
      field('Référence Betclic', h('input', { name: 't-ref', value: initial.ref ?? '', autocomplete: 'off' })),
    ),
    h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 't-is_freebet', checked: Boolean(initial.is_freebet) }), 'Pari joué avec un freebet'),
    field('Notes', h('textarea', { name: 't-notes', rows: 2 }, initial.notes ?? '')),
    h('h2', { class: 'legs-title' }, 'Détail des sélections'),
    legsList,
    h('p', {}, h('button', { type: 'button', class: 'button button--quiet', onclick: () => addLeg() }, 'Ajouter une sélection')),
    product,
    feedback,
    h(
      'p',
      { class: 'actions' },
      h('button', { type: 'submit', class: 'button' }, submitLabel),
      h('button', { type: 'button', class: 'button button--quiet', onclick: () => check() }, 'Vérifier sans enregistrer'),
    ),
  );

  const val = (name) => form.querySelector(`[name="t-${name}"]`);

  function updateProduct() {
    const legs = [...legsList.children].map(readSelection);
    if (!legs.length) {
      product.textContent = '';
      return;
    }
    const p = legs.reduce((acc, s) => acc * (s.odds || 1), 1);
    product.textContent = `${legs.length} sélection(s), produit des cotes : ${odds(p)}`;
  }

  function addLeg(s) {
    legsList.append(selectionFieldset(s, updateProduct, updateProduct));
    updateProduct();
  }

  (initial.selections ?? []).forEach(addLeg);

  function read() {
    const selections = [...legsList.children].map(readSelection);
    const legs = toNumber(val('legs_count').value);
    return {
      stake: toNumber(val('stake').value),
      odds: toNumber(val('odds').value),
      boosted_odds: toNumber(val('boosted_odds').value),
      legs_count: selections.length ? selections.length : legs ?? undefined,
      status: val('status').value,
      payout: toNumber(val('payout').value),
      placed_at: joinDateTime(val('placed_date').value, val('placed_time').value),
      origin: val('origin').value,
      ref: val('ref').value || null,
      is_freebet: val('is_freebet').checked,
      notes: val('notes').value || null,
      selections,
    };
  }

  function showIssues(err) {
    const items = err.issues?.length ? err.issues.map((i) => `${i.path || 'ticket'} : ${i.message}`) : [];
    mount(feedback, notice('error', err.message, items));
  }

  async function check() {
    try {
      const { warnings } = await api.checkTicket({ ...read(), id: ticketId });
      mount(feedback, warnings.length ? notice('warning', 'Points de vigilance', warnings) : notice('ok', 'Rien à signaler : le ticket respecte tes règles.'));
    } catch (err) {
      showIssues(err);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = read();
    try {
      const { ticket, warnings } = ticketId ? await api.updateTicket(ticketId, data) : await api.createTicket(data);
      onSaved?.(ticket, warnings);
    } catch (err) {
      showIssues(err);
    }
  });

  return form;
}

function savedToast(warnings, verb) {
  toast(warnings.length ? `Ticket ${verb}. À surveiller : ${warnings.join(' ')}` : `Ticket ${verb}.`, warnings.length ? 'warning' : 'info');
}

export async function newTicketView(root) {
  mount(
    root,
    h('h1', {}, 'Ajouter un ticket'),
    h('p', { class: 'lede' }, 'Le détail des sélections est facultatif, mais c’est lui qui permet d’analyser tes types de paris.'),
    ticketForm({
      onSaved: (t, warnings) => {
        savedToast(warnings, 'enregistré');
        location.hash = '#/tickets';
      },
    }),
  );
}

export async function editTicketView(root, id) {
  const ticket = await api.ticket(id);
  mount(
    root,
    h('h1', {}, 'Modifier le ticket'),
    ticketForm({
      initial: ticket,
      ticketId: ticket.id,
      submitLabel: 'Enregistrer les modifications',
      onSaved: (t, warnings) => {
        savedToast(warnings, 'modifié');
        location.hash = '#/tickets';
      },
    }),
  );
}
