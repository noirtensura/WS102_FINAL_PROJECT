/* eHuli - authenticated administrator workspace. */
(function () {
  const { icon: I, esc, $, $$, badge, pageHead, statCard, empty, fmtPHP } = EH;
  const D = () => EH.data, rows = key => D()[key] || [];
  const groupLabels = { admin: 'Administrator', lto: 'LTO Personnel', lto_sup: 'LTO Supervisor', pnp: 'PNP Personnel', owner: 'Vehicle Owner' };
  const roleLabels = { admin: 'Administrator', personnel: 'LTO / PNP Personnel', owner: 'Vehicle Owner' };
  const options = (values, selected) => values.map(value => { const [id, label] = Array.isArray(value) ? value : [value, value]; return `<option value="${esc(id)}" ${String(id) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`; }).join('');
  const field = (name, label, value = '', attrs = '', full = false, inputCls = '') => `<div class="field${full ? ' full' : ''}"><label for="am-${name}">${label}</label><input class="input${inputCls ? ' ' + inputCls : ''}" id="am-${name}" name="${name}" value="${esc(value)}" ${attrs}></div>`;
  const select = (name, label, values, selected = '', full = false) => `<div class="field${full ? ' full' : ''}"><label for="am-${name}">${label}</label><select class="select" id="am-${name}" name="${name}">${options(values, selected)}</select></div>`;
  const textArea = (name, label, value = '', attrs = '') => `<div class="field full"><label for="am-${name}">${label}</label><textarea class="textarea" id="am-${name}" name="${name}" ${attrs}>${esc(value)}</textarea></div>`;
  const userName = id => (rows('users').find(u => +u.id === +id) || {}).name || 'Not linked';
  const vehicleLabel = v => v.plate || v.conduction || v.mv || 'Unidentified vehicle';
  const roleTag = u => u.role === 'personnel' ? `${EH.agencyTag(u.agency)}${u.agency === 'PNP' && u.deputized ? ' ' + badge('Deputized', 'ok') : ''}` : `<span class="tag tag-${u.role === 'admin' ? 'adm' : 'own'}">${esc(roleLabels[u.role] || u.role)}</span>`;
  const ownerRequests = ownerId => rows('ownershipRequests').filter(r => +r.ownerId === +ownerId);
  const ownerClaims = ownerId => ownerRequests(ownerId).map(r => `<div class="card-sub card-b" style="margin-top:10px"><div class="row between wrap" style="margin-bottom:6px">${badge(r.requestType || 'Initial Claim', r.requestType === 'Sale / Transfer Report' ? 'warn' : 'info')}${badge(r.status || 'Pending')}</div><dl class="kv"><dt>Claimed plate</dt><dd class="mono">${esc(r.plate || 'Not supplied')}</dd><dt>Claimed MV file</dt><dd class="mono">${esc(r.mv || 'Not supplied')}</dd><dt>Vehicle</dt><dd>${esc(r.vehicleType || '')} ${esc(r.makeModel || '')}</dd>${r.deedOfSaleRef ? `<dt>Deed of Sale</dt><dd class="mono">${esc(r.deedOfSaleRef)}${r.deedOfSaleDate ? ' (' + esc(EH.fmtDate(r.deedOfSaleDate)) + ')' : ''}</dd>` : ''}${r.hpgMvccNo ? `<dt>PNP-HPG MVCC</dt><dd class="mono">${esc(r.hpgMvccNo)}</dd>` : ''}${r.buyerName ? `<dt>Buyer</dt><dd>${esc(r.buyerName)}${r.buyerContact ? ' · ' + esc(r.buyerContact) : ''}</dd>` : ''}</dl></div>`).join('') || '<p class="hint">No vehicle ownership claim was submitted.</p>';
  const idCheckCell = u => u.idCheck ? `${badge(u.idCheck.status, u.idCheck.status === 'Passed' ? 'ok' : 'warn')}<br><button type="button" class="btn btn-g sm" data-id-review="${u.id}">View ID check</button>` : '<span class="muted">Manual review</span>';
  const idCheckDetails = u => {
    const check = u.idCheck;
    if (!check) return '<p class="hint">No online ID check was submitted. Review the original identity documents.</p>';
    return `<div class="card-sub card-b" style="margin-top:16px"><h3>ID document check</h3><dl class="kv"><dt>Result</dt><dd>${badge(check.status, check.status === 'Passed' ? 'ok' : 'warn')}</dd><dt>Details</dt><dd>${esc(check.message || '')}</dd><dt>ID type</dt><dd>${esc(check.documentType || 'Not available')}</dd><dt>ID number</dt><dd class="mono">${esc(check.maskedNumber || 'Not available')}</dd><dt>Expiry</dt><dd class="mono">${esc(check.expirationDate ? EH.fmtDate(check.expirationDate) : 'Not detected')}</dd><dt>Name matches</dt><dd>${check.nameMatch ? 'Yes' : 'Needs review'}</dd><dt>License matches</dt><dd>${check.licenseMatch === null ? 'Not applicable' : check.licenseMatch ? 'Yes' : 'Needs review'}</dd><dt>LTO record check</dt><dd>${esc(check.registryStatus || 'Not configured')}</dd><dt>Checked</dt><dd class="mono">${esc(EH.fmtDT(check.checkedAt))}</dd></dl><p class="hint">An LTO record found by Verihubs confirms that the number exists; expired licenses can also be found. It does not establish current driving entitlement or prove that the applicant holds the ID. Confirm original documents before approval.</p></div>`;
  };
  const reviewIdCheck = target => {
    const button = target.closest('[data-id-review]');
    if (!button) return false;
    const user = rows('users').find(u => +u.id === +button.dataset.idReview);
    if (user) EH.modal({ title: 'ID document check', html: `<h3>${esc(user.name)}</h3>${idCheckDetails(user)}`, buttons: [{ label: 'Close', cls: 'btn-p' }] });
    return true;
  };

  function formModal({ title, html, action, collect, done, label = 'Save', onMount, size = 'lg', toast = 'Changes saved' }) {
    let sending = false;
    return EH.modal({ title, size,
      html: `<form id="admin-modal-form" class="form-grid">${html}<div class="field-error full" id="admin-modal-error" role="alert" hidden></div></form>`,
      buttons: [{ label: 'Cancel' }, { label, cls: 'btn-p', icon: 'check', onClick(close, ov) { $('#admin-modal-form', ov).requestSubmit(); return false; } }],
      onMount(ov, close) {
        const form = $('#admin-modal-form', ov), error = $('#admin-modal-error', ov);
        form.onsubmit = async e => {
          e.preventDefault(); if (sending || !EH.checkForm(form)) return;
          const save = $('.modal-f button:last-child', ov); EH.setFeedback(error, ''); sending = true; save.disabled = true; save.setAttribute('aria-busy', 'true'); save.textContent = 'Saving...';
          try {
            const values = Object.fromEntries(new FormData(form));
            await EH.api(action, { method: 'POST', body: collect ? collect(values, form) : values });
            await EH.reload(); close();
            const toastMsg = typeof toast === 'function' ? toast(values) : toast;
            EH.toast(toastMsg || 'Changes saved', 'ok');
            if (done) done();
          } catch (err) {
            const msg = err.message || 'The change could not be saved.';
            EH.setFeedback(error, 'err', msg);
            EH.btnState(save, 'err');
            EH.toast(msg, 'err');
            error.scrollIntoView({ block: 'nearest' });
          } finally {
            sending = false;
            if (save.isConnected) { save.disabled = false; save.removeAttribute('aria-busy'); save.textContent = label; }
          }
        };
        if (onMount) onMount(ov, form, close);
      }
    });
  }
  function confirmChange({ title, html, action, payload, done, label = 'Confirm', cls = 'btn-p', cancelLabel = 'Cancel', toast = 'Changes saved' }) {
    let pending = false;
    EH.modal({ title, size: 'sm confirm-modal', centered: true, html: `<div class="confirm-copy">${html}</div><div class="field-error" id="confirm-error" role="alert" hidden></div>`, buttons: [{ label: cancelLabel, cls: 'btn-g' }, { label, cls, onClick(close, ov) {
      if (pending) return false; pending = true; const button = $('.modal-f button:last-child', ov); const error = $('#confirm-error', ov); EH.setFeedback(error, ''); button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'Processing...';
      (async () => {
        try { await EH.api(action, { method: 'POST', body: payload }); await EH.reload(); close(); EH.toast(toast, 'ok'); if (done) done(); }
        catch (err) {
          const msg = err.message || 'The action could not be completed.';
          EH.setFeedback(error, 'err', msg);
          EH.btnState(button, 'err');
          EH.toast(msg, 'err');
        } finally {
          pending = false;
          if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); button.textContent = label; }
        }
      })(); return false;
    } }] });
  }
  const downloadCSV = (filename, header, records) => {
    if (!records.length) { EH.toast('No matching records to export.', 'warn'); return; }
    EH.csv(filename, [header, ...records]);
    EH.toast(`Exported ${records.length} record${records.length === 1 ? '' : 's'} to CSV.`, 'ok');
  };
  let pendingUsersFilter = '', pendingOwnersFilter = '';
  const parseMakeModel = raw => {
    const parts = String(raw || '').trim().split(/\s+/).filter(Boolean);
    return { make: parts[0] || '', model: parts.slice(1).join(' ') };
  };
  function userForm(user, done) {
    const isNew = !user, u = user || { role: 'personnel', group: 'lto', status: 'Active' };
    const minLen = Number(D().settings?.minPassword) || 10;
    const groups = role => Object.entries(groupLabels).filter(([key]) => role === 'personnel' ? ['lto', 'lto_sup', 'pnp'].includes(key) : key === role);
    formModal({ title: isNew ? 'Add user account' : 'Edit user account', action: 'user_save', done, label: isNew ? 'Create account' : 'Save changes', toast: isNew ? 'Account created' : 'Account updated',
      html: field('name', 'Full name *', u.name, 'required maxlength="150" autocomplete="name"') + field('username', 'Username *', u.username, 'required maxlength="80" autocomplete="off"') +
        field('email', 'Email address *', u.email, 'type="email" required maxlength="190"') + field('phone', 'Contact number', u.phone, 'type="tel" maxlength="30"') +
        select('role', 'Account type *', Object.entries(roleLabels), u.role) + select('group', 'Role / permission group *', groups(u.role), u.group) +
        select('status', 'Account status *', ['Pending', 'Active', 'Inactive', 'Suspended'], u.status) +
        `<div class="field"><label for="am-password">${isNew ? 'Initial password *' : 'New password (optional)'}</label><div class="pw-wrap"><input class="input" id="am-password" name="password" type="password" autocomplete="new-password" minlength="${minLen}" maxlength="72" ${isNew ? 'required' : ''}><button type="button" class="eye" aria-label="Show password">${I('eye', 'sm')}</button></div><div class="row wrap" style="margin-top:6px"><button type="button" class="btn btn-g sm" id="am-gen-pw">${I('key', 'sm')} Generate</button><button type="button" class="btn btn-g sm" id="am-copy-pw" hidden>${I('copy', 'sm')} Copy</button></div></div>` +
        `<div class="full" id="am-pw-meter"></div>` +
        `<div class="full form-grid" id="am-personnel-fields" ${u.role === 'personnel' ? '' : 'hidden'}>` +
          field('pnpUnit', 'Office / Station / Unit', u.pnpUnit || '', 'maxlength="120" placeholder="e.g. Antique PHPT or Sibalom MPS"') +
          field('deputationNo', 'LTO Deputation Order # (PNP/HPG)', u.deputationNo || '', 'maxlength="64" style="text-transform:uppercase" placeholder="Leave blank if Municipal TCT/OVR only"', false, 'mono') +
          field('deputationExpiry', 'Deputation expiry date', u.deputationExpiry || '', 'type="date"', false, 'mono') +
          '<p class="hint full">Under RA 4136 Sec. 29/62 and DILG directives, PNP personnel with an active LTO Deputation Order # may issue TOP/e-TOP routed to LTO LETAS.</p>' +
        `</div>` +
        `<p class="hint full">${isNew ? 'Use a unique password and share it securely with the account holder.' : 'Leave the password blank to keep the current password.'} Check agency identity before approving a personnel account.</p>${!isNew ? `<div class="full">${idCheckDetails(u)}</div>` : ''}`,
      collect(values) {
        const payload = { ...values };
        if (!isNew) { payload.id = u.id; payload.role = u.role; }
        if (!payload.password) delete payload.password;
        if (payload.role !== 'personnel') { delete payload.pnpUnit; delete payload.deputationNo; delete payload.deputationExpiry; }
        return payload;
      },
      onMount(ov) {
        const roleEl = $('#am-role', ov), persFields = $('#am-personnel-fields', ov);
        roleEl.disabled = !isNew;
        roleEl.onchange = e => {
          $('#am-group', ov).innerHTML = options(groups(e.target.value), '');
          persFields.hidden = e.target.value !== 'personnel';
        };
        EH.pwToggle(ov);
        const pwInput = $('#am-password', ov), copyBtn = $('#am-copy-pw', ov);
        const meter = EH.bindPasswordStrength(pwInput, { host: $('#am-pw-meter', ov), minLength: minLen });
        pwInput.addEventListener('input', () => { copyBtn.hidden = !pwInput.value; });
        $('#am-gen-pw', ov).onclick = () => {
          pwInput.value = EH.generatePassword(Math.max(14, minLen + 2));
          pwInput.type = 'text';
          const eye = $('.eye', ov);
          if (eye) { eye.innerHTML = I('eye-off', 'sm'); eye.setAttribute('aria-label', 'Hide password'); }
          copyBtn.hidden = false;
          meter.update();
          EH.toast('Strong password generated', 'ok');
        };
        copyBtn.onclick = () => EH.copy(pwInput.value, 'Password');
      }
    });
  }
  function vehicleForm(vehicle, done, prefill = null) {
    const isEdit = !!vehicle;
    const v = vehicle || prefill || { reg: 'Active', ownerId: null };
    const owners = rows('users').filter(u => u.role === 'owner' && u.verification === 'Verified' && u.status === 'Active');
    formModal({ title: isEdit ? 'Edit vehicle' : 'Add vehicle', action: 'vehicle_save', done, label: isEdit ? 'Save vehicle' : 'Add vehicle', toast: isEdit ? 'Vehicle updated' : 'Vehicle added',
      html: field('plate', 'Plate number', v.plate, 'maxlength="30" style="text-transform:uppercase"', false, 'mono') + field('mv', 'MV file number', v.mv, 'maxlength="60"', false, 'mono') +
        field('conduction', 'Conduction sticker', v.conduction, 'maxlength="40" style="text-transform:uppercase"', false, 'mono') + field('type', 'Vehicle type *', v.type, 'required maxlength="50" placeholder="Motorcycle, sedan, SUV..."') +
        field('make', 'Make *', v.make, 'required maxlength="80"') + field('model', 'Model *', v.model, 'required maxlength="100"') + field('color', 'Color', v.color, 'maxlength="40"') +
        select('reg', 'Registration status *', ['Active', 'Expired', 'Conduction'], v.reg || 'Active') + field('regExpiry', 'Registration expiry', v.regExpiry, 'type="date"') + field('regOwner', 'Registered owner name', v.regOwner || v.ownerName, 'maxlength="150"') +
        select('ownerId', 'Link to verified owner', [['', 'No owner account linked'], ...owners.map(o => [o.id, `${o.name} (${o.username})`])], v.ownerId || '') + '<p class="hint full">Enter at least one vehicle identifier. Check ownership documents before linking an owner account.</p>',
      collect(values) { if (!values.plate.trim() && !values.mv.trim() && !values.conduction.trim()) throw new Error('Enter a plate number, MV file number, or conduction sticker.'); return { ...values, ...(isEdit ? { id: vehicle.id } : {}), ownerId: values.ownerId ? Number(values.ownerId) : null }; }
    });
  }
  function vehicleHistoryModal(v) {
    const list = rows('violations').filter(item => +item.vehicleId === +v.id).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const catName = id => (rows('types').find(t => +t.id === +id) || {}).name || 'Violation';
    const hist = v.ownershipHistory || [];
    EH.modal({
      title: 'Vehicle Enforcement & Ownership History',
      size: 'lg',
      html: `<div class="row between wrap" style="margin-bottom:16px">${EH.plate(v)}<div class="row wrap">${badge(v.reg || 'Active')}${v.openAlarms ? badge(v.openAlarms + ' Open Alarm' + (v.openAlarms === 1 ? '' : 's'), 'warn') : badge('0 Open Alarms', 'ok')}</div></div><p class="muted" style="margin-bottom:16px">${esc(v.make)} ${esc(v.model)} · ${esc(v.type)} · MV ${esc(v.mv || 'Not supplied')}</p>
        <h3 style="font-size:15px;margin-bottom:10px">Enforcement citations (${list.length})</h3>
        ${list.length ? `<div class="col">${list.map(c => `<div class="card-sub card-b"><div class="row between wrap"><div class="row wrap" style="gap:6px"><b class="mono">${esc(c.citation)}</b>${badge(c.ticketType || 'e-TOP')}</div><div class="row wrap">${EH.agencyTag(c.agency)}${badge(c.status)}</div></div><p style="margin-top:8px"><b>${esc(catName(c.typeId))}</b>${c.assessedFine != null ? ' · <span class="mono">' + esc(fmtPHP(c.assessedFine)) + '</span>' : ''}</p><p class="hint" style="margin-top:4px">${esc(c.municipality)} · ${esc(c.location)} · ${esc(EH.fmtDT(c.at))}${c.orNumber ? ' · OR #' + esc(c.orNumber) : ''}</p></div>`).join('')}</div>` : empty('No citations recorded', 'This vehicle currently has a clean enforcement record.')}
        ${hist.length ? `<div class="divider"></div><h3 style="font-size:15px;margin-bottom:10px">Ownership &amp; transfer log (${hist.length})</h3><div class="tl">${hist.map(h => `<div class="tl-i ok"><b>${esc(h.registeredOwner || 'Unlinked')}</b><small>${esc(EH.fmtDT(h.startedAt))}${h.endedAt ? ' → ' + esc(EH.fmtDT(h.endedAt)) : ' (Current)'} · By ${esc(h.recordedBy || 'System')}</small><p>${esc(h.transferReason || '')}${h.deedOfSaleRef ? ' · Deed: ' + esc(h.deedOfSaleRef) : ''}${h.hpgMvccNo ? ' · HPG MVCC: ' + esc(h.hpgMvccNo) : ''}</p></div>`).join('')}</div>` : ''}`,
      buttons: [{ label: 'Close', cls: 'btn-p' }]
    });
  }
  function linkForm(vehicle, done) {
    const owners = rows('users').filter(u => u.role === 'owner' && u.verification === 'Verified' && u.status === 'Active');
    if (!owners.length) { EH.toast('Verify and activate an owner account before linking a vehicle.', 'warn'); return; }
    const hasAlarms = Number(vehicle.openAlarms || 0) > 0;
    formModal({ title: vehicle.ownerId ? 'Transfer / Change Vehicle Owner' : 'Link Vehicle to Owner', action: 'vehicle_link', done, label: 'Link vehicle', size: 'lg', toast: vehicle.ownerId ? 'Vehicle ownership updated' : 'Vehicle linked to owner',
      html: `<p class="full">Vehicle: <b class="mono">${esc(vehicleLabel(vehicle))}</b>${vehicle.ownerId ? ' · Current owner: <b>' + esc(userName(vehicle.ownerId)) + '</b>' : ''}</p>` +
        (hasAlarms ? `<div class="alert al-warn full">${I('alert')}<span><b>${vehicle.openAlarms} Unsettled Citation Alarm${vehicle.openAlarms === 1 ? '' : 's'}:</b> Transferring this vehicle to a different owner requires settling open citations first or recording an explicit administrative override.</span></div>` : '') +
        select('ownerId', 'Verified vehicle owner *', [['', 'Select owner'], ...owners.map(o => [o.id, `${o.name} (${o.username})`])], vehicle.ownerId || '', true) +
        field('deedOfSaleRef', 'Closed Deed of Sale ref (optional)', '', 'maxlength="80" placeholder="Notarized doc / notary ref"', false, 'mono') +
        field('hpgMvccNo', 'PNP-HPG MVCC # (optional)', '', 'maxlength="64" style="text-transform:uppercase" placeholder="Motor Vehicle Clearance Certificate #"', false, 'mono') +
        field('transferReason', 'Link / transfer note', '', 'maxlength="200" placeholder="e.g. LTO Transfer of Ownership verified"', true) +
        `<div class="full form-grid" id="alarm-override-wrap" hidden><div class="field full"><label><input type="checkbox" id="am-override-check" name="overrideOpenAlarms" value="1"> <span>Authorize transfer override despite ${vehicle.openAlarms || 0} open citation alarm(s)</span></label></div>` +
        field('overrideReason', 'Administrative override justification *', '', 'maxlength="200" placeholder="Enter documented court / LTO clearance authorization"', true) + `</div>` +
        '<div class="full" id="link-claims"></div><p class="hint full">Confirm original LTO OR/CR, Closed Deed of Sale, and PNP-HPG MVCC before reassigning ownership.</p>',
      collect(values, form) {
        if (!values.ownerId) throw new Error('Select a verified owner.');
        const overrideOn = !!$('#am-override-check', form)?.checked;
        return {
          vehicleId: vehicle.id,
          ownerId: Number(values.ownerId),
          deedOfSaleRef: values.deedOfSaleRef || '',
          hpgMvccNo: values.hpgMvccNo || '',
          transferReason: values.transferReason || '',
          ...(overrideOn ? { overrideOpenAlarms: true, overrideReason: values.overrideReason || '' } : {})
        };
      },
      onMount(ov) {
        const owner = $('#am-ownerId', ov), ovWrap = $('#alarm-override-wrap', ov), ovReason = $('#am-overrideReason', ov);
        const show = () => {
          $('#link-claims', ov).innerHTML = owner.value ? ownerClaims(+owner.value) : '';
          const transferring = hasAlarms && vehicle.ownerId && owner.value && Number(owner.value) !== Number(vehicle.ownerId);
          ovWrap.hidden = !transferring;
          if (ovReason) ovReason.required = !!transferring && !!$('#am-override-check', ov).checked;
        };
        owner.onchange = show;
        $('#am-override-check', ov).onchange = show;
        show();
      }
    });
  }
  function reviewRequestModal(req, done) {
    const isSale = req.requestType === 'Sale / Transfer Report';
    formModal({ title: `Review ${req.requestType} · ${req.plate || req.mv}`, action: 'vehicle_request_review', done, label: 'Save decision', size: 'lg', toast: values => values.decision === 'Approved' ? 'Ownership request approved' : 'Ownership request rejected',
      html: `<div class="card-sub card-b full"><dl class="kv"><dt>Submitted by</dt><dd><b>${esc(req.ownerName)}</b> · <span class="mono">${esc(EH.fmtDT(req.created))}</span></dd><dt>Vehicle</dt><dd><b class="mono">${esc(req.plate || req.mv)}</b> (${esc(req.vehicleType)} ${esc(req.makeModel)})</dd>${req.deedOfSaleRef ? `<dt>Closed Deed of Sale</dt><dd class="mono">${esc(req.deedOfSaleRef)}${req.deedOfSaleDate ? ' (' + esc(EH.fmtDate(req.deedOfSaleDate)) + ')' : ''}</dd>` : ''}${req.hpgMvccNo ? `<dt>PNP-HPG MVCC</dt><dd class="mono">${esc(req.hpgMvccNo)}</dd>` : ''}${req.buyerName ? `<dt>Reported Buyer</dt><dd>${esc(req.buyerName)}${req.buyerContact ? ' · ' + esc(req.buyerContact) : ''}</dd>` : ''}</dl></div>` +
        select('decision', 'Review decision *', [['Approved', 'Approve Request'], ['Rejected', 'Reject Request']], 'Approved', true) +
        (isSale ? `<div class="field full"><label><input type="checkbox" id="am-unlink-sale" name="unlinkOnSale" value="1" checked> <span>Unlink seller portal access and record transfer history upon approval (retains enforcement history)</span></label></div>` : '') +
        textArea('reviewNote', 'Administrator verification note *', '', 'required maxlength="500" placeholder="Record documents inspected (OR/CR, notarized Deed of Sale, PNP-HPG MVCC)"'),
      collect(values, form) {
        return { id: req.id, decision: values.decision, reviewNote: values.reviewNote, unlinkOnSale: !!$('#am-unlink-sale', form)?.checked };
      }
    });
  }
  function categoryForm(category, done) {
    const t = category || { status: 'Active', severity: 'Light', demeritPoints: 1, docs: [] };
    formModal({ title: category ? 'Edit violation category' : 'Add violation category', action: 'type_save', done, label: category ? 'Save category' : 'Add category', toast: category ? 'Violation category updated' : 'Violation category added',
      html: field('code', 'Reference code *', t.code, 'required maxlength="20" style="text-transform:uppercase"', false, 'mono') +
        select('status', 'Status', ['Active', 'Inactive'], t.status) +
        field('name', 'Violation name *', t.name, 'required maxlength="180"', true) +
        select('severity', 'RA 10930 Severity *', ['Light', 'Less Grave', 'Grave'], t.severity || 'Light') +
        select('demeritPoints', 'RA 10930 Demerit Points *', [['0', '0 pts (Non-demerit / Ordinance)'], ['1', '1 pt (Light)'], ['3', '3 pts (Less Grave)'], ['5', '5 pts (Grave)']], String(t.demeritPoints ?? 1)) +
        field('legalBasis', 'Legal basis / statute', t.legalBasis || '', 'maxlength="120" placeholder="e.g. JAO 2014-01 Sec. II-A / RA 10054"', true) +
        field('fineFirst', '1st Offense Fine (PHP)', t.fineFirst ?? '', 'type="number" step="0.01" min="0" placeholder="1000.00"', false, 'mono') +
        field('fineSecond', '2nd Offense Fine (PHP)', t.fineSecond ?? '', 'type="number" step="0.01" min="0" placeholder="2000.00"', false, 'mono') +
        field('fineThird', '3rd Offense Fine (PHP)', t.fineThird ?? '', 'type="number" step="0.01" min="0" placeholder="5000.00"', false, 'mono') +
        field('fineSubsequent', '4th+ / Subsequent Fine (PHP)', t.fineSubsequent ?? '', 'type="number" step="0.01" min="0" placeholder="10000.00"', false, 'mono') +
        field('accessoryPenalty', 'Accessory penalty (suspension / impoundment)', t.accessoryPenalty || '', 'maxlength="255" placeholder="e.g. 3-month DL suspension / Vehicle impoundment"', true) +
        field('penalty', 'Penalty summary text (auto-filled if left blank)', t.penalty, 'maxlength="160" placeholder="Approved agency assessment summary"', true, 'mono') +
        textArea('note', 'Settlement instructions', t.note, 'maxlength="5000"') +
        textArea('docs', 'Required documents (one per line)', (t.docs || []).join('\n'), 'maxlength="7680"') +
        '<p class="hint full">Configure approved JAO 2014-01, Republic Act, or Municipal Ordinance schedules. Numeric tiers automatically calculate 1st/2nd/3rd+ offense fines.</p>',
      collect(values) {
        return {
          ...values,
          ...(category ? { id: category.id } : {}),
          demeritPoints: Number(values.demeritPoints),
          docs: values.docs.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
        };
      },
      onMount(ov) {
        $('#am-severity', ov).onchange = e => {
          const map = { Light: '1', 'Less Grave': '3', Grave: '5' };
          if (map[e.target.value]) $('#am-demeritPoints', ov).value = map[e.target.value];
        };
      }
    });
  }
  function holidayForm(done) {
    formModal({ title: 'Add Non-Working Holiday', action: 'holiday_save', done, label: 'Save holiday', size: 'sm', toast: 'Holiday added to calendar',
      html: field('date', 'Holiday date *', '', 'type="date" required', true, 'mono') +
        field('name', 'Holiday name *', '', 'required maxlength="120" placeholder="e.g. Antique Foundation Day"', true) +
        select('scope', 'Scope *', ['National', 'Provincial'], 'Provincial', true) +
        '<p class="hint full">Declared holidays are excluded when computing the 15-working-day DOTr/LTO settlement period.</p>'
    });
  }
  const dashboard = {
    title: 'Dashboard',
    render(root, ctx) {
      const accounts = rows('users'), violations = rows('violations'), vehicles = rows('vehicles'), activity = rows('audit');
      const pendingOwners = accounts.filter(u => u.role === 'owner' && u.verification !== 'Verified');
      const pendingPersonnel = accounts.filter(u => u.role === 'personnel' && u.status === 'Pending');
      const pendingClaims = rows('ownershipRequests').filter(r => r.status === 'Pending' && r.requestType !== 'Initial Claim');
      const overdueViolations = violations.filter(v => v.isOverdue);
      const linkedVehicles = vehicles.filter(v => !!v.ownerId).length;
      const ltoCount = violations.filter(v => v.agency === 'LTO').length;
      const pnpCount = violations.filter(v => v.agency === 'PNP').length;
      const activeCats = rows('types').filter(t => t.status === 'Active').length;
      const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
      const year = +parts.find(p => p.type === 'year').value, month = +parts.find(p => p.type === 'month').value;
      const months = Array.from({ length: 6 }, (_, i) => { const date = new Date(Date.UTC(year, month - 6 + i, 1)), key = date.toISOString().slice(0, 7); return { label: date.toLocaleString('en', { timeZone: 'UTC', month: 'short' }), value: violations.filter(v => String(v.at).startsWith(key)).length }; });
      const pendingQueueHtml = pendingOwners.length
        ? `<div class="card sect verify-queue-card"><div class="card-h"><div><h3>Pending Owner ID Verifications</h3><p>Review online ID document checks and activate eligible vehicle owners</p></div><a class="btn btn-s sm" href="#/owners">Open queue (${pendingOwners.length}) ${I('arrow-right', 'sm')}</a></div><div class="verify-queue">${pendingOwners.slice(0, 4).map(u => {
            const check = u.idCheck;
            const checkBadge = check
              ? badge(check.status === 'Passed' ? 'ID Check Passed' : check.status, check.status === 'Passed' ? 'ok' : 'warn')
              : badge('Manual review', 'mute');
            return `<div class="vq-row"><div class="ucell"><div class="avatar">${esc(EH.initials(u.name))}</div><div><b>${esc(u.name)}</b><small>${esc(u.email)}</small></div></div><div class="vq-lic"><span class="vq-lbl">Driver License ID</span><span class="mono">${esc(u.license || 'Not supplied')}</span></div><div class="vq-status">${checkBadge}</div><div class="vq-act">${check ? `<button type="button" class="btn btn-g sm" data-id-review="${u.id}">View check</button>` : ''}<button type="button" class="btn btn-ok sm" data-dash-verify="${u.id}">${I('check', 'sm')} Verify</button></div></div>`;
          }).join('')}</div></div>`
        : `<div class="card sect verify-queue-card"><div class="card-h"><div><h3>Pending Owner ID Verifications</h3><p>All registered vehicle owner accounts have been verified</p></div><a class="btn btn-g sm" href="#/owners">Manage Owners &amp; Vehicles ${I('arrow-right', 'sm')}</a></div><div class="card-b"><div class="alert al-ok" style="margin:0">${I('check-circle')}<span><b>Verification queue is clear.</b> New owner registration requests and ID document checks will appear here for review.</span></div></div></div>`;
      const activeUsers = accounts.filter(u => u.status === 'Active').length;
      const activePersonnel = accounts.filter(u => u.role === 'personnel' && u.status === 'Active').length;
      root.innerHTML = `<div class="hero hero-split"><div class="hero-copy"><div class="hero-eyebrow"><span>Province of Antique &middot; Traffic enforcement</span></div><h1>Administrator workspace</h1><p>Manage account access, PNP/LTO deputations, owner transfers, holiday schedules, and enforcement activity across Antique</p></div><div class="row wrap hero-actions"><a class="btn btn-p" href="#/users">${I('users')} User accounts</a><a class="btn btn-g" href="#/owners">${I('user-check')} Owners &amp; vehicles</a></div></div>
        ${(pendingOwners.length || pendingPersonnel.length || pendingClaims.length) ? `<div class="alert al-warn sect action-banner">${I('alert')}<div class="grow"><b>Pending approvals need review:</b> ${[pendingOwners.length ? `${pendingOwners.length} owner verification${pendingOwners.length === 1 ? '' : 's'}` : '', pendingPersonnel.length ? `${pendingPersonnel.length} personnel request${pendingPersonnel.length === 1 ? '' : 's'}` : '', pendingClaims.length ? `${pendingClaims.length} vehicle claim/transfer${pendingClaims.length === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ')}.</div><div class="row wrap">${pendingOwners.length ? `<button type="button" class="btn btn-s sm" id="jump-pending-owners">Review owners</button>` : ''}${pendingClaims.length ? `<button type="button" class="btn btn-s sm" id="jump-pending-claims">Review transfers</button>` : ''}${pendingPersonnel.length ? `<button type="button" class="btn btn-s sm" id="jump-pending-users">Review personnel</button>` : ''}</div></div>` : ''}
        <div class="grid g4 sect">${[
          { label: 'Registered users', value: accounts.length, tone: 'acc', href: '#/users', sub: `${activeUsers} active accounts` },
          { label: 'Active personnel', value: activePersonnel, tone: 'info', href: '#/users', sub: `${pendingPersonnel.length} pending requests` },
          { label: 'Violations recorded', value: violations.length, tone: overdueViolations.length ? 'bad' : 'warn', href: '#/audit', sub: overdueViolations.length ? `${overdueViolations.length} overdue alarm${overdueViolations.length === 1 ? '' : 's'}` : `LTO ${ltoCount} · PNP ${pnpCount}` },
          { label: 'Pending verifications', value: pendingOwners.length + pendingClaims.length, tone: (pendingOwners.length + pendingClaims.length) ? 'warn' : 'ok', href: '#/owners', sub: `${pendingOwners.length} owners · ${pendingClaims.length} transfers` }
        ].map(statCard).join('')}</div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><div><h3>Enforcement activity</h3><p>Monthly record totals for the last six months</p></div><span class="mono muted" style="font-size:12px">6 months</span></div><div class="card-b">${EH.bars(months)}</div></div>
        <div class="card"><div class="card-h"><div><h3>Case status</h3><p>Distribution across enforcement stages</p></div></div><div class="card-b">${EH.donut(EH.STATUSES.map((label, i) => ({ label, value: violations.filter(v => v.status === label).length, color: ['#d9923b', '#4fa3eb', '#dc5a52', '#3fb984', '#2f9e6f', '#8c9099'][i] })).filter(s => s.value > 0 || ['Pending', 'Under Review', 'Settled', 'Forwarded'].includes(s.label)), 'Cases')}</div></div></div>
        ${pendingQueueHtml}
        <div class="grid g-main sect"><div class="card"><div class="card-h"><h3>Recent activity</h3><a class="btn btn-g sm" href="#/audit">View all ${I('arrow-right', 'sm')}</a></div>${activity.slice(0, 6).map(a => `<div class="list-i"><span class="activity-dot" aria-hidden="true"></span><div class="t"><b>${esc(a.desc)}</b><small title="${esc(EH.fmtDT(a.at))}">${esc(a.userName || 'System')} &middot; <span class="mono">${esc(EH.relTime(a.at))}</span></small></div></div>`).join('') || empty('No activity available', 'Account and record activity will appear here.')}</div>
        <div class="card"><div class="card-h"><h3>System snapshot</h3><span class="mono muted" style="font-size:12px">Connected</span></div><div class="card-b"><dl class="kv"><dt>Vehicles linked</dt><dd class="mono">${linkedVehicles} / ${vehicles.length}</dd><dt>Agency records</dt><dd class="mono">LTO ${ltoCount} &middot; PNP ${pnpCount}</dd><dt>Active categories</dt><dd class="mono">${activeCats} / ${rows('types').length}</dd><dt>LTO settlement window</dt><dd class="mono">${esc(D().settings?.ltoSettlementDays || 15)} working days</dd><dt>Configured holidays</dt><dd class="mono">${rows('holidays').length}</dd><dt>Signed in as</dt><dd>${esc(EH.user.name)}</dd></dl></div></div></div>`;
      const jumpOwners = $('#jump-pending-owners', root);
      if (jumpOwners) jumpOwners.onclick = () => { ownerTab = 'owners'; pendingOwnersFilter = 'Pending'; ctx.go('owners'); };
      const jumpClaims = $('#jump-pending-claims', root);
      if (jumpClaims) jumpClaims.onclick = () => { ownerTab = 'requests'; pendingOwnersFilter = 'Pending'; ctx.go('owners'); };
      const jumpUsers = $('#jump-pending-users', root);
      if (jumpUsers) jumpUsers.onclick = () => { pendingUsersFilter = 'Pending'; ctx.go('users'); };
      root.onclick = e => {
        if (reviewIdCheck(e.target)) return;
        const verifyBtn = e.target.closest('[data-dash-verify]');
        if (verifyBtn) {
          const u = accounts.find(user => +user.id === +verifyBtn.dataset.dashVerify);
          if (u) {
            confirmChange({
              title: 'Verify & activate owner?',
              html: `<p>Confirm that you have checked the identity and ownership documents for <b>${esc(u.name)}</b>. This activates their owner account; vehicle linking is done separately.</p><dl class="kv" style="margin-top:16px"><dt>License number</dt><dd class="mono">${esc(u.license || 'Not supplied')}</dd><dt>Contact</dt><dd>${esc(u.email)}<br>${esc(u.phone || '')}</dd></dl>${idCheckDetails(u)}${ownerClaims(u.id)}`,
              action: 'owner_verify',
              payload: { id: u.id },
              done: ctx.rerender,
              label: 'Verify and activate',
              cls: 'btn-ok',
              toast: 'Owner verified and activated'
            });
          }
        }
      };
    }
  };
  const users = {
    title: 'User Accounts',
    render(root, ctx) {
      const initStatus = pendingUsersFilter; pendingUsersFilter = '';
      root.innerHTML = pageHead('User Accounts', 'Manage administrator, LTO/PNP personnel deputations, and vehicle owner accounts', `<button type="button" class="btn btn-g" id="export-users">${I('download')} Export CSV</button><button type="button" class="btn btn-p" id="add-user">${I('plus')} Add user</button>`) + '<div id="users-table"></div>';
      const table = EH.table($('#users-table', root), { rows: () => rows('users'), text: u => `${u.name} ${u.username} ${u.email} ${u.agency} ${u.deputationNo || ''} ${u.pnpUnit || ''}`, placeholder: 'Search name, username or email', empty: 'No accounts found',
        initialFilters: initStatus ? { 1: initStatus } : {},
        filters: [{ label: 'Type', options: Object.values(roleLabels), match: (u, label) => roleLabels[u.role] === label }, { label: 'Status', options: ['Pending', 'Active', 'Inactive', 'Suspended'], match: (u, status) => u.status === status }],
        columns: [
          { label: 'User', sort: u => u.name, render: u => `<div class="ucell"><div class="avatar">${esc(EH.initials(u.name))}</div><div><b>${esc(u.name)}</b><small>@${esc(u.username)}<br>${esc(u.email)}</small></div></div>` },
          { label: 'Account type', sort: u => u.role, render: roleTag },
          { label: 'Role / Deputation', sort: u => u.group, render: u => `${esc(groupLabels[u.group] || u.group)}${u.deputationNo ? '<br><small class="muted mono">' + esc(u.deputationNo) + '</small>' : ''}` },
          { label: 'Status', sort: u => u.status, render: u => badge(u.status) },
          { label: 'ID check', render: idCheckCell },
          { label: 'Last login', sort: u => u.lastLogin || '', render: u => esc(EH.fmtDT(u.lastLogin)) },
          { label: 'Actions', render: u => `<div class="act"><button class="btn btn-g sm" data-user-edit="${u.id}">${I('edit', 'sm')} Edit</button>${+u.id === +EH.user.id ? '' : `<button class="btn ${u.status === 'Active' ? 'btn-d' : 'btn-ok'} sm" data-user-toggle="${u.id}">${u.status === 'Active' ? 'Deactivate' : 'Activate'}</button>`}</div>` }
        ] });
      $('#add-user', root).onclick = () => userForm(null, ctx.rerender);
      $('#export-users', root).onclick = () => downloadCSV('ehuli-users.csv', ['Name', 'Username', 'Email', 'Account type', 'Role group', 'Deputation #', 'Unit', 'Status', 'Last login'], table.rows().map(u => [u.name, u.username, u.email, roleLabels[u.role] || u.role, groupLabels[u.group] || u.group, u.deputationNo || '', u.pnpUnit || '', u.status, u.lastLogin || '']));
      root.onclick = e => {
        if (reviewIdCheck(e.target)) return;
        const edit = e.target.closest('[data-user-edit]'); if (edit) userForm(rows('users').find(u => +u.id === +edit.dataset.userEdit), ctx.rerender);
        const toggle = e.target.closest('[data-user-toggle]');
        if (toggle) {
          const u = rows('users').find(user => +user.id === +toggle.dataset.userToggle), status = u.status === 'Active' ? 'Inactive' : 'Active';
          if (u.role === 'owner' && u.verification !== 'Verified' && status === 'Active') { EH.toast('Verify the owner identity in Owners & Vehicles before activation.', 'warn'); return; }
          confirmChange({
            title: status === 'Active' ? 'Activate account?' : 'Deactivate account?',
            html: `<p>${status === 'Active' ? `Allow <b>${esc(u.name)}</b> to sign in and access their eHuli workspace?${u.role === 'personnel' ? ' Confirm their agency identity and LTO deputation (if any) before approving access.' : ''}` : `Sign out <b>${esc(u.name)}</b> and prevent them from signing in until reactivated?`}</p>${status === 'Active' ? idCheckDetails(u) : ''}`,
            action: 'user_save',
            payload: { id: u.id, name: u.name, username: u.username, email: u.email, phone: u.phone, role: u.role, group: u.group, status },
            done: ctx.rerender,
            label: status === 'Active' ? 'Activate account' : 'Deactivate account',
            cls: status === 'Active' ? 'btn-ok' : 'btn-d',
            toast: status === 'Active' ? 'Account activated' : 'Account deactivated'
          });
        }
      };
    }
  };
  let rolesFeedback = '';
  const roles = {
    title: 'Roles & Permissions',
    render(root, ctx) {
      const groups = Object.keys(groupLabels), original = rows('permissions'), draft = original.map(p => ({ ...p }));
      const savedNotice = rolesFeedback; rolesFeedback = '';
      root.innerHTML = pageHead('Roles & Permissions', 'Access settings are enforced by the server for every request', '<button class="btn btn-g" id="discard-permissions">Discard changes</button><button class="btn btn-p" id="save-permissions">Save changes</button>') + '<p class="service-notice">Administrator access is fixed. Changes apply to personnel and owner permission groups.</p><div class="alert al-warn" id="perm-dirty" style="margin-bottom:16px" hidden></div><div class="action-status" id="permission-status" aria-live="polite" style="margin-bottom:16px" hidden></div><div class="field-error" id="permission-error" role="alert" style="margin-bottom:16px" hidden></div>' +
        `<div class="card"><div class="tbl-wrap permission-wrap" role="region" aria-label="Role permissions" tabindex="0"><table class="perm"><caption class="sr">Role permission settings</caption><thead><tr><th scope="col">Permission</th>${groups.map(g => `<th scope="col">${esc(groupLabels[g])}</th>`).join('')}</tr></thead><tbody>${draft.map((p, index) => `<tr><th scope="row"><b>${esc(p.label)}</b><div class="hint">${esc(p.desc)}</div></th>${groups.map(g => `<td><label class="switch"><input type="checkbox" data-permission="${index}" data-group="${g}" ${p[g] ? 'checked' : ''} ${g === 'admin' ? 'disabled' : ''} aria-label="${esc(p.label)} for ${esc(groupLabels[g])}"><span></span></label></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
      if (savedNotice) EH.setFeedback($('#permission-status', root), 'ok', savedNotice);
      const syncDirty = () => {
        let changed = 0;
        draft.forEach((p, idx) => groups.forEach(g => { if (Boolean(p[g]) !== Boolean(original[idx]?.[g])) changed++; }));
        const banner = $('#perm-dirty', root);
        if (banner) {
          banner.hidden = changed === 0;
          banner.innerHTML = changed ? `${I('info', 'sm')}<span><b>${changed} unsaved permission change${changed === 1 ? '' : 's'}.</b> Select Save changes to apply them.</span>` : '';
        }
      };
      $$('[data-permission]', root).forEach(c => {
        const permission = draft[+c.dataset.permission], group = c.dataset.group;
        const supported = group === 'owner' ? permission.key === 'view_own' : ['create_violation', 'search_vehicle', 'update_status', 'view_reports'].includes(permission.key);
        c.disabled = group === 'admin' || !supported;
        c.onchange = () => {
          permission[group] = c.checked;
          // Recording a citation requires selecting a vehicle through lookup.
          const relatedKey = permission.key === 'create_violation' && c.checked ? 'search_vehicle' : permission.key === 'search_vehicle' && !c.checked ? 'create_violation' : '';
          if (relatedKey) {
            const relatedIndex = draft.findIndex(p => p.key === relatedKey);
            draft[relatedIndex][group] = c.checked;
            $(`[data-permission="${relatedIndex}"][data-group="${group}"]`, root).checked = c.checked;
          }
          syncDirty();
        };
      });
      $('#discard-permissions', root).onclick = () => { EH.toast('Unsaved permission changes discarded.', 'info'); ctx.rerender(); };
      $('#save-permissions', root).onclick = async () => {
        const button = $('#save-permissions', root), error = $('#permission-error', root), statusHost = $('#permission-status', root);
        button.disabled = true; button.setAttribute('aria-busy', 'true'); EH.setFeedback(error, ''); EH.setFeedback(statusHost, '');
        try {
          await EH.api('permissions_save', { method: 'POST', body: { permissions: draft.map(({ key, admin, lto, lto_sup, pnp, owner }) => ({ key, admin, lto, lto_sup, pnp, owner })) } });
          await EH.reload();
          rolesFeedback = 'Role permissions updated and applied.';
          EH.toast('Permissions saved', 'ok');
          ctx.rerender();
        } catch (err) {
          const msg = err.message || 'Unable to save permissions.';
          EH.setFeedback(error, 'err', msg);
          EH.btnState(button, 'err');
          EH.toast(msg, 'err');
        } finally { if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); } }
      };
    }
  };
  let ownerTab = 'owners';
  const owners = {
    title: 'Owners & Vehicles',
    render(root, ctx) {
      const ownerAccounts = rows('users').filter(u => u.role === 'owner');
      const allReqs = rows('ownershipRequests');
      const initVerify = pendingOwnersFilter; pendingOwnersFilter = '';
      root.innerHTML = pageHead('Owners & Vehicles', 'Review ownership claims, RA 12209 sale and transfer reports, identity checks, and vehicle linking', `<button type="button" class="btn btn-g" id="export-vehicles">${I('download')} Export vehicles</button><button type="button" class="btn btn-p" id="add-vehicle">${I('plus')} Add vehicle</button>`) + `<div class="tabs" role="group" aria-label="Record type" style="margin-bottom:16px"><button data-list="owners">Owners (${ownerAccounts.length})</button><button data-list="vehicles">Vehicles (${rows('vehicles').length})</button><button data-list="requests">Claims &amp; Transfers (${allReqs.length})</button></div><div id="owner-table"></div>`;
      const vehicleCitations = id => rows('violations').filter(v => +v.vehicleId === +id).length;
      function draw(kind, initialFilter = '') {
        ownerTab = kind;
        $$('.tabs button', root).forEach(b => { b.classList.toggle('on', b.dataset.list === kind); b.setAttribute('aria-pressed', String(b.dataset.list === kind)); });
        if (kind === 'owners') EH.table($('#owner-table', root), { rows: () => rows('users').filter(u => u.role === 'owner'), text: u => `${u.name} ${u.license} ${u.email} ${ownerRequests(u.id).map(r => `${r.plate} ${r.mv}`).join(' ')}`, placeholder: 'Search owner, license or claimed plate', empty: 'No owner accounts found',
          initialFilters: initialFilter ? { 0: initialFilter } : {},
          filters: [{ label: 'Verification', options: ['Pending', 'Verified'], match: (u, value) => (u.verification || 'Pending') === value }],
          columns: [
            { label: 'Owner', sort: u => u.name, render: u => `<b>${esc(u.name)}</b><br><small class="muted">${esc(u.email)}</small>` },
            { label: 'License number', render: u => `<span class="mono">${esc(u.license || 'Not supplied')}</span>` },
            { label: 'Submitted claim', render: u => ownerRequests(u.id).map(r => `<span class="mono">${esc(r.plate || r.mv)}</span><br><small class="muted">${esc(r.vehicleType)} ${esc(r.makeModel)}</small>`).join('<br>') || '<span class="muted">No claim submitted</span>' },
            { label: 'Linked vehicles', render: u => rows('vehicles').filter(v => +v.ownerId === +u.id).map(v => EH.plate(v, true)).join(' ') || '<span class="muted">None linked</span>' },
            { label: 'Verification', sort: u => u.verification, render: u => badge(u.verification || 'Pending') },
            { label: 'ID check', render: idCheckCell },
            { label: 'Status', sort: u => u.status, render: u => badge(u.status) },
            { label: 'Actions', render: u => {
              const claims = ownerRequests(u.id), hasLinked = rows('vehicles').some(v => +v.ownerId === +u.id);
              return `<div class="act">${u.verification !== 'Verified' ? `<button class="btn btn-ok sm" data-owner-verify="${u.id}">${I('check', 'sm')} Review & verify</button>` : `<button class="btn btn-g sm" data-owner-review="${u.id}">${I('eye', 'sm')} View claim</button>${claims.length && !hasLinked && u.status === 'Active' ? `<button class="btn btn-s sm" data-claim-create="${u.id}">${I('plus', 'sm')} Create vehicle</button>` : ''}`}</div>`;
            } }
          ] });
        else if (kind === 'vehicles') EH.table($('#owner-table', root), { rows: () => rows('vehicles'), text: v => `${v.plate} ${v.conduction} ${v.mv} ${v.make} ${v.model} ${v.ownerName || userName(v.ownerId)}`, placeholder: 'Search plate, MV file or owner', empty: 'No vehicles found',
          initialFilters: initialFilter ? { 0: initialFilter } : {},
          filters: [{ label: 'Owner account', options: ['Linked', 'Unlinked'], match: (v, value) => !!v.ownerId === (value === 'Linked') }],
          columns: [
            { label: 'Vehicle identifier', sort: vehicleLabel, render: v => EH.plate(v, true) },
            { label: 'MV file number', render: v => `<span class="mono">${esc(v.mv || 'Not supplied')}</span>` },
            { label: 'Vehicle', sort: v => v.make, render: v => `<b>${esc(v.make)} ${esc(v.model)}</b><br><small class="muted">${esc(v.type)} &middot; ${esc(v.color)}</small>` },
            { label: 'Owner', sort: v => v.ownerName || v.regOwner || '', render: v => `${esc(v.ownerId ? userName(v.ownerId) : v.regOwner || 'Not supplied')}<br><small class="muted">${v.ownerId ? 'Account linked' : 'No linked account'}</small>` },
            { label: 'Registration', render: v => `${badge(v.reg)}<br><small class="muted">${esc(EH.fmtDate(v.regExpiry))}</small>` },
            { label: 'Citations / Alarms', sort: v => vehicleCitations(v.id), render: v => { const n = vehicleCitations(v.id); return `<button type="button" class="btn btn-g sm" data-vehicle-history="${v.id}"><span class="mono">${n}</span> record${n === 1 ? '' : 's'}</button>${v.openAlarms ? '<br>' + badge(v.openAlarms + ' Open', 'warn') : ''}`; } },
            { label: 'Actions', render: v => `<div class="act"><button class="btn btn-g sm" data-vehicle-edit="${v.id}">${I('edit', 'sm')} Edit</button><button class="btn btn-s sm" data-vehicle-link="${v.id}">${I('link', 'sm')} ${v.ownerId ? 'Change owner' : 'Link owner'}</button>${v.ownerId ? `<button class="btn btn-d sm" data-vehicle-unlink="${v.id}">Unlink</button>` : ''}</div>` }
          ] });
        else EH.table($('#owner-table', root), { rows: () => rows('ownershipRequests'), text: r => `${r.ownerName || ''} ${r.plate} ${r.mv} ${r.makeModel} ${r.requestType} ${r.buyerName || ''} ${r.deedOfSaleRef || ''} ${r.hpgMvccNo || ''}`, placeholder: 'Search owner, plate, buyer, Deed or MVCC #', empty: 'No claims or transfer reports found',
          initialFilters: initialFilter ? { 0: initialFilter } : {},
          filters: [{ label: 'Status', options: ['Pending', 'Reviewed', 'Approved', 'Rejected'], match: (r, value) => r.status === value }, { label: 'Type', options: ['Initial Claim', 'Additional Vehicle', 'Sale / Transfer Report'], match: (r, value) => r.requestType === value }],
          columns: [
            { label: 'Type', sort: r => r.requestType, render: r => badge(r.requestType || 'Initial Claim', r.requestType === 'Sale / Transfer Report' ? 'warn' : 'info') },
            { label: 'Owner / Buyer', sort: r => r.ownerName || '', render: r => `<b>${esc(r.ownerName || userName(r.ownerId))}</b>${r.buyerName ? '<br><small class="muted">Buyer: ' + esc(r.buyerName) + '</small>' : ''}` },
            { label: 'Vehicle', render: r => `<b class="mono">${esc(r.plate || r.mv)}</b><br><small class="muted">${esc(r.vehicleType)} ${esc(r.makeModel)}</small>` },
            { label: 'Deed / HPG MVCC', render: r => `${r.deedOfSaleRef ? '<span class="mono">' + esc(r.deedOfSaleRef) + '</span>' : '<span class="muted">—</span>'}${r.hpgMvccNo ? '<br><small class="muted mono">MVCC: ' + esc(r.hpgMvccNo) + '</small>' : ''}` },
            { label: 'Status', sort: r => r.status, render: r => badge(r.status) },
            { label: 'Actions', render: r => r.status === 'Pending' ? `<button type="button" class="btn btn-s sm" data-req-review="${r.id}">${I('check', 'sm')} Review</button>` : `<span class="muted">${esc(r.reviewNote || r.status)}</span>` }
          ] });
      }
      $$('.tabs button', root).forEach(b => b.onclick = () => draw(b.dataset.list));
      $('#add-vehicle', root).onclick = () => vehicleForm(null, ctx.rerender);
      $('#export-vehicles', root).onclick = () => downloadCSV('ehuli-vehicles.csv', ['Plate', 'Conduction', 'MV File', 'Type', 'Make', 'Model', 'Color', 'Registration', 'Expiry', 'Owner', 'Open Alarms', 'Citations'], rows('vehicles').map(v => [v.plate || '', v.conduction || '', v.mv || '', v.type || '', v.make || '', v.model || '', v.color || '', v.reg || '', v.regExpiry || '', v.ownerId ? userName(v.ownerId) : (v.regOwner || ''), v.openAlarms || 0, vehicleCitations(v.id)]));
      root.onclick = e => {
        if (reviewIdCheck(e.target)) return;
        const verify = e.target.closest('[data-owner-verify]');
        if (verify) { const u = ownerAccounts.find(user => +user.id === +verify.dataset.ownerVerify); confirmChange({ title: 'Verify & activate owner?', html: `<p>Confirm that you have checked the identity and ownership documents for <b>${esc(u.name)}</b>. This activates their owner account; vehicle linking is done separately.</p><dl class="kv" style="margin-top:16px"><dt>License number</dt><dd class="mono">${esc(u.license || 'Not supplied')}</dd><dt>Contact</dt><dd>${esc(u.email)}<br>${esc(u.phone || '')}</dd></dl>${idCheckDetails(u)}${ownerClaims(u.id)}`, action: 'owner_verify', payload: { id: u.id }, done: ctx.rerender, label: 'Verify and activate', cls: 'btn-ok', toast: 'Owner verified and activated' }); }
        const review = e.target.closest('[data-owner-review]'); if (review) { const u = ownerAccounts.find(user => +user.id === +review.dataset.ownerReview); EH.modal({ title: 'Submitted ownership claim', html: `<h3>${esc(u.name)}</h3>${idCheckDetails(u)}${ownerClaims(u.id)}`, buttons: [{ label: 'Close', cls: 'btn-p' }] }); }
        const reqRev = e.target.closest('[data-req-review]');
        if (reqRev) { const r = rows('ownershipRequests').find(item => +item.id === +reqRev.dataset.reqReview); if (r) reviewRequestModal(r, ctx.rerender); }
        const claimCreate = e.target.closest('[data-claim-create]');
        if (claimCreate) {
          const u = ownerAccounts.find(user => +user.id === +claimCreate.dataset.claimCreate);
          const claim = u && ownerRequests(u.id)[0];
          if (u && claim) {
            const { make, model } = parseMakeModel(claim.makeModel);
            vehicleForm(null, ctx.rerender, { plate: claim.plate || '', mv: claim.mv || '', type: claim.vehicleType || '', make, model, reg: 'Active', regOwner: u.name, ownerId: u.id });
          }
        }
        const history = e.target.closest('[data-vehicle-history]'); if (history) { const v = rows('vehicles').find(car => +car.id === +history.dataset.vehicleHistory); if (v) vehicleHistoryModal(v); }
        const edit = e.target.closest('[data-vehicle-edit]'); if (edit) vehicleForm(rows('vehicles').find(v => +v.id === +edit.dataset.vehicleEdit), ctx.rerender);
        const link = e.target.closest('[data-vehicle-link]'); if (link) linkForm(rows('vehicles').find(v => +v.id === +link.dataset.vehicleLink), ctx.rerender);
        const unlink = e.target.closest('[data-vehicle-unlink]'); if (unlink) { const v = rows('vehicles').find(vehicle => +vehicle.id === +unlink.dataset.vehicleUnlink); confirmChange({ title: 'Unlink vehicle from owner?', html: `<p>Remove <b>${esc(vehicleLabel(v))}</b> from <b>${esc(userName(v.ownerId))}</b>'s linked vehicles? The vehicle record and its enforcement history will be kept.</p>`, action: 'vehicle_link', payload: { vehicleId: v.id, ownerId: null }, done: ctx.rerender, label: 'Unlink vehicle', cls: 'btn-d', toast: 'Vehicle unlinked from owner' }); }
      };
      draw(ownerTab, initVerify);
    }
  };
  const audit = {
    title: 'Audit Logs',
    render(root) {
      let groupFilter = 'all';
      const matchesGroup = (a, g) => {
        if (g === 'all') return true;
        const act = String(a.action || '');
        if (g === 'auth') return /LOGIN|LOGOUT|PASSWORD|REGISTER|ID_CHECK/.test(act);
        if (g === 'citations') return /VIOLATION|SEARCH|REPORT|EMAIL|CONTEST|HPG/.test(act);
        return /USER|OWNER|VEHICLE|TYPE|PERMISSION|SETTING|HOLIDAY|CATEGORY/.test(act);
      };
      root.innerHTML = pageHead('Audit Logs', 'Account and record activity in chronological order', `<button class="btn btn-g" id="export-audit">${I('download')} Export CSV</button>`) +
        `<div class="chips" role="group" aria-label="Filter audit category" style="margin-bottom:16px">${[['all', 'All activity'], ['auth', 'Auth & Security'], ['citations', 'Enforcement & Mail'], ['admin', 'Administration']].map(([k, l], idx) => `<button type="button" class="chip ${idx === 0 ? 'on' : ''}" data-audit-cat="${k}" aria-pressed="${idx === 0}">${l}</button>`).join('')}</div><div id="audit-table"></div>`;
      const table = EH.table($('#audit-table', root), { rows: () => rows('audit').filter(a => matchesGroup(a, groupFilter)), text: a => `${a.userName} ${a.action} ${a.desc} ${a.table} ${a.ip}`, placeholder: 'Search events, users or IP addresses', empty: 'No audit entries found', filters: [{ label: 'Action', options: [...new Set(rows('audit').map(a => a.action))], match: (a, value) => a.action === value }],
        columns: [
          { label: 'Timestamp', sort: a => a.at, render: a => `<span class="mono" title="${esc(EH.fmtDT(a.at))}">${esc(EH.fmtDT(a.at))}</span>` }, { label: 'User', sort: a => a.userName || '', render: a => esc(a.userName || 'System') },
          { label: 'Action', sort: a => a.action, render: a => badge(a.action.replace(/_/g, ' '), a.action.includes('FAILED') ? 'bad' : 'info') },
          { label: 'Details', render: a => esc(a.desc) }, { label: 'Target', render: a => `<span class="mono">${esc(a.table)}</span>` }, { label: 'IP address', render: a => `<span class="mono">${esc(a.ip)}</span>` }
        ] });
      $$('[data-audit-cat]', root).forEach(btn => btn.onclick = () => {
        groupFilter = btn.dataset.auditCat;
        $$('[data-audit-cat]', root).forEach(b => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
        table.refresh();
      });
      $('#export-audit', root).onclick = () => downloadCSV('ehuli-audit.csv', ['Timestamp', 'User', 'Action', 'Details', 'Target', 'IP address'], table.rows().map(a => [a.at, a.userName || 'System', a.action, a.desc, a.table, a.ip]));
    }
  };
  let settingsFeedback = '';
  const settings = {
    title: 'System Settings',
    render(root, ctx) {
      const s = D().settings || {};
      const savedNotice = settingsFeedback; settingsFeedback = '';
      root.innerHTML = pageHead('System Settings', 'Manage violation schedules, RA 10930 demerits, Philippine and Antique holidays, and account security') +
        `<div class="card"><div class="card-h"><h3>Violation categories &amp; JAO 2014-01 / RA 10930 schedules</h3><button class="btn btn-p sm" id="add-category">${I('plus')} Add category</button></div><div id="category-table"></div></div>
        <div class="grid g2 sect"><div class="card"><div class="card-h"><h3>Philippine &amp; Antique Holidays (${rows('holidays').length})</h3><button type="button" class="btn btn-s sm" id="add-holiday">${I('plus', 'sm')} Add holiday</button></div><div id="holiday-table"></div></div>
        <div class="card"><div class="card-h"><h3>Account &amp; Regulatory Settings</h3></div><form class="card-b form-grid" id="account-settings">
          ${[
            ['sessionTimeout', 'Session timeout (minutes)', 5, 120],
            ['maxAttempts', 'Login attempt limit', 3, 10],
            ['minPassword', 'Minimum password length', 10, 72],
            ['retention', 'Audit retention (days)', 30, 3650],
            ['ltoSettlementDays', 'LTO settlement (working days)', 5, 60],
            ['ltoContestDays', 'Contest window (working days)', 3, 30],
            ['municipalSettlementDays', 'Municipal TCT (working days)', 3, 30],
            ['demeritSuspensionThreshold', 'RA 10930 suspension pts', 5, 40],
            ['demeritRevocationThreshold', 'RA 10930 revocation pts', 10, 100]
          ].map(([key, label, min, max]) => `<div class="field"><label for="setting-${key}">${label}</label><input class="input mono" type="number" id="setting-${key}" name="${key}" min="${min}" max="${max}" step="1" value="${esc(s[key])}" required></div>`).join('')}
          <p class="hint full">Working-day settlement deadlines automatically exclude weekends and configured holidays (DOTr MC 2026-001). Retention cleanup is applied via the maintenance CLI command.</p><div class="action-status full" id="settings-status" aria-live="polite" hidden></div><div class="field-error full" id="settings-error" role="alert" hidden></div><div class="full"><button type="submit" class="btn btn-p">Save settings</button></div>
        </form></div></div>
        <div class="card sect"><div class="card-h"><h3>Municipalities in Antique</h3></div><div class="card-b"><div class="chips">${(D().municipalities || EH.MUNICIPALITIES).map(m => `<span class="chip">${esc(m)}</span>`).join('')}</div></div></div>`;
      if (savedNotice) EH.setFeedback($('#settings-status', root), 'ok', savedNotice);
      EH.table($('#category-table', root), { rows: () => rows('types'), text: t => `${t.code} ${t.name} ${t.penalty} ${t.severity || ''} ${t.legalBasis || ''}`, placeholder: 'Search category code, statute or name', empty: 'No categories configured', emptyHint: 'Add approved agency categories before recording violations.', filters: [{ label: 'Status', options: ['Active', 'Inactive'], match: (t, value) => t.status === value }, { label: 'Severity', options: ['Light', 'Less Grave', 'Grave'], match: (t, value) => (t.severity || 'Light') === value }],
        columns: [
          { label: 'Code', sort: t => t.code, render: t => `<span class="mono">${esc(t.code)}</span>${t.legalBasis ? '<br><small class="muted">' + esc(t.legalBasis) + '</small>' : ''}` },
          { label: 'Violation', sort: t => t.name, render: t => `<b>${esc(t.name)}</b>` },
          { label: 'Severity / Demerits', sort: t => t.demeritPoints ?? 1, render: t => `${badge(t.severity || 'Light')} <span class="mono">${esc(t.demeritPoints ?? 1)} pt${Number(t.demeritPoints) === 1 ? '' : 's'}</span>` },
          { label: 'Assessment schedule', render: t => `<span class="mono">${esc(t.penalty || (t.fineFirst != null ? fmtPHP(t.fineFirst) : 'Not configured'))}</span>` },
          { label: 'Status', sort: t => t.status, render: t => badge(t.status) },
          { label: 'Actions', render: t => `<button class="btn btn-g sm" data-category-edit="${t.id}">${I('edit', 'sm')} Edit</button>` }
        ] });
      EH.table($('#holiday-table', root), { rows: () => rows('holidays'), pageSize: 6, text: h => `${h.date} ${h.name} ${h.scope}`, placeholder: 'Search holiday or year', empty: 'No holidays configured',
        filters: [{ label: 'Scope', options: ['National', 'Provincial'], match: (h, v) => h.scope === v }],
        columns: [
          { label: 'Date', sort: h => h.date, render: h => `<span class="mono">${esc(EH.fmtDate(h.date))}</span>` },
          { label: 'Holiday', sort: h => h.name, render: h => `<b>${esc(h.name)}</b>` },
          { label: 'Scope', sort: h => h.scope, render: h => badge(h.scope) },
          { label: 'Action', render: h => `<button type="button" class="btn btn-d sm" data-holiday-del="${esc(h.date)}">Remove</button>` }
        ] });
      $('#add-category', root).onclick = () => categoryForm(null, ctx.rerender);
      $('#add-holiday', root).onclick = () => holidayForm(ctx.rerender);
      root.onclick = e => {
        const edit = e.target.closest('[data-category-edit]');
        if (edit) { categoryForm(rows('types').find(t => +t.id === +edit.dataset.categoryEdit), ctx.rerender); return; }
        const delH = e.target.closest('[data-holiday-del]');
        if (delH) {
          const dt = delH.dataset.holidayDel;
          confirmChange({ title: 'Remove holiday?', html: `<p>Remove <b>${esc(EH.fmtDate(dt))}</b> from the working-day exclusion calendar?</p>`, action: 'holiday_delete', payload: { date: dt }, done: ctx.rerender, label: 'Remove holiday', cls: 'btn-d', toast: 'Holiday removed' });
        }
      };
      $('#account-settings', root).onsubmit = async e => {
        e.preventDefault(); const form = e.currentTarget, button = $('button[type="submit"]', form), error = $('#settings-error', root), statusHost = $('#settings-status', root); if (!EH.checkForm(form)) return;
        const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, Number(value)])); button.disabled = true; button.setAttribute('aria-busy', 'true'); EH.setFeedback(error, ''); EH.setFeedback(statusHost, '');
        try {
          await EH.api('settings_save', { method: 'POST', body: values });
          await EH.reload();
          settingsFeedback = 'Account and regulatory settings saved successfully.';
          EH.toast('Settings saved', 'ok');
          ctx.rerender();
        } catch (err) {
          const msg = err.message || 'Unable to save settings.';
          EH.setFeedback(error, 'err', msg);
          EH.btnState(button, 'err');
          EH.toast(msg, 'err');
        } finally { if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); } }
      };
    }
  };
  let emailFeedback = null;
  const emails = {
    title: 'Email confirmations',
    async render(root, ctx) {
      const savedFeedback = emailFeedback; emailFeedback = null;
      root.innerHTML = pageHead('Email confirmations', 'Resolution confirmations for verified linked vehicle owners', '<button class="btn btn-g" id="refresh-emails">Refresh</button><button class="btn btn-p" id="process-email">Send next queued email</button>') + '<p role="status">Loading email confirmations...</p>';
      const result = await EH.api('email_outbox');
      const msgs = result.messages || [];
      root.innerHTML = pageHead('Email confirmations', 'Resolution confirmations for verified linked vehicle owners', '<button class="btn btn-g" id="refresh-emails">Refresh</button><button class="btn btn-p" id="process-email">Send next queued email</button>') +
        `<div class="grid g4" style="margin-bottom:16px">${[
          { label: 'Queued / Pending', value: msgs.filter(m => m.status === 'Pending' || m.status === 'Sending').length, tone: 'warn', sub: 'Awaiting delivery' },
          { label: 'Sent', value: msgs.filter(m => m.status === 'Sent').length, tone: 'ok', sub: 'Accepted by mail server' },
          { label: 'Failed', value: msgs.filter(m => m.status === 'Failed').length, tone: 'bad', sub: 'Eligible for retry' },
          { label: 'Cancelled', value: msgs.filter(m => m.status === 'Cancelled').length, tone: 'info', sub: 'Superseded notices' }
        ].map(statCard).join('')}</div>` +
        `<p class="service-notice">${esc(result.configuration.message)}</p><p class="hint" style="margin-bottom:16px">Sent confirms acceptance by the email service. Check the recipient inbox and spam folder. Queued messages are retried by the email worker.</p><div class="action-status" id="email-status" aria-live="polite" style="margin-bottom:16px" hidden></div><div class="field-error" id="email-error" role="alert" style="margin-bottom:16px" hidden></div><div id="email-table"></div>`;
      if (savedFeedback) EH.setFeedback($('#email-status', root), savedFeedback.type, savedFeedback.text);
      EH.table($('#email-table', root), { rows: result.messages, text: e => `${e.citation} ${e.recipient} ${e.status}`, placeholder: 'Search citation or recipient', empty: 'No email confirmations yet', emptyHint: 'Mark a linked owner’s citation as Settled or Dismissed to queue a confirmation.',
        filters: [{ label: 'Status', options: ['Pending', 'Sending', 'Sent', 'Failed', 'Cancelled'], match: (e, status) => e.status === status }],
        columns: [
          { label: 'Citation', render: e => `<b class="mono">${esc(e.citation)}</b>` },
          { label: 'Recipient', render: e => esc(e.recipient) },
          { label: 'Status', render: e => badge(e.status) },
          { label: 'Attempts', render: e => `<span class="mono">${esc(e.attempts)}</span>` },
          { label: 'Created', render: e => `<span class="mono">${esc(EH.fmtDT(e.created))}</span>` },
          { label: 'Sent', render: e => `<span class="mono">${esc(e.sent ? EH.fmtDT(e.sent) : '—')}</span>` },
          { label: 'Details', render: e => esc(e.lastError || '—') },
          { label: 'Actions', render: e => ['Pending', 'Failed'].includes(e.status) ? `<button type="button" class="btn btn-g sm" data-email-retry="${Number(e.id)}">Retry</button>` : '' }
        ] });
      $('#refresh-emails', root).onclick = async event => {
        const btn = event.currentTarget; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
        try { await ctx.rerender(); EH.toast('Email queue refreshed', 'ok'); }
        catch (err) { EH.toast(err.message || 'Unable to refresh email queue.', 'err'); }
        finally { if (btn.isConnected) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
      };
      $('#process-email', root).disabled = !result.configuration.ready;
      const process = async (button, action, body = {}) => {
        const error = $('#email-error', root), statusHost = $('#email-status', root);
        EH.setFeedback(error, ''); EH.setFeedback(statusHost, '');
        button.disabled = true; button.setAttribute('aria-busy', 'true');
        try {
          const outcome = await EH.api(action, { method: 'POST', body });
          const type = outcome.sent ? 'ok' : outcome.failed ? 'err' : 'warn';
          const text = outcome.sent
            ? 'Confirmation email sent.'
            : outcome.message || (outcome.failed ? 'Email delivery failed. Check the delivery details.' : 'No queued emails are ready to send.');
          emailFeedback = { type, text };
          await ctx.rerender();
          EH.toast(text, type);
        } catch (err) {
          const msg = err.message || 'Unable to process email confirmation.';
          EH.setFeedback(error, 'err', msg);
          EH.btnState(button, 'err');
          EH.toast(msg, 'err');
        } finally { if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); } }
      };
      $('#process-email', root).onclick = event => process(event.currentTarget, 'email_process');
      root.onclick = event => { const button = event.target.closest('[data-email-retry]'); if (button) process(button, 'email_retry', { id: Number(button.dataset.emailRetry) }); };
    }
  };
  const adminNotifications = () => {
    const items = [];
    const pendingOwners = rows('users').filter(u => u.role === 'owner' && u.verification !== 'Verified');
    const pendingPersonnel = rows('users').filter(u => u.role === 'personnel' && u.status === 'Pending');
    const pendingTransfers = rows('ownershipRequests').filter(r => r.status === 'Pending' && r.requestType !== 'Initial Claim');
    const unlinked = rows('vehicles').filter(v => !v.ownerId);
    const failedLogins = rows('audit').filter(a => a.action === 'LOGIN_FAILED');
    if (pendingOwners.length) {
      items.push({
        id: `admin-pending-owners-${pendingOwners.length}`,
        title: `${pendingOwners.length} pending owner verification${pendingOwners.length === 1 ? '' : 's'}`,
        desc: `Review submitted identity documents and vehicle ownership claims${pendingOwners[0]?.name ? ` (including ${pendingOwners[0].name})` : ''}.`,
        time: pendingOwners[0]?.created ? EH.relTime(pendingOwners[0].created) : '',
        icon: 'user-check',
        tone: 'warn',
        category: 'Action needed',
        cta: 'Review owners',
        onClick(ctx) { ownerTab = 'owners'; pendingOwnersFilter = 'Pending'; ctx.go('owners'); }
      });
    }
    if (pendingTransfers.length) {
      items.push({
        id: `admin-pending-transfers-${pendingTransfers.length}-${pendingTransfers[0].id}`,
        title: `${pendingTransfers.length} pending vehicle claim / transfer report${pendingTransfers.length === 1 ? '' : 's'}`,
        desc: `Latest: ${pendingTransfers[0].requestType} for ${pendingTransfers[0].plate || pendingTransfers[0].mv} by ${pendingTransfers[0].ownerName}.`,
        time: EH.relTime(pendingTransfers[0].created),
        icon: 'repeat',
        tone: 'warn',
        category: 'Action needed',
        cta: 'Review requests',
        onClick(ctx) { ownerTab = 'requests'; pendingOwnersFilter = 'Pending'; ctx.go('owners'); }
      });
    }
    if (pendingPersonnel.length) {
      items.push({
        id: `admin-pending-personnel-${pendingPersonnel.length}`,
        title: `${pendingPersonnel.length} pending personnel request${pendingPersonnel.length === 1 ? '' : 's'}`,
        desc: `Confirm LTO/PNP agency credentials before activating access${pendingPersonnel[0]?.name ? ` (including ${pendingPersonnel[0].name})` : ''}.`,
        time: pendingPersonnel[0]?.created ? EH.relTime(pendingPersonnel[0].created) : '',
        icon: 'users',
        tone: 'warn',
        category: 'Action needed',
        cta: 'Review accounts',
        onClick(ctx) { pendingUsersFilter = 'Pending'; ctx.go('users'); }
      });
    }
    if (failedLogins.length) {
      items.push({
        id: `admin-failed-logins-${failedLogins[0].id || failedLogins.length}`,
        title: `${failedLogins.length} failed sign-in attempt${failedLogins.length === 1 ? '' : 's'} logged`,
        desc: failedLogins[0]?.desc || 'Inspect security audit entries for unauthorized login attempts.',
        time: EH.relTime(failedLogins[0].at),
        icon: 'shield',
        tone: 'bad',
        category: 'Action needed',
        cta: 'View audit logs',
        href: '#/audit'
      });
    }
    if (unlinked.length) {
      items.push({
        id: `admin-unlinked-vehicles-${unlinked.length}`,
        title: `${unlinked.length} unlinked vehicle${unlinked.length === 1 ? '' : 's'}`,
        desc: 'Vehicles registered in eHuli without a linked owner portal account.',
        icon: 'car',
        tone: 'info',
        category: 'Updates',
        cta: 'Manage vehicles',
        onClick(ctx) { ownerTab = 'vehicles'; ctx.go('owners'); }
      });
    }
    return items;
  };
  EH.ready('admin', () => EH.mount({ role: 'admin', default: 'dashboard',
    notifications: adminNotifications,
    nav: [
      { section: 'Overview', items: [{ key: 'dashboard', label: 'Dashboard', icon: 'home' }] },
      { section: 'Management', items: [
        { key: 'users', label: 'User Accounts', icon: 'users', hot: true, pill: () => rows('users').filter(u => u.role === 'personnel' && u.status === 'Pending').length },
        { key: 'roles', label: 'Roles & Permissions', icon: 'key' },
        { key: 'owners', label: 'Owners & Vehicles', icon: 'user-check', hot: true, pill: () => rows('users').filter(u => u.role === 'owner' && u.verification !== 'Verified').length + rows('ownershipRequests').filter(r => r.status === 'Pending' && r.requestType !== 'Initial Claim').length }
      ] },
      { section: 'System', items: [{ key: 'audit', label: 'Audit Logs', icon: 'activity' }, { key: 'emails', label: 'Email confirmations', icon: 'mail' }, { key: 'settings', label: 'System Settings', icon: 'settings' }] }
    ],
    views: { dashboard, users, roles, owners, audit, emails, settings }
  }));
})();
