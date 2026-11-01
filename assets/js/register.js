/* eHuli - registration requests remain pending until administrator approval. */
(function () {
  const { $, esc, icon: I } = EH;
  $('#reg-theme-btn').onclick = EH.toggleTheme;
  const form = $('#registration-form'), role = form.dataset.registration;
  const submit = $('#register-submit'), status = $('#registration-status'), errorBox = $('#registration-error');
  let ready = false, sending = false;
  const value = id => $(id, form).value.trim();
  const limits = { 'full-name': 150, email: 190, phone: 32, license: 40, badge: 64, position: 120, plate: 32, mv: 64, 'make-model': 180 };
  Object.entries(limits).forEach(([id, maximum]) => { const input = $('#' + id, form); if (input) input.maxLength = maximum; });
  let agency = null;
  if (role === 'personnel') {
    agency = $('#agency');
    const initialAgency = new URLSearchParams(location.search).get('agency') === 'PNP' ? 'PNP' : 'LTO';
    agency.value = initialAgency;
    $('#municipality').insertAdjacentHTML('beforeend', EH.MUNICIPALITIES.map(m => `<option>${esc(m)}</option>`).join(''));
    const updateLink = () => { $('#back-to-signin').href = '../index.html?role=personnel&agency=' + agency.value; };
    agency.onchange = updateLink;
    form.onreset = () => setTimeout(() => { agency.value = initialAgency; errorBox.textContent = ''; updateLink(); }, 0);
    updateLink();
  } else form.onreset = () => { errorBox.textContent = ''; };
  form.onsubmit = async event => {
    event.preventDefault(); if (!ready || sending || !form.reportValidity()) return;
    errorBox.textContent = '';
    if ($('#register-password').value !== $('#register-confirm').value) { errorBox.textContent = 'The passwords do not match.'; $('#register-confirm').focus(); return; }
    const body = { role, name: value('#full-name'), email: value('#email'), phone: value('#phone'), password: $('#register-password').value };
    if (role === 'owner') Object.assign(body, { license: value('#license'), plate: value('#plate'), mv: value('#mv'), vehicleType: value('#vehicle-type'), makeModel: value('#make-model') });
    else Object.assign(body, { badgeId: value('#badge'), agency: value('#agency'), municipality: value('#municipality'), position: value('#position') });
    sending = true; submit.disabled = true; submit.setAttribute('aria-busy', 'true'); submit.textContent = 'Submitting...';
    try {
      const result = await EH.api('register', { method: 'POST', body });
      const link = '../index.html?role=' + role + (agency ? '&agency=' + agency.value : '');
      form.reset();
      form.innerHTML = `<div class="registration-success" role="status">${I('check-circle', 'lg')}<h2>Registration submitted</h2><p>${esc(result.message || 'An administrator must approve your request before you can sign in.')}</p>${role === 'owner' ? '<p class="hint">Your vehicle records remain private until ownership has been verified and linked.</p>' : ''}<a class="btn btn-p" href="${link}">Back to sign in</a></div>`;
    } catch (error) {
      errorBox.textContent = error.message;
      if (error.status === 403) { try { await EH.loadSession(); } catch (_) {} }
    } finally { sending = false; submit.disabled = false; submit.removeAttribute('aria-busy'); submit.textContent = 'Submit registration'; }
  };
  EH.syncThemeUI();
  EH.loadSession().then(session => {
    if (session.user) { location.replace(EH.workspaceURL(session.user)); return; }
    const minimum = session.minPassword || session.settings && session.settings.minPassword || 10;
    $('#register-password').minLength = minimum; $('#register-confirm').minLength = minimum;
    $('#password-requirement').textContent = `Use at least ${minimum} characters, including uppercase and lowercase letters, a number, and a symbol.`;
    ready = true; submit.disabled = false;
  }).catch(error => { status.textContent = error.message; status.setAttribute('role', 'alert'); });
})();
