// Newsletter opt-in forms (a page can have more than one): unticked checkbox;
// the email field appears only after ticking it.
for (const form of document.querySelectorAll('form.optin')) {
  const check = form.querySelector('input[type=checkbox]');
  const fields = form.querySelector('.email-row');
  const email = form.querySelector('input[type=email]');
  const msg = form.querySelector('[role=status]');
  if (!check || !fields || !email || !msg) continue;
  check.addEventListener('change', () => {
    fields.hidden = !check.checked;
    if (check.checked) email.focus(); else msg.textContent = '';
  });
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!email.value || !email.checkValidity()) { msg.textContent = 'Enter a valid email address.'; email.focus(); return; }
    const areaField = form.querySelector('#optin-area');
    const area = areaField?.value || window.__nsArea || 'Arizona'; // region, city or ZIP only
    msg.textContent = 'Saving...';
    try {
      const res = await fetch('/api/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: email.value, area }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server returned ${res.status}`);
      msg.textContent = `Subscribed ${email.value} for events in ${area}. Demo: no email is sent.`;
      form.querySelector('button[type=submit]').disabled = true;
    } catch (e) {
      msg.textContent = `Could not subscribe: ${e.message}. Check your connection and try again.`;
    }
  });
}
