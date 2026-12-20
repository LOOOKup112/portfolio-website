const form = document.getElementById('login-form');
const err = document.getElementById('login-error');
const btn = document.getElementById('login-btn');

form.addEventListener('submit', async (e) => {
  e.preventDefault(); err.hidden = true; btn.disabled = true; btn.textContent = 'Signing in…';
  try {
    const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
      body: JSON.stringify({ email: form.email.value, password: form.password.value }) });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.success) throw new Error(data?.error?.message || 'Sign-in failed. Please try again.');
    location.href = '/admin/dashboard';
  } catch (ex) { err.textContent = ex.message; err.hidden = false; form.password.value = ''; form.password.focus(); }
  finally { btn.disabled = false; btn.textContent = 'Sign in'; }
});
