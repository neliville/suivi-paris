import { dashboardView } from './views/dashboard.js';
import { editTicketView, newTicketView } from './views/ticket-form.js';
import { importView } from './views/import.js';
import { settingsView } from './views/settings.js';
import { ticketsView } from './views/tickets.js';
import { h, mount } from './dom.js';

// Routeur minimal basé sur le hash (#/tickets) : fonctionne sans serveur de rewrite.
const routes = [
  { pattern: /^\/$/, nav: 'bilan', title: 'Bilan', view: dashboardView },
  { pattern: /^\/tickets$/, nav: 'tickets', title: 'Tickets', view: ticketsView },
  { pattern: /^\/tickets\/(\d+)\/modifier$/, nav: 'tickets', title: 'Modifier le ticket', view: editTicketView },
  { pattern: /^\/ajouter$/, nav: 'ajouter', title: 'Ajouter un ticket', view: newTicketView },
  { pattern: /^\/importer$/, nav: 'importer', title: 'Importer des captures', view: importView },
  { pattern: /^\/reglages$/, nav: 'reglages', title: 'Réglages', view: settingsView },
];

const root = document.getElementById('app');

async function render() {
  const path = location.hash.slice(1) || '/';
  const route = routes.find((r) => r.pattern.test(path));
  if (!route) {
    mount(root, h('h1', {}, 'Page introuvable'), h('p', {}, h('a', { href: '#/' }, 'Revenir au bilan')));
    return;
  }
  const params = path.match(route.pattern).slice(1);
  document.title = `${route.title} – Carnet de paris`;
  document.querySelectorAll('.nav a').forEach((a) => {
    if (a.dataset.route === route.nav) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  mount(root, h('p', { class: 'loading' }, 'Chargement…'));
  try {
    await route.view(root, ...params);
  } catch (err) {
    mount(root, h('h1', {}, 'Impossible d’afficher la page'), h('p', { class: 'error-text' }, err.message));
  }
  root.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', render);
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker non enregistré', err));
}
