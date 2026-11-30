/* eHuli - role-aware sign-in using secure server sessions. */
(function () {
  const { $, $$, icon: I, esc } = EH;
  EH.root = '../';

  const accounts = {
    owner: {
      role: 'owner',
      agency: null,
      subtitle: 'Access your account',
      label: 'Username or email',
      placeholder: 'Username, license number, or email',
      icon: 'user',
      submit: 'Sign in'
    },
    lto: {
      role: 'personnel',
      agency: 'LTO',
      subtitle: 'LTO personnel portal',
      label: 'Username or badge ID',
      placeholder: 'LTO username or badge ID',
      icon: 'card-badge',
      submit: 'Sign in as LTO personnel'
    },
    pnp: {
      role: 'personnel',
      agency: 'PNP',
      subtitle: 'PNP personnel portal',
      label: 'Username or badge ID',
      placeholder: 'PNP username or badge ID',
      icon: 'card-badge',
      submit: 'Sign in as PNP personnel'
    },
    admin: {
      role: 'admin',
      agency: null,
      subtitle: 'Administrator portal',
      label: 'Admin username or email',
      placeholder: 'Administrator username or email',
      icon: 'shield',
      submit: 'Sign in as administrator'
    }
  };

  const query = new URLSearchParams(location.search);
  let remembered = '';
  try { remembered = localStorage.getItem('ehuli.role') || ''; } catch (_) {}

  const resolveInitialAccount = () => {
    const qRole = query.get('role');
    const qAgency = query.get('agency');
    if (qRole === 'admin') return 'admin';
    if (qRole === 'owner') return 'owner';
    if (qRole === 'personnel') return qAgency === 'PNP' ? 'pnp' : 'lto';
    if (accounts[remembered]) return remembered;
    if (remembered === 'personnel') return 'lto';
    return 'owner';
  };

  let active = resolveInitialAccount();
  let lastNonAdmin = active === 'admin' ? 'owner' : active;
  let available = false;
  let submitting = false;
  let signedIn = false;

  const remember = $('#remember-role');
  const form = $('#auth-form');
  const status = $('#signin-status');
  const alert = $('#auth-alert');
  const pillGroup = $('#role-pill-group');
  const adminBar = $('#admin-mode-bar');
  const adminToggleBtn = $('#admin-toggle-btn');

  remember.checked = !!remembered;

  function savePreference() {
    try {
      if (remember.checked) localStorage.setItem('ehuli.role', active);
      else localStorage.removeItem('ehuli.role');
    } catch (_) {}
  }

  function controls() {
    const cfg = accounts[active];
    const locked = !available || submitting || signedIn;
    $('#submit-btn').disabled = locked;
    $('#username-input').disabled = locked;
    $('#password-input').disabled = locked;
    $$('.ls-role-pill').forEach(btn => { btn.disabled = submitting || signedIn; });
    if (adminToggleBtn) adminToggleBtn.disabled = submitting || signedIn;
    $('#submit-btn').setAttribute('aria-busy', String(submitting));
    const btnText = $('#btn-text');
    if (btnText) btnText.textContent = signedIn ? 'Signed in' : submitting ? 'Signing in...' : cfg.submit;
  }

  function render() {
    const cfg = accounts[active];
    const isAdmin = active === 'admin';
    if (!isAdmin) lastNonAdmin = active;

    if (pillGroup) pillGroup.hidden = isAdmin;
    if (adminBar) adminBar.hidden = !isAdmin;

    $$('.ls-role-pill').forEach(btn => {
      const on = btn.dataset.account === active;
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', String(on));
    });

    $('#form-badge').textContent = cfg.subtitle;
    $('#username-label').textContent = cfg.label;
    $('#username-input').placeholder = cfg.placeholder;
    $('#u-ic').innerHTML = I(cfg.icon, 'sm');

    if (adminToggleBtn) {
      adminToggleBtn.innerHTML = isAdmin
        ? `<span>&#8592; Back to owner / personnel login</span>`
        : `<span>System administrator login</span><span class="ls-ext-arrow" aria-hidden="true">&#8599;</span>`;
    }

    if (isAdmin) {
      $('#bottom-action').innerHTML = '<span class="ls-reg-muted">Administrator accounts are managed internally</span>';
    } else if (active === 'owner') {
      $('#bottom-action').innerHTML = `<span>New vehicle owner?</span> <a class="ls-reg-link" href="owner-register.php">Create an account</a>`;
    } else {
      $('#bottom-action').innerHTML = `<span>New ${cfg.agency} officer?</span> <a class="ls-reg-link" href="personnel-register.php?agency=${cfg.agency}">Request personnel access</a>`;
    }

    const obLink = $('#onboarding-link');
    if (obLink) {
      obLink.href = isAdmin ? 'onboarding.php' : `onboarding.php?role=${active}`;
    }

    controls();
    savePreference();
  }

  function switchAccount(next, focusInput = true) {
    if (!accounts[next]) return;
    active = next;
    $('#username-input').value = '';
    $('#password-input').value = '';
    alert.innerHTML = '';
    render();
    if (focusInput && available) $('#username-input').focus();
  }

  $$('.ls-role-pill').forEach(btn => {
    btn.onclick = () => switchAccount(btn.dataset.account);
  });

  if (adminToggleBtn) {
    adminToggleBtn.onclick = () => switchAccount(active === 'admin' ? lastNonAdmin : 'admin');
  }
  const exitAdminBtn = $('#exit-admin-btn');
  if (exitAdminBtn) {
    exitAdminBtn.onclick = () => switchAccount(lastNonAdmin);
  }

  remember.onchange = () => {
    savePreference();
    EH.toast(remember.checked ? 'Sign-in portal preference saved.' : 'Sign-in portal preference cleared.', 'info');
  };

  form.onsubmit = async e => {
    e.preventDefault();
    if (!available || submitting || !EH.checkForm(form)) return;
    const cfg = accounts[active];
    const submitBtn = $('#submit-btn');
    alert.innerHTML = '';
    submitting = true;
    controls();
    try {
      const body = {
        identifier: $('#username-input').value.trim(),
        password: $('#password-input').value,
        role: cfg.role,
        ...(cfg.agency ? { agency: cfg.agency } : {})
      };
      const result = await EH.api('login', { method: 'POST', body });
      await EH.loadSession();
      savePreference();
      signedIn = true;
      alert.innerHTML = `<div class="ok-box" role="status">${I('check-circle', 'sm')}<span>Signed in successfully. Opening your workspace...</span></div>`;
      submitBtn.classList.remove('is-btn-err');
      submitBtn.classList.add('is-btn-ok');
      const btnText = $('#btn-text');
      if (btnText) btnText.textContent = 'Signed in';
      EH.queueToast('Signed in successfully', 'ok');
      EH.toast('Signed in successfully', 'ok');
      location.assign(EH.workspaceURL(result.user || EH.user));
    } catch (error) {
      const msg = error.message || 'Unable to sign in. Please check your credentials.';
      alert.innerHTML = `<div class="err-box" role="alert">${I('x-circle', 'sm')}<span>${esc(msg)}</span></div>`;
      EH.btnState(submitBtn, 'err');
      EH.toast(msg, 'err');
      if (error.status === 403) { try { await EH.loadSession(); } catch (_) {} }
    } finally {
      submitting = false;
      controls();
    }
  };

  $('#forgot-link').onclick = () => EH.modal({
    title: 'Password recovery',
    size: 'sm',
    html: '<p class="muted">Contact your account administrator to verify your identity and request a password reset.</p>',
    buttons: [{ label: 'Close', cls: 'btn-p' }]
  });

  $('#portal-theme-btn').onclick = EH.toggleTheme;
  $('#pill-ic-owner').innerHTML = I('car', 'sm');
  $('#admin-ic').innerHTML = I('shield', 'sm');
  $('#p-ic').innerHTML = I('lock', 'sm');
  $('#eye-btn').innerHTML = I('eye', 'sm');

  $('#eye-btn').onclick = () => {
    const input = $('#password-input');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    $('#eye-btn').innerHTML = I(show ? 'eye-off' : 'eye', 'sm');
    $('#eye-btn').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  };

  const pwInput = $('#password-input');
  const capsNote = document.createElement('p');
  capsNote.className = 'caps-warn';
  capsNote.hidden = true;
  capsNote.setAttribute('role', 'status');
  capsNote.innerHTML = `${I('alert', 'sm')}<span>Caps Lock is on</span>`;
  pwInput.closest('.ls-field').appendChild(capsNote);
  const checkCaps = e => { if (e.getModifierState) capsNote.hidden = !e.getModifierState('CapsLock'); };
  pwInput.addEventListener('keydown', checkCaps);
  pwInput.addEventListener('keyup', checkCaps);
  pwInput.addEventListener('blur', () => { capsNote.hidden = true; });

  if (query.has('out')) {
    alert.innerHTML = `<div class="ok-box" role="status">${I('check-circle', 'sm')}<span>You have signed out.</span></div>`;
    EH.toast('You have signed out.', 'ok');
  } else if (query.has('expired')) {
    alert.innerHTML = `<div class="warn-box" role="status">${I('lock', 'sm')}<span>Your session has ended. Please sign in again.</span></div>`;
    EH.toast('Your session has ended. Please sign in again.', 'warn');
  } else if (query.has('denied')) {
    alert.innerHTML = `<div class="info-box" role="status">${I('lock', 'sm')}<span>Sign in to access your workspace.</span></div>`;
    EH.toast('Sign in to access your workspace.', 'info');
  } else {
    EH.flushQueuedToast();
  }

  render();
  EH.syncThemeUI();

  EH.loadSession().then(session => {
    if (session.user) { location.replace(EH.workspaceURL(session.user)); return; }
    available = true;
    status.hidden = true;
    controls();
  }).catch(error => {
    const msg = error.message || 'Unable to connect to the authentication service.';
    EH.setFeedback(status, 'err', msg);
    EH.toast(msg, 'err');
    controls();
  });
})();
