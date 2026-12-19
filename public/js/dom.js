// Petits outils d'interface. h() construit le DOM sans innerHTML :
// le texte saisi (noms d'équipes, notes) ne peut jamais être interprété comme du HTML.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs ?? {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key === 'class') el.className = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
}

export function mount(root, ...children) {
  root.replaceChildren();
  append(root, children);
}

const eurFmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const eurSigned = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' });
const pctFmt = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 });
const pctSigned = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const numFmt = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const eur = (n) => eurFmt.format(n ?? 0);
export const eurSign = (n) => eurSigned.format(n ?? 0);
export const pct = (n) => (n === null || n === undefined ? '–' : pctFmt.format(n));
export const pctSign = (n) => (n === null || n === undefined ? '–' : pctSigned.format(n));
export const odds = (n) => (n === null || n === undefined ? '–' : numFmt.format(n));

export function dateTime(iso) {
  if (!iso) return 'Date inconnue';
  const [d, t] = iso.split('T');
  const date = new Date(`${d}T12:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return t ? `${date} à ${t.replace(':', 'h')}` : date;
}

export const signClass = (n) => (n > 0 ? 'is-up' : n < 0 ? 'is-down' : '');

// "1,46" ou "1.46" → 1.46 ; vide → null.
export function toNumber(value) {
  if (value === null || value === undefined) return null;
  const s = String(value).trim().replace(/\s/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

let toastTimer;
export function toast(message, kind = 'info') {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.dataset.kind = kind;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), 4500);
}

export function notice(kind, title, items = []) {
  return h(
    'div',
    { class: `notice notice--${kind}`, role: kind === 'error' ? 'alert' : null },
    h('p', { class: 'notice__title' }, title),
    items.length ? h('ul', {}, items.map((i) => h('li', {}, i))) : null,
  );
}
