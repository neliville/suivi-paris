import { api } from '../api.js';
import { h, mount, notice, toNumber, toast } from '../dom.js';

const FIELDS = [
  ['monthly_budget', 'Budget mensuel (€)', 'Alerte quand les mises du mois le dépassent'],
  ['max_stake', 'Mise maximum par ticket (€)', 'Hors freebets'],
  ['max_tickets_per_day', 'Tickets maximum par jour', ''],
  ['max_legs', 'Sélections maximum par combiné', 'Chaque sélection ajoutée cumule la marge du bookmaker'],
];

export async function settingsView(root) {
  const settings = await api.settings();
  const feedback = h('div', { 'aria-live': 'polite' });

  const form = h(
    'form',
    { class: 'settings', novalidate: true },
    FIELDS.map(([key, label, hint]) =>
      h(
        'label',
        { class: 'field' },
        h('span', { class: 'field__label' }, label),
        h('input', { name: key, value: String(settings[key] ?? '').replace('.', ','), inputmode: 'decimal' }),
        hint ? h('span', { class: 'field__hint' }, hint) : null,
      ),
    ),
    feedback,
    h('p', { class: 'actions' }, h('button', { type: 'submit', class: 'button' }, 'Enregistrer les réglages')),
  );

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(FIELDS.map(([key]) => [key, toNumber(form.elements[key].value) ?? 0]));
    try {
      await api.saveSettings(values);
      mount(feedback);
      toast('Réglages enregistrés.');
    } catch (err) {
      mount(feedback, notice('error', err.message, (err.issues ?? []).map((i) => `${i.path} : ${i.message}`)));
    }
  });

  mount(
    root,
    h('h1', {}, 'Réglages'),
    h('p', { class: 'lede' }, 'Ces limites ne bloquent jamais un ticket : elles déclenchent un avertissement quand tu les dépasses. Mets 0 pour en désactiver une.'),
    form,
    h(
      'section',
      { class: 'block' },
      h('h2', {}, 'Sauvegarde'),
      h('p', {}, 'Tes données restent sur ton ordinateur, dans le fichier data/paris.db. Exporte-les de temps en temps.'),
      h('p', {}, h('a', { class: 'button button--quiet', href: '/api/export', download: true }, 'Télécharger une sauvegarde (JSON)')),
    ),
  );
}
