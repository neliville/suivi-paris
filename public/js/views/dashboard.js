import { MARKETS, ORIGINS } from '/shared/markets.js';
import { api } from '../api.js';
import { eur, eurSign, h, mount, pct, pctSign, signClass } from '../dom.js';

const LEGS_LABELS = { 1: 'Simple', 2: '2 sélections', '3-4': '3 à 4 sélections', '5-6': '5 à 6 sélections', '7+': '7 sélections et plus' };

function monthLabel(key) {
  const [y, m] = key.split('-');
  return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
}

// Barre divergente : à droite si gain, à gauche si perte, proportionnelle au plus grand écart.
function netBar(net, max) {
  const width = max ? Math.min(50, (Math.abs(net) / max) * 50) : 0;
  return h(
    'span',
    { class: 'netbar', 'aria-hidden': 'true' },
    h('span', {
      class: `netbar__fill ${signClass(net)}`,
      style: net >= 0 ? `left:50%;width:${width}%` : `right:50%;width:${width}%`,
    }),
  );
}

function groupTable(caption, rows, labelOf) {
  const max = Math.max(...rows.map((r) => Math.abs(r.net)), 0);
  return h(
    'div',
    { class: 'table-scroll' },
    h(
    'table',
    { class: 'ledger' },
    h('caption', {}, caption),
    h(
      'thead',
      {},
      h('tr', {}, h('th', { scope: 'col' }, ''), h('th', { scope: 'col' }, 'Tickets'), h('th', { scope: 'col' }, 'Gagnés'),
        h('th', { scope: 'col' }, 'Misé'), h('th', { scope: 'col' }, 'Net'), h('th', { scope: 'col', class: 'col-bar' }, h('span', { class: 'sr-only' }, 'Écart'))),
    ),
    h(
      'tbody',
      {},
      rows.map((r) =>
        h(
          'tr',
          {},
          h('th', { scope: 'row' }, labelOf(r.key)),
          h('td', {}, r.settled),
          h('td', {}, r.won),
          h('td', {}, eur(r.staked)),
          h('td', { class: signClass(r.net) }, eurSign(r.net)),
          h('td', { class: 'col-bar' }, netBar(r.net, max)),
        ),
      ),
    ),
    ),
  );
}

// Pour chaque type de pari : taux réel (point plein) face au taux attendu d'après les cotes (anneau).
function marketChart(rows, detailedTickets) {
  return h(
    'section',
    { class: 'block' },
    h('h2', {}, 'Fiabilité par type de pari'),
    h(
      'p',
      { class: 'lede' },
      `Sur les sélections de tes ${detailedTickets} tickets détaillés. Le point plein montre ton taux de réussite réel, l’anneau celui que les cotes annonçaient. Un point à gauche de l’anneau signale un type de pari qui te coûte.`,
    ),
    h(
      'ul',
      { class: 'markets' },
      rows.map((m) =>
        h(
          'li',
          { class: 'market' },
          h('span', { class: 'market__name' }, MARKETS[m.key] ?? m.key, h('span', { class: 'market__n' }, ` ${m.won} sur ${m.count}`)),
          h(
            'span',
            { class: 'track', role: 'img', 'aria-label': `${pct(m.hit_rate)} réel, ${pct(m.implied)} attendu` },
            h('span', { class: 'track__implied', style: `left:${m.implied * 100}%` }),
            h('span', { class: `track__real ${m.hit_rate < m.implied ? 'is-down' : 'is-up'}`, style: `left:${m.hit_rate * 100}%` }),
          ),
          h('span', { class: 'market__figures' }, `${pct(m.hit_rate)} réel, ${pct(m.implied)} attendu`),
        ),
      ),
    ),
  );
}

export async function dashboardView(root) {
  const stats = await api.stats();
  const s = stats.summary;

  if (!s.settled && !s.pending) {
    mount(
      root,
      h('h1', {}, 'Ton carnet est vide'),
      h('p', { class: 'lede' }, 'Ajoute un ticket à la main ou importe une capture Betclic pour voir ton bilan.'),
      h('p', { class: 'actions' }, h('a', { class: 'button', href: '#/importer' }, 'Importer une capture'), h('a', { class: 'button button--quiet', href: '#/ajouter' }, 'Ajouter un ticket')),
    );
    return;
  }

  mount(
    root,
    h(
      'section',
      { class: 'hero', 'aria-labelledby': 'hero-title' },
      h('h1', { id: 'hero-title', class: 'sr-only' }, 'Bilan'),
      h('p', { class: `hero__net ${signClass(s.net)}` }, eurSign(s.net)),
      h('p', { class: 'hero__caption' }, `de résultat net sur ${s.settled} tickets réglés, soit ${pctSign(s.roi)} de ce que tu as misé.`),
    ),
    h(
      'dl',
      { class: 'figures' },
      h('div', {}, h('dt', {}, 'Tickets gagnés'), h('dd', {}, `${s.won} sur ${s.settled}`), h('dd', { class: 'figures__sub' }, pct(s.hit_rate))),
      h('div', {}, h('dt', {}, 'Argent misé'), h('dd', {}, eur(s.staked)), s.freebets ? h('dd', { class: 'figures__sub' }, `+ ${eur(s.freebets)} de freebets`) : null),
      h('div', {}, h('dt', {}, 'Gains encaissés'), h('dd', {}, eur(s.payout))),
      h('div', {}, h('dt', {}, 'Sélections par ticket'), h('dd', {}, s.avg_legs ? s.avg_legs.toFixed(1).replace('.', ',') : '–'), h('dd', { class: 'figures__sub' }, 'en moyenne')),
      s.pending ? h('div', {}, h('dt', {}, 'En cours'), h('dd', {}, s.pending), h('dd', { class: 'figures__sub' }, `${eur(s.pending_stake)} engagés`)) : null,
    ),
    h('section', { class: 'block' }, h('h2', {}, 'Selon le nombre de sélections'), groupTable('Résultat par taille de combiné', stats.by_legs, (k) => LEGS_LABELS[k] ?? k)),
    stats.by_market.length ? marketChart(stats.by_market, stats.detailed_tickets) : null,
    stats.by_origin.length > 1
      ? h('section', { class: 'block' }, h('h2', {}, 'Tes paris ou ceux de l’IA'), groupTable('Résultat par origine du pari', stats.by_origin, (k) => ORIGINS[k] ?? k))
      : null,
    stats.by_month.length ? h('section', { class: 'block' }, h('h2', {}, 'Mois par mois'), groupTable('Résultat par mois', stats.by_month, monthLabel)) : null,
  );
}
