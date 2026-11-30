/* eHuli - registration requests remain pending until administrator approval. */
(function () {
  const { $, $$, esc, icon: I } = EH;
  $('#reg-theme-btn').onclick = EH.toggleTheme;
  const form = $('#registration-form'), role = form.dataset.registration;
  const submit = $('#register-submit'), status = $('#registration-status'), errorBox = $('#registration-error');
  let ready = false, sending = false, minPassword = 10;
  let identity = { enabled: false, required: false, maxFileBytes: 2097152 }, identityToken = '', identityRevision = 0, checking = false;
  const idFields = $('#id-upload-fields'), idType = $('#document-type'), idFront = $('#id-front'), idBack = $('#id-back');
  const idConsent = $('#id-consent'), checkButton = $('#check-id'), checkResult = $('#id-check-result'), idBackField = $('#id-back-field');
  const previewHost = $('#id-preview'), progressHost = $('#reg-progress');
  let previewURLs = [];
  const value = id => { const el = $(id, form); return el ? el.value.trim() : ''; };
  const limits = { 'full-name': 150, email: 190, phone: 32, license: 40, badge: 64, position: 120, plate: 32, mv: 64, 'make-model': 180 };
  Object.entries(limits).forEach(([id, maximum]) => { const input = $('#' + id, form); if (input) input.maxLength = maximum; });
  $$('.eye', form).forEach(b => { b.innerHTML = I('eye', 'sm'); });
  EH.pwToggle(form);
  const resetPwMeter = EH.bindPasswordStrength($('#register-password', form), {
    host: $('#register-pw-meter', form),
    confirm: $('#register-confirm', form),
    minLength: minPassword
  });
  const revokePreviews = () => { previewURLs.forEach(url => URL.revokeObjectURL(url)); previewURLs = []; };
  const updatePreviews = () => {
    if (!previewHost) return;
    revokePreviews();
    const sides = [
      ['Front of ID', idFront.files && idFront.files[0]],
      ...(idType.value !== 'passport' ? [['Back of ID', idBack.files && idBack.files[0]]] : [])
    ].filter(([, file]) => !!file);
    if (!sides.length) { previewHost.hidden = true; previewHost.innerHTML = ''; return; }
    previewHost.hidden = false;
    previewHost.innerHTML = sides.map(([sideLabel, file]) => {
      const okType = ['image/jpeg', 'image/png'].includes(file.type);
      const okSize = file.size > 0 && file.size <= identity.maxFileBytes;
      const kb = file.size >= 1048576 ? (file.size / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(file.size / 1024)) + ' KB';
      const url = okType ? URL.createObjectURL(file) : '';
      if (url) previewURLs.push(url);
      return `<div class="id-preview-card ${okType && okSize ? '' : 'invalid'}">${url ? `<img src="${url}" alt="${esc(sideLabel)} preview">` : '<div class="id-preview-fallback">Unsupported file</div>'}<div class="id-preview-meta"><b>${esc(sideLabel)}</b><small>${esc(file.name)} · ${esc(kb)}${!okSize ? ' (over limit)' : ''}</small></div></div>`;
    }).join('');
  };
  window.addEventListener('beforeunload', revokePreviews);
  const updateProgress = () => {
    if (!progressHost || !progressHost.isConnected || !$('#register-password', form)) return;
    const contactDone = !!(value('#full-name') && value('#email') && value('#phone') && (role === 'owner' ? value('#license') : value('#badge')));
    const pwVal = $('#register-password', form).value, cfVal = $('#register-confirm', form).value;
    const passwordDone = EH.strength(pwVal, minPassword) === 4 && pwVal === cfVal && pwVal.length > 0;
    const detailsDone = role === 'owner'
      ? !!(value('#vehicle-type') && value('#plate') && value('#mv') && value('#make-model'))
      : !!(value('#agency') && value('#municipality') && value('#position'));
    const steps = [
      ['Contact & identity', contactDone],
      ['Strong password', passwordDone],
      [role === 'owner' ? 'Vehicle claim details' : 'Agency assignment', detailsDone],
      ...(identity.enabled ? [['ID document check' + (identity.required ? '' : ' (optional)'), !!identityToken]] : [])
    ];
    const doneCount = steps.filter(([, ok]) => ok).length;
    progressHost.innerHTML = `<div class="reg-prog-head"><span>Form progress</span><b>${doneCount} / ${steps.length}</b></div><div class="reg-prog-bar"><i style="width:${Math.round((doneCount / steps.length) * 100)}%"></i></div><ul class="reg-prog-list">${steps.map(([label, ok]) => `<li class="${ok ? 'ok' : ''}">${I(ok ? 'check-circle' : 'clock', 'sm')}<span>${esc(label)}</span></li>`).join('')}</ul>`;
  };
  const clearIdentity = () => { identityToken = ''; identityRevision++; checkResult.innerHTML = ''; updateProgress(); };
  const updateIdType = () => {
    if (!idType || !idType.isConnected) return;
    const needsBack = idType.value !== 'passport';
    idBackField.hidden = !needsBack; idBack.disabled = !needsBack;
    idFront.required = !!identity.required; idBack.required = !!identity.required && needsBack;
    idConsent.required = !!identity.required;
    if (!needsBack) idBack.value = '';
    updatePreviews();
    updateProgress();
  };
  form.addEventListener('input', updateProgress);
  form.addEventListener('change', updateProgress);
  const onIdFileChange = input => () => {
    updatePreviews();
    const file = input && input.files && input.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > identity.maxFileBytes) {
      EH.toast('Use a JPEG or PNG photo up to 2 MB for each side.', 'err');
    }
  };
  idFront.addEventListener('change', onIdFileChange(idFront));
  idBack.addEventListener('change', onIdFileChange(idBack));
  ['#full-name', '#license', '#document-type', '#id-front', '#id-back', '#id-consent'].forEach(selector => {
    const input = $(selector, form);
    if (input) input.addEventListener('input', clearIdentity);
  });
  idType.addEventListener('change', () => { clearIdentity(); updateIdType(); });
  checkButton.onclick = async () => {
    if (!ready || checking || sending || !identity.enabled) return;
    clearIdentity();
    const inputs = [$('#full-name'), ...(role === 'owner' ? [$('#license')] : []), idFront, ...(idType.value !== 'passport' ? [idBack] : []), idConsent];
    for (const input of inputs) {
      if (!input.checkValidity()) {
        input.reportValidity();
        EH.toast(input.validationMessage || 'Complete the required identity details and ID photos first.', 'warn');
        return;
      }
    }
    if (!idFront.files.length || (idType.value !== 'passport' && !idBack.files.length) || !idConsent.checked) {
      const msg = 'Choose the required ID photos and agree to the document check.';
      EH.setFeedback(checkResult, 'err', msg); EH.btnState(checkButton, 'err'); EH.toast(msg, 'err'); return;
    }
    for (const input of [idFront, ...(idType.value !== 'passport' ? [idBack] : [])]) {
      const file = input.files[0];
      if (!['image/jpeg', 'image/png'].includes(file.type) || !file.size || file.size > identity.maxFileBytes) {
        const msg = 'Use a JPEG or PNG photo up to 2 MB for each side.';
        EH.setFeedback(checkResult, 'err', msg); EH.btnState(checkButton, 'err'); EH.toast(msg, 'err'); input.focus(); return;
      }
    }
    const body = new FormData();
    Object.entries({ role, name: value('#full-name'), documentType: idType.value, consent: '1', ...(role === 'owner' ? { license: value('#license') } : {}) }).forEach(([key, entry]) => body.append(key, entry));
    body.append('frontImage', idFront.files[0]);
    if (idType.value !== 'passport') body.append('backImage', idBack.files[0]);
    const revision = identityRevision;
    checking = true; checkButton.disabled = true; submit.disabled = true; checkButton.setAttribute('aria-busy', 'true');
    EH.setFeedback(checkResult, 'info', 'Checking your ID document...');
    try {
      const result = await EH.api('identity_check', { method: 'POST', body, timeout: 60000 });
      if (identityRevision !== revision) {
        const msg = 'Your ID details changed during the check. Check the document again.';
        EH.setFeedback(checkResult, 'warn', msg); EH.toast(msg, 'warn'); return;
      }
      identityToken = result.token;
      const passed = String(result.check.status || '').toLowerCase() === 'passed';
      const detailMsg = `${result.check.status}: ${result.check.message} Submit your registration for administrator review.`;
      EH.setFeedback(checkResult, passed ? 'ok' : 'warn', detailMsg);
      EH.btnState(checkButton, passed ? 'ok' : 'idle', passed ? 'ID Verified' : '');
      EH.toast(passed ? 'ID document check passed.' : 'ID check submitted for administrator review.', passed ? 'ok' : 'warn');
      updateProgress();
    } catch (error) {
      if (identityRevision === revision) {
        const msg = error.message || 'ID document check failed. Please try again.';
        EH.setFeedback(checkResult, 'err', msg);
        EH.btnState(checkButton, 'err');
        EH.toast(msg, 'err');
      }
    } finally { checking = false; checkButton.disabled = false; checkButton.removeAttribute('aria-busy'); submit.disabled = !ready || sending; }
  };
  let agency = null;
  if (role === 'personnel') {
    agency = $('#agency');
    const initialAgency = new URLSearchParams(location.search).get('agency') === 'PNP' ? 'PNP' : 'LTO';
    agency.value = initialAgency;
    $('#municipality').insertAdjacentHTML('beforeend', EH.MUNICIPALITIES.map(m => `<option>${esc(m)}</option>`).join(''));
    const updateLink = () => {
      $('#back-to-signin').href = 'ehuli.php?role=personnel&agency=' + agency.value;
      const obLink = $('#reg-onboarding-link');
      if (obLink) obLink.href = 'onboarding.php?role=' + agency.value.toLowerCase();
      const isPnp = agency.value === 'PNP';
      ['#deputation-no-field', '#deputation-exp-field', '#deputation-hint'].forEach(sel => {
        const el = $(sel, form);
        if (el) el.hidden = !isPnp;
      });
    };
    agency.onchange = updateLink;
    form.onreset = () => { clearIdentity(); resetPwMeter(); setTimeout(() => { agency.value = initialAgency; errorBox.innerHTML = ''; updateLink(); updateIdType(); updateProgress(); }, 0); if (!sending) EH.toast('Registration form cleared.', 'info'); };
    updateLink();
  } else form.onreset = () => { errorBox.innerHTML = ''; clearIdentity(); resetPwMeter(); setTimeout(() => { updateIdType(); updateProgress(); }, 0); if (!sending) EH.toast('Registration form cleared.', 'info'); };
  form.onsubmit = async event => {
    event.preventDefault(); if (!ready || sending || checking || !EH.checkForm(form)) return;
    errorBox.innerHTML = '';
    if ($('#register-password').value !== $('#register-confirm').value) {
      const msg = 'The passwords do not match.';
      EH.setFeedback(errorBox, 'err', msg); EH.btnState(submit, 'err'); EH.toast(msg, 'err'); $('#register-confirm').focus(); return;
    }
    if (identity.enabled && identity.required && !identityToken) {
      const msg = 'Check your ID document before submitting your registration.';
      EH.setFeedback(errorBox, 'err', msg); EH.btnState(submit, 'err'); EH.toast(msg, 'err'); checkButton.focus(); return;
    }
    const body = { role, name: value('#full-name'), email: value('#email'), phone: value('#phone'), password: $('#register-password').value };
    if (identityToken) body.identityToken = identityToken;
    if (role === 'owner') Object.assign(body, { license: value('#license'), plate: value('#plate'), mv: value('#mv'), vehicleType: value('#vehicle-type'), makeModel: value('#make-model') });
    else Object.assign(body, { badgeId: value('#badge'), agency: value('#agency'), municipality: value('#municipality'), position: value('#position'), ...(value('#pnp-unit') ? { pnpUnit: value('#pnp-unit') } : {}), ...(value('#deputation-no') ? { deputationNo: value('#deputation-no'), ...(value('#deputation-expiry') ? { deputationExpiry: value('#deputation-expiry') } : {}) } : {}) });
    sending = true; submit.disabled = true; submit.setAttribute('aria-busy', 'true'); submit.textContent = 'Submitting...';
    try {
      const result = await EH.api('register', { method: 'POST', body });
      const link = 'ehuli.php?role=' + role + (agency ? '&agency=' + agency.value : '');
      revokePreviews();
      form.reset();
      EH.toast('Registration submitted for administrator review.', 'ok');
      form.innerHTML = `<div class="registration-success" role="status">${I('check-circle', 'lg')}<h2>Registration submitted</h2><p>${esc(result.message || 'An administrator must approve your request before you can sign in.')}</p>${role === 'owner' ? '<p class="hint">Your vehicle records remain private until ownership has been verified and linked.</p>' : ''}<a class="btn btn-p" href="${link}">Back to sign in</a></div>`;
    } catch (error) {
      const msg = error.message || 'Registration could not be submitted. Please check your entries.';
      EH.setFeedback(errorBox, 'err', msg);
      EH.btnState(submit, 'err');
      EH.toast(msg, 'err');
      if (error.status === 403) { try { await EH.loadSession(); } catch (_) {} }
    } finally { sending = false; submit.disabled = false; submit.removeAttribute('aria-busy'); submit.textContent = 'Submit registration'; }
  };
  EH.syncThemeUI();
  EH.loadSession().then(session => {
    if (session.user) { location.replace(EH.workspaceURL(session.user)); return; }
    const minimum = session.minPassword || session.settings && session.settings.minPassword || 10;
    minPassword = minimum;
    resetPwMeter.setMin(minimum);
    $('#register-password').minLength = minimum; $('#register-confirm').minLength = minimum;
    $('#password-requirement').textContent = `Use at least ${minimum} characters, including uppercase and lowercase letters, a number, and a symbol.`;
    identity = { ...identity, ...session.identityVerification };
    idFields.hidden = !identity.enabled; idFields.disabled = !identity.enabled;
    $('#id-service-status').textContent = identity.enabled ? 'Check your ID photos before submitting. Your account remains subject to administrator approval.' : identity.required ? 'Online ID checking is required but the service is unavailable. Contact the administrator before registering.' : 'Online ID checking is unavailable. Present your ID to an administrator for manual review.';
    $('#id-consent-label').textContent = 'I consent to sending my ID photos to Didit for the document check.' + (identity.ltoRegistryEnabled ? ' For an LTO license, I also consent to sending its number to Verihubs for a record check.' : '');
    updateIdType();
    updateProgress();
    ready = !(identity.required && !identity.enabled); submit.disabled = !ready;
    if (!ready) EH.toast('Online ID verification is currently unavailable. Contact the administrator before registering.', 'warn');
  }).catch(error => {
    const msg = error.message || 'Unable to load registration service.';
    EH.setFeedback(status, 'err', msg);
    EH.toast(msg, 'err');
  });
})();
