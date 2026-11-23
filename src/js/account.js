// Account dialog. Opens only from the "Create account / Log in" button.
const dlg = document.getElementById('account');
const form = document.getElementById('account-form');
const msg = document.getElementById('account-msg');
document.querySelectorAll('[data-open-account]').forEach((b) => b.addEventListener('click', () => { msg.textContent = ''; dlg.showModal(); }));
dlg?.querySelector('[data-close]')?.addEventListener('click', () => dlg.close());
form?.addEventListener('submit', (ev) => {
  ev.preventDefault();
  const email = form.elements.email;
  if (!email.value || !email.checkValidity()) { msg.textContent = 'Enter a valid email address.'; email.focus(); return; }
  msg.textContent = ev.submitter?.value === 'login'
    ? 'Log in is a preview in this demo. Nothing was sent.'
    : 'Account creation is a preview in this demo. Nothing was saved.';
});
// Log outbound clicks by organization only (no location).
document.addEventListener('click', (ev) => {
  const a = ev.target.closest('a[data-log="outbound"]');
  if (!a) return;
  const body = JSON.stringify({ kind: 'outbound', org: a.dataset.org, area: window.__nsArea || null });
  try { navigator.sendBeacon?.('/api/log', new Blob([body], { type: 'application/json' })); } catch { /* ignore */ }
});
