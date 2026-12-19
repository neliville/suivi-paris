import { api } from '../api.js';
import { h, mount, notice, toast } from '../dom.js';
import { ticketForm } from './ticket-form.js';

const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Lecture impossible : ${file.name}`));
    reader.readAsDataURL(file);
  });

function draftBlock(file, { draft, issues, warnings, already_saved }) {
  const title = `${draft.legs_count === 1 ? 'Simple' : `Combiné de ${draft.legs_count}`}, cote ${String(draft.odds).replace('.', ',')}`;
  const block = h('details', { class: 'draft', open: !already_saved });
  const parts = [
    h('summary', {}, title, h('span', { class: 'muted' }, ` dans ${file}`)),
    already_saved ? notice('info', 'Ce ticket est déjà dans ton carnet (même référence).') : null,
    issues.length ? notice('error', 'À corriger avant d’enregistrer', issues.map((i) => `${i.path} : ${i.message}`)) : null,
    warnings.length ? notice('warning', 'Points de vigilance', warnings) : null,
    already_saved
      ? null
      : ticketForm({
          initial: draft,
          submitLabel: 'Enregistrer ce ticket',
          onSaved: () => {
            toast('Ticket enregistré.');
            block.replaceWith(notice('ok', `${title} : enregistré.`));
          },
        }),
  ];
  block.append(...parts.filter(Boolean));
  return block;
}

export async function importView(root) {
  const { ai } = await api.health();
  const results = h('div', { class: 'drafts' });
  const input = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', multiple: true, id: 'captures', disabled: !ai });

  async function handle(files) {
    for (const file of files) {
      const status = h('p', { class: 'loading' }, `Lecture de ${file.name}…`);
      results.append(status);
      try {
        const { drafts } = await api.importScreenshot(await readAsDataUrl(file));
        status.replaceWith(
          drafts.length
            ? h('section', { class: 'block' }, drafts.map((d) => draftBlock(file.name, d)))
            : notice('warning', `Aucun ticket lisible sur ${file.name}.`),
        );
      } catch (err) {
        status.replaceWith(notice('error', `${file.name} : ${err.message}`));
      }
    }
    input.value = '';
  }

  input.addEventListener('change', () => handle([...input.files]));

  mount(
    root,
    h('h1', {}, 'Importer des captures'),
    h(
      'p',
      { class: 'lede' },
      'Choisis une ou plusieurs captures de ton historique Betclic. L’IA les transcrit, puis tu relis chaque ticket avant de l’enregistrer : rien n’est ajouté sans ta validation.',
    ),
    ai
      ? null
      : notice('warning', 'Import IA désactivé', ['Ajoute ta clé dans le fichier .env (OPENAI_API_KEY=…), puis relance le serveur.']),
    h('label', { class: 'dropzone', for: 'captures' }, h('span', {}, 'Choisir des captures'), h('span', { class: 'muted' }, 'PNG, JPEG ou WebP. Déplie les tickets avant la capture pour récupérer le détail des sélections.')),
    input,
    results,
  );
}
