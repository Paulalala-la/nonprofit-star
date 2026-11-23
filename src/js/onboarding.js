// First-visit setup: four questions, then a smooth handoff into the results.
// Answers are stored in this browser only. Exact coordinates are never stored.
import { load, save } from './store.js';
export const OKEY = 'ns:onboard';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));

export function storedAnswers() { return load(OKEY); }

// resolve(text) -> { point, label, area } | { error }
// geolocate() -> Promise<{ point, label, area }>
// onDone(answers, place) -> { headline, text } for the "finding" screen
export function openOnboarding({ resolve, geolocate, onDone, prefill = null }) {
  const dlg = document.getElementById('onb');
  const form = document.getElementById('onb-form');
  if (!dlg?.showModal) return;
  const steps = [...form.querySelectorAll('[data-step]')];
  const back = form.querySelector('[data-onb="back"]');
  const next = document.getElementById('onb-next');
  const msg = document.getElementById('onb-msg');
  const near = document.getElementById('onb-near');
  const bars = [...dlg.querySelectorAll('.onb-progress span')];
  let step = 1;
  let place = null; // { point, label, area } from geolocation or typed text
  let anywhere = false;

  const role = () => form.querySelector('input[name=role]:checked')?.value || 'guest';
  const checked = (name) => [...form.querySelectorAll(`input[name=${name}]:checked`)].map((i) => i.value);

  if (prefill) {
    form.querySelectorAll('input').forEach((i) => {
      if (i.name === 'role') i.checked = i.value === prefill.role;
      if (i.name === 'cause') i.checked = (prefill.causes || []).includes(i.value);
      if (i.name === 'way') i.checked = (prefill.ways || []).includes(i.value);
      if (i.name === 'goal') i.checked = (prefill.goals || []).includes(i.value);
    });
    near.value = prefill.near || '';
  }

  function show(n, dir = 1) {
    step = n;
    const isNp = role() === 'nonprofit';
    steps.forEach((s) => {
      const on = Number(s.dataset.step) === n;
      s.hidden = !on;
      if (on) { s.classList.remove('in-back', 'in-fwd'); void s.offsetWidth; s.classList.add(dir > 0 ? 'in-fwd' : 'in-back'); }
    });
    form.querySelectorAll('[data-q-supporter]').forEach((h) => { h.textContent = isNp ? h.dataset.qNonprofit : h.dataset.qSupporter; });
    form.querySelector('[data-for="person"]').hidden = isNp;
    form.querySelector('[data-for="nonprofit"]').hidden = !isNp;
    bars.forEach((b, i) => { b.className = i < n - 1 ? 'is-done' : i === n - 1 ? 'is-now' : ''; });
    document.getElementById('onb-count').textContent = n <= 4 ? `Question ${n} of 4` : 'All set';
    back.hidden = n === 1 || n > 4;
    next.hidden = n > 4;
    next.textContent = n === 4 ? (isNp ? 'Show my options' : 'Show my matches') : 'Continue';
    msg.textContent = '';
    const h = steps.find((s) => Number(s.dataset.step) === n)?.querySelector('h2');
    h?.focus({ preventScroll: true });
  }

  async function finish(skipped = false) {
    const answers = skipped ? { skipped: true } : {
      role: role(), causes: checked('cause'), ways: checked('way'), goals: checked('goal'),
      near: anywhere ? '' : (place ? place.nearLabel || near.value.trim() : near.value.trim()),
    };
    save(OKEY, answers); // no coordinates
    let summary = null;
    if (!skipped) {
      show(5);
      summary = onDone(answers, anywhere ? null : place);
      document.getElementById('onb-done-title').textContent = summary.headline;
      document.getElementById('onb-done-text').textContent = summary.text;
      await wait(1100);
    } else {
      onDone(answers, null);
    }
    if (reduced()) { dlg.close(); return; }
    dlg.classList.add('is-leaving');
    await wait(700);
    dlg.close();
    dlg.classList.remove('is-leaving');
    document.body.classList.add('onb-reveal');
    setTimeout(() => document.body.classList.remove('onb-reveal'), 1600);
  }

  form.onsubmit = async (ev) => {
    ev.preventDefault();
    if (step < 4) { show(step + 1, 1); return; }
    if (step === 4) {
      if (!anywhere && !place && near.value.trim()) {
        const r = resolve(near.value);
        if (r.error) { msg.innerHTML = r.error; near.focus(); return; }
        place = r;
      }
      finish();
    }
  };
  back.onclick = () => show(step - 1, -1);
  dlg.querySelector('[data-onb="skip"]').onclick = () => finish(true);
  dlg.oncancel = (ev) => { ev.preventDefault(); finish(true); };
  near.oninput = () => { place = null; anywhere = false; };
  form.querySelector('[data-onb="geo"]').onclick = async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true; btn.textContent = 'Finding your location...'; msg.textContent = '';
    try {
      place = await geolocate();
      anywhere = false; near.value = '';
      msg.textContent = `Got it. We'll measure distances from your location${place.nearLabel ? ` (near ${place.nearLabel})` : ''}.`;
    } catch (e) {
      msg.textContent = `${e.message} Type a city or ZIP, or choose Phoenix, AZ.`;
      near.focus();
    } finally { btn.disabled = false; btn.textContent = 'Use my location'; }
  };
  form.querySelectorAll('[data-onb-place]').forEach((b) => {
    b.onclick = () => {
      const v = b.dataset.onbPlace;
      place = null;
      if (v) { near.value = v; anywhere = false; } else { near.value = ''; anywhere = true; }
      form.requestSubmit();
    };
  });

  show(1);
  dlg.showModal();
}
