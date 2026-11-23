// First-visit "What brings you here?" pop-up. Stores the choice in this browser only.
import { load, save } from './store.js';
export const KEY = 'ns:intent';

export function initIntent(onChange) {
  const stored = load(KEY);
  if (stored) return stored.intents || [];
  const dlg = document.getElementById('intent');
  const form = document.getElementById('intent-form');
  if (!dlg?.showModal) return [];
  dlg.showModal();
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const intents = [...form.querySelectorAll('input[name=pick]:checked')].map((i) => i.value);
    save(KEY, { intents, skipped: intents.length === 0 });
    dlg.close();
    onChange(intents);
  });
  document.getElementById('intent-skip').addEventListener('click', () => {
    save(KEY, { intents: [], skipped: true });
    dlg.close();
    onChange([]);
  });
  dlg.addEventListener('cancel', () => save(KEY, { intents: [], skipped: true }));
  return [];
}
