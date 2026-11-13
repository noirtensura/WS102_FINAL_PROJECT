/* eHuli - registration requests remain pending until administrator approval. */
(function () {
  const { $, esc, icon: I } = EH;
  $('#reg-theme-btn').onclick = EH.toggleTheme;
  const form = $('#registration-form'), role = form.dataset.registration;
  const submit = $('#register-submit'), status = $('#registration-status'), errorBox = $('#registration-error');
  let ready = false, sending = false;
  let identity = { enabled: false, required: false, maxFileBytes: 2097152 }, identityToken = '', identityRevision = 0, checking = false;
  const idFields = $('#id-upload-fields'), idType = $('#document-type'), idFront = $('#id-front'), idBack = $('#id-back');
  const idConsent = $('#id-consent'), checkButton = $('#check-id'), checkResult = $('#id-check-result'), idBackField = $('#id-back-field');
  const value = id => $(id, form).value.trim();
  const limits = { 'full-name': 150, email: 190, phone: 32, license: 40, badge: 64, position: 120, plate: 32, mv: 64, 'make-model': 180 };
  Object.entries(limits).forEach(([id, maximum]) => { const input = $('#' + id, form); if (input) input.maxLength = maximum; });
  const clearIdentity = () => { identityToken = ''; identityRevision++; checkResult.textContent = ''; };
  const updateIdType = () => {
    const needsBack = idType.value !== 'passport';
    idBackField.hidden = !needsBack; idBack.disabled = !needsBack;
    idFront.required = !!identity.required; idBack.required = !!identity.required && needsBack;
    idConsent.required = !!identity.required;
    if (!needsBack) idBack.value = '';
  };
  ['#full-name', '#license', '#document-type', '#id-front', '#id-back', '#id-consent'].forEach(selector => {
    const input = $(selector, form);
    if (input) input.addEventListener('input', clearIdentity);
  });
  idType.addEventListener('change', () => { clearIdentity(); updateIdType(); });
  checkButton.onclick = async () => {
    if (!ready || checking || sending || !identity.enabled) return;
    clearIdentity();
    const inputs = [$('#full-name'), ...(role === 'owner' ? [$('#license')] : []), idFront, ...(idType.value !== 'passport' ? [idBack] : []), idConsent];
    for (const input of inputs) if (!input.reportValidity()) return;
    if (!idFront.files.length || (idType.value !== 'passport' && !idBack.files.length) || !idConsent.checked) {
      checkResult.textContent = 'Choose the required ID photos and agree to the document check.'; return;
    }
    for (const input of [idFront, ...(idType.value !== 'passport' ? [idBack] : [])]) {
      const file = input.files[0];
      if (!['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > identity.maxFileBytes) {
        checkResult.textContent = 'Use a JPEG or PNG photo up to 2 MB for each side.'; input.focus(); return;
      }
    }
    const body = new FormData();
    Object.entries({ role, name: value('#full-name'), documentType: idType.value, consent: '1', ...(role === 'owner' ? { license: value('#license') } : {}) }).forEach(([key, entry]) => body.append(key, entry));
    body.append('frontImage', idFront.files[0]);
    if (idType.value !== 'passport') body.append('backImage', idBack.files[0]);
    const revision = identityRevision;
    checking = true; checkButton.disabled = true; submit.disabled = true; checkButton.setAttribute('aria-busy', 'true');
    checkResult.textContent = 'Checking your ID document...';
    try {
      const result = await EH.api('identity_check', { method: 'POST', body, timeout: 60000 });
      if (identityRevision !== revision) { checkResult.textContent = 'Your ID details changed during the check. Check the document again.'; return; }
      identityToken = result.token;
      checkResult.textContent = `${result.check.status}: ${result.check.message} Submit your registration for administrator review.`;
    } catch (error) {
      if (identityRevision === revision) checkResult.textContent = error.message;
    } finally { checking = false; checkButton.disabled = false; checkButton.removeAttribute('aria-busy'); submit.disabled = !ready || sending; }
  };
  let agency = null;
  if (role === 'personnel') {
    agency = $('#agency');
    const initialAgency = new URLSearchParams(location.search).get('agency') === 'PNP' ? 'PNP' : 'LTO';
    agency.value = initialAgency;
    $('#municipality').insertAdjacentHTML('beforeend', EH.MUNICIPALITIES.map(m => `<option>${esc(m)}</option>`).join(''));
    const updateLink = () => { $('#back-to-signin').href = '../index.html?role=personnel&agency=' + agency.value; };
    agency.onchange = updateLink;
    form.onreset = () => { clearIdentity(); setTimeout(() => { agency.value = initialAgency; errorBox.textContent = ''; updateLink(); updateIdType(); }, 0); };
    updateLink();
  } else form.onreset = () => { errorBox.textContent = ''; clearIdentity(); setTimeout(updateIdType, 0); };
  form.onsubmit = async event => {
    event.preventDefault(); if (!ready || sending || checking || !form.reportValidity()) return;
    errorBox.textContent = '';
    if ($('#register-password').value !== $('#register-confirm').value) { errorBox.textContent = 'The passwords do not match.'; $('#register-confirm').focus(); return; }
    if (identity.enabled && identity.required && !identityToken) { errorBox.textContent = 'Check your ID document before submitting your registration.'; checkButton.focus(); return; }
    const body = { role, name: value('#full-name'), email: value('#email'), phone: value('#phone'), password: $('#register-password').value };
    if (identityToken) body.identityToken = identityToken;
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
    identity = { ...identity, ...session.identityVerification };
    idFields.hidden = !identity.enabled; idFields.disabled = !identity.enabled;
    $('#id-service-status').textContent = identity.enabled ? 'Check your ID photos before submitting. Your account remains subject to administrator approval.' : identity.required ? 'Online ID checking is required but the service is unavailable. Contact the administrator before registering.' : 'Online ID checking is unavailable. Present your ID to an administrator for manual review.';
    $('#id-consent-label').textContent = 'I consent to sending my ID photos to Didit for the document check.' + (identity.ltoRegistryEnabled ? ' For an LTO license, I also consent to sending its number to Verihubs for a record check.' : '');
    updateIdType();
    ready = !(identity.required && !identity.enabled); submit.disabled = !ready;
  }).catch(error => { status.textContent = error.message; status.setAttribute('role', 'alert'); });
})();
