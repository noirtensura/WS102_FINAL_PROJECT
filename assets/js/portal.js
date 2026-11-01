/* eHuli - role-aware sign-in using secure server sessions. */
(function () {
  const { $, $$, icon: I, esc } = EH;
  EH.root = './';
  const roles = {
    admin: { label: 'Administrator', field: 'Username or official email', icon: 'shield', color: '#2A6F97' },
    personnel: { label: 'LTO / PNP Personnel', field: 'Username, badge number or employee ID', icon: 'card-badge', color: '#2A6F97' },
    owner: { label: 'Vehicle Owner', field: 'Username, license number or email', icon: 'id', color: '#15796E' }
  };
  const query = new URLSearchParams(location.search);
  let remembered;
  try { remembered = localStorage.getItem('ehuli.role'); } catch (_) {}
  let role = roles[query.get('role')] ? query.get('role') : roles[remembered] ? remembered : 'admin';
  let agency = query.get('agency') === 'PNP' ? 'PNP' : 'LTO';
  let available = false, submitting = false;
  const remember = $('#remember-role'), form = $('#auth-form'), status = $('#signin-status'), alert = $('#auth-alert');
  remember.checked = !!remembered;
  function savePreference() {
    try {
      if (remember.checked) localStorage.setItem('ehuli.role', role);
      else localStorage.removeItem('ehuli.role');
    } catch (_) {}
  }
  function controls() {
    $('#submit-btn').disabled = !available || submitting;
    $('#username-input').disabled = !available || submitting;
    $('#password-input').disabled = !available || submitting;
    $$('.role-btn, [data-agency]').forEach(b => b.disabled = submitting);
    $('#submit-btn').setAttribute('aria-busy', String(submitting));
    $('#btn-text').textContent = submitting ? 'Signing in...' : 'Sign in as ' + (role === 'personnel' ? agency + ' personnel' : roles[role].label.toLowerCase());
  }
  function render() {
    const selected = roles[role];
    $$('.role-btn').forEach(btn => { const active = btn.dataset.role === role; btn.classList.toggle('active', active); btn.setAttribute('aria-pressed', String(active)); });
    $('#auth-panel').style.setProperty('--c', selected.color);
    $('#form-badge').textContent = role === 'personnel' ? agency + ' PERSONNEL' : selected.label.toUpperCase();
    $('#username-label').textContent = selected.field;
    $('#username-input').placeholder = 'Enter your ' + (role === 'personnel' ? 'username or badge number' : role === 'owner' ? 'username, license number or email' : 'username or email');
    $('#u-ic').innerHTML = I(selected.icon);
    const bar = $('#preset-bar');
    bar.hidden = role !== 'personnel';
    bar.innerHTML = role === 'personnel' ? ['LTO', 'PNP'].map(a => `<button type="button" class="preset-pill ${a === agency ? 'on' : ''}" data-agency="${a}" aria-pressed="${a === agency}"><img src="${EH.agencyImg(a)}" alt="">${a} personnel</button>`).join('') : '';
    $('#bottom-action').innerHTML = role === 'admin' ? '<p class="hint">Administrator accounts are managed internally.</p>' : `<a class="auth-forgot" href="${role}/register.html${role === 'personnel' ? '?agency=' + agency : ''}">${role === 'owner' ? 'Register as a vehicle owner' : 'Request personnel access'} ${I('arrow-right', 'sm')}</a>`;
    controls(); savePreference();
  }
  function changeSelection(update) {
    update(); $('#username-input').value = ''; $('#password-input').value = ''; alert.innerHTML = ''; render();
  }
  $$('.role-btn').forEach(btn => btn.onclick = () => changeSelection(() => { role = btn.dataset.role; }));
  $('#preset-bar').onclick = e => { const button = e.target.closest('[data-agency]'); if (button) changeSelection(() => { agency = button.dataset.agency; }); };
  remember.onchange = savePreference;
  form.onsubmit = async e => {
    e.preventDefault(); if (!available || submitting || !form.reportValidity()) return;
    alert.innerHTML = ''; submitting = true; controls();
    try {
      const result = await EH.api('login', { method: 'POST', body: { identifier: $('#username-input').value.trim(), password: $('#password-input').value, role, ...(role === 'personnel' ? { agency } : {}) } });
      await EH.loadSession(); savePreference();
      location.assign(EH.workspaceURL(result.user || EH.user));
    } catch (error) {
      alert.innerHTML = `<div class="err-box" role="alert">${I('alert')}<span>${esc(error.message)}</span></div>`;
      if (error.status === 403) { try { await EH.loadSession(); } catch (_) {} }
    } finally { submitting = false; controls(); }
  };
  $('#forgot-link').onclick = () => EH.modal({ title: 'Password recovery', size: 'sm', html: '<p class="muted">Contact your account administrator to verify your identity and request a password reset.</p>', buttons: [{ label: 'Close', cls: 'btn-p' }] });
  $('#portal-theme-btn').onclick = EH.toggleTheme;
  $('#r-ic-1').innerHTML = I('shield'); $('#r-ic-3').innerHTML = I('car'); $('#p-ic').innerHTML = I('lock'); $('#btn-lock').innerHTML = I('lock', 'sm');
  ['#priv-ic', '#priv-ic-m', '#prohib-ic'].forEach(id => { if ($(id)) $(id).innerHTML = I('shield', 'sm'); });
  $('#eye-btn').innerHTML = I('eye');
  $('#eye-btn').onclick = () => {
    const input = $('#password-input'), show = input.type === 'password'; input.type = show ? 'text' : 'password';
    $('#eye-btn').innerHTML = I(show ? 'eye-off' : 'eye'); $('#eye-btn').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  };
  if (query.has('out')) alert.innerHTML = `<div class="info-box" role="status">${I('check-circle')}<span>You have signed out.</span></div>`;
  else if (query.has('expired')) alert.innerHTML = `<div class="info-box" role="status">${I('lock')}<span>Your session has ended. Please sign in again.</span></div>`;
  else if (query.has('denied')) alert.innerHTML = `<div class="info-box" role="status">${I('lock')}<span>Sign in to access your workspace.</span></div>`;
  render(); EH.syncThemeUI();
  EH.loadSession().then(session => {
    if (session.user) { location.replace(EH.workspaceURL(session.user)); return; }
    available = true; status.hidden = true; controls();
  }).catch(error => { status.textContent = error.message; status.setAttribute('role', 'alert'); controls(); });
})();
