/* eHuli - authenticated LTO / PNP workflows backed by the PHP API. */
(function () {
  const { icon: I, esc, $, $$, pageHead, statCard, empty, badge, fmtDate, fmtDT } = EH;
  const D = () => EH.data;
  const me = () => EH.user;
  const can = key => EH.can(key);
  const records = () => (D().violations || []).filter(v => v.agency === me().agency);
  const municipalities = () => D().municipalities || EH.MUNICIPALITIES || [];
  const vehicle = (id, list = D().vehicles) => (list || []).find(v => Number(v.id) === Number(id)) || { id, plate: '', conduction: '', mv: '', make: '', model: '', regOwner: '' };
  const category = (id, list = D().types) => (list || []).find(t => Number(t.id) === Number(id)) || { name: 'Unavailable category', code: '', penalty: '', docs: [], note: '' };
  const label = v => v.plate || v.conduction || v.mv || 'Vehicle';
  const newest = list => [...list].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const allowed = (title, permission) => can(permission) ? '' : pageHead(title, '') + `<div class="card card-b">${empty('Access restricted', 'Your account does not have permission for this action.')}</div>`;
  const errorText = (host, error, button) => {
    const msg = error && error.message ? error.message : 'The request could not be completed. Please try again.';
    EH.setFeedback(host, 'err', msg);
    if (button) EH.btnState(button, 'err');
    EH.toast(msg, 'err');
  };
  let pendingVehicle = null, pendingSearchQuery = '', pendingCaseStatus = '';

  function details(v, refresh, vehicles = D().vehicles, types = D().types) {
    if (!v) return;
    const car = vehicle(v.vehicleId, vehicles), type = category(v.typeId, types);
    const editable = can('update_status') && v.agency === me().agency;
    const transitions = { Pending: ['Under Review', 'Settled', 'Forwarded'], 'Under Review': ['Pending', 'Settled', 'Forwarded'], Forwarded: ['Under Review', 'Settled'], Settled: ['Under Review'] };
    const statusOptions = transitions[v.status] || [], actionLabel = v.status === 'Settled' ? 'Reopen case' : 'Update status';
    let saving = false;
    const setEditing = (ov, editing) => {
      const form = $('#status-form', ov), button = $('[data-status-action]', ov);
      form.hidden = !editing;
      button.innerHTML = I(editing ? 'check' : 'edit', 'sm') + (editing ? ' Save status' : ' ' + actionLabel);
      button.disabled = editing && (!$('#case-status', form).value || !$('#case-note', form).value.trim());
      $('#status-error', form).innerHTML = '';
      if (editing) { $('#case-status', form).focus({ preventScroll: true }); form.scrollIntoView({ block: 'nearest' }); }
      else { $('.modal-b', ov).scrollTop = 0; button.focus({ preventScroll: true }); }
    };
    EH.modal({ title: 'Citation ' + v.citation, size: 'lg citation-modal',
      html: `<div class="citation-summary"><div class="citation-vehicle">${EH.plate(car)}<div class="citation-summary-copy"><strong class="citation-title">${esc(type.name)}</strong><p>${esc(car.make)} ${esc(car.model)}${car.type ? ' · ' + esc(car.type) : ''}</p></div></div><div class="citation-current"><span>Current status</span>${badge(v.status)}<div class="row wrap no-print" style="margin-top:4px"><button type="button" class="btn btn-g sm" id="copy-citation-btn">${I('copy', 'sm')} Copy #</button><button type="button" class="btn btn-g sm" id="print-citation-btn">${I('printer', 'sm')} Print</button></div></div></div>
        ${EH.caseStepper(v.status)}
        ${editable ? `<form id="status-form" class="citation-editor" hidden><div class="citation-section-head"><h4>Update case status</h4><button class="btn btn-g sm" type="button" id="cancel-status-edit">Cancel editing</button></div><p class="hint" id="status-guidance">${v.status === 'Settled' ? 'A settled case can be reopened as Under Review.' : 'Choose a new status and enter the reason for this change.'}</p><div class="citation-editor-fields"><div class="field"><label for="case-status">New status *</label><select class="select" id="case-status" required aria-describedby="status-guidance"><option value="" selected disabled>Choose a new status</option>${statusOptions.map(status => `<option>${esc(status)}</option>`).join('')}</select></div><div class="field"><label for="case-note">Reason / reference *</label><textarea class="textarea" id="case-note" maxlength="2000" required placeholder="Enter the reason or supporting reference"></textarea></div></div><div class="field-error" id="status-error" role="alert"></div></form>` : ''}
        <div class="citation-layout"><section class="citation-information" aria-label="Citation information"><h4>Citation information</h4><dl class="kv citation-facts"><dt>Date &amp; time</dt><dd class="mono">${esc(fmtDT(v.at))}</dd><dt>Location</dt><dd>${esc(v.location)}<span class="citation-municipality">${esc(v.municipality)}</span></dd><dt>Issuing agency</dt><dd>${EH.agencyTag(v.agency)}</dd><dt>Recorded by</dt><dd>${esc(v.officerName || 'Officer record unavailable')}</dd><dt>Assessment</dt><dd class="mono">${esc(type.penalty || 'Refer to the issuing agency')}</dd></dl><div class="citation-notes"><h4>Remarks</h4><p>${esc(v.remarks || 'No additional remarks.')}</p></div></section>
        <section class="citation-history" aria-label="Status history"><h4>Status history</h4><div class="tl">${[...(v.history || [])].reverse().map(h => `<div class="tl-i ${h.status === 'Settled' ? 'ok' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}${h.by ? '<br>By ' + esc(h.by) : ''}</small><p>${esc(h.note || '')}</p></div>`).join('') || '<p class="muted">No status history is available.</p>'}</div>${!editable ? '<p class="hint citation-readonly">Your account has read-only access to this citation.</p>' : ''}</section></div>`,
      buttons: [{ label: 'Close' }, ...(editable ? [{ label: actionLabel, cls: 'btn-p', icon: 'edit', onClick(close, ov) { const form = $('#status-form', ov); if (form.hidden) setEditing(ov, true); else form.requestSubmit(); return false; } }] : [])],
      onMount(ov, close) {
        const copyBtn = $('#copy-citation-btn', ov);
        if (copyBtn) copyBtn.onclick = () => EH.copy(v.citation, 'Citation number');
        const printBtn = $('#print-citation-btn', ov);
        if (printBtn) printBtn.onclick = () => window.print();
        const form = $('#status-form', ov);
        if (!form) return;
        const button = $('.modal-f button:last-child', ov);
        button.dataset.statusAction = '';
        const sync = () => { button.disabled = saving || (!form.hidden && (!$('#case-status', form).value || !$('#case-note', form).value.trim())); };
        form.oninput = sync; form.onchange = sync;
        $('#cancel-status-edit', form).onclick = () => { if (!saving) { form.reset(); setEditing(ov, false); } };
        form.onsubmit = async event => {
          event.preventDefault();
          if (saving || !form.reportValidity()) return;
          const error = $('#status-error', form);
          error.innerHTML = '';
          if (!$('#case-note', form).value.trim()) {
            const msg = 'Enter the reason or reference for this change.';
            EH.setFeedback(error, 'err', msg); EH.btnState(button, 'err'); EH.toast(msg, 'err'); return;
          }
          saving = true; button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'Saving…';
          try {
            const result = await EH.api('violation_status', { method: 'POST', body: { id: v.id, status: $('#case-status', form).value, note: $('#case-note', form).value.trim() } });
            await EH.reload(); close();
            EH.toast(result.notification === 'Sent' ? 'Case updated. Resolution confirmation email sent.' : result.notification === 'Pending' || result.notification === 'Failed' ? 'Case updated. Resolution confirmation email queued.' : 'Case status updated.', result.notification === 'Failed' ? 'warn' : 'ok');
            if (refresh) await refresh();
          } catch (requestError) { errorText(error, requestError, button); }
          finally { saving = false; button.removeAttribute('aria-busy'); button.innerHTML = I('check', 'sm') + ' Save status'; sync(); }
        };
      }
    });
  }

  function caseTable(host, rows = records, extra = {}) {
    const cars = extra.vehicles || D().vehicles, types = extra.types || D().types;
    const table = EH.table(host, {
      rows, pageSize: 8,
      initialFilters: extra.initialStatus ? { 0: extra.initialStatus } : {},
      text: v => `${v.citation} ${label(vehicle(v.vehicleId, cars))} ${category(v.typeId, types).name} ${v.location} ${v.municipality}`,
      placeholder: 'Search citation, vehicle, violation or location', empty: 'No violations found', emptyHint: 'Recorded violations in your agency scope will appear here.',
      filters: [{ label: 'Status', options: EH.STATUSES, match: (v, status) => v.status === status }, { label: 'Municipality', options: municipalities(), match: (v, name) => v.municipality === name }],
      columns: [
        { label: 'Citation', sort: v => v.citation, render: v => `<b class="mono">${esc(v.citation)}</b>` },
        { label: 'Vehicle', sort: v => label(vehicle(v.vehicleId, cars)), render: v => EH.plate(vehicle(v.vehicleId, cars), true) },
        { label: 'Violation', sort: v => category(v.typeId, types).name, render: v => esc(category(v.typeId, types).name) },
        { label: 'Location', sort: v => v.municipality, render: v => `${esc(v.municipality)}<br><small class="muted">${esc(v.location)}</small>` },
        { label: 'Date', sort: v => v.at, render: v => `<span class="mono">${esc(fmtDT(v.at))}</span>` },
        { label: 'Status', sort: v => v.status, render: v => badge(v.status) },
        { label: 'Details', render: v => `<button type="button" class="btn btn-g sm" data-case="${Number(v.id)}">${I('eye', 'sm')} Open</button>` }
      ]
    });
    host.onclick = event => {
      const button = event.target.closest('[data-case]');
      if (button) {
        const list = typeof rows === 'function' ? rows() : rows;
        details(list.find(v => Number(v.id) === Number(button.dataset.case)), extra.refresh || (() => table.refresh()), cars, types);
      }
    };
    return table;
  }

  const agencySummaryCard = (all, compact = false) => {
    const settled = all.filter(v => v.status === 'Settled').length;
    const pending = all.filter(v => v.status === 'Pending').length;
    const review = all.filter(v => v.status === 'Under Review' || v.status === 'Forwarded').length;
    const byTown = Object.entries(all.reduce((acc, v) => {
      const m = v.municipality || 'Antique';
      acc[m] = (acc[m] || 0) + 1;
      return acc;
    }, {})).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, compact ? 3 : 5);
    return `<div class="card agency-summary-card"><div class="card-h"><div><h3>Agency Case Summary</h3><p>${esc(me().agency)} records by municipality</p></div>${EH.agencyTag(me().agency)}</div><div class="card-b"><div class="agency-pills"><span class="badge b-ok"><b data-count="${settled}">${settled}</b>&nbsp;Settled</span><span class="badge b-warn"><b data-count="${pending}">${pending}</b>&nbsp;Pending</span><span class="badge b-info"><b data-count="${review}">${review}</b>&nbsp;Active</span></div>${byTown.length ? `<div class="agency-bars">${EH.hbars(byTown)}</div>` : '<p class="hint" style="margin-top:12px">Municipality totals appear once citations are recorded.</p>'}</div></div>`;
  };

  const dashboard = {
    title: 'Dashboard',
    render(root, ctx) {
      const all = records(), repeatIds = Object.entries(all.reduce((counts, v) => { counts[v.vehicleId] = (counts[v.vehicleId] || 0) + 1; return counts; }, {})).filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]);
      const statuses = EH.STATUSES.map((status, i) => ({ label: status, value: all.filter(v => v.status === status).length, color: ['#F4A261', '#67B5E0', '#52D1C2', '#C4B5FD'][i] }));
      const pendingCount = all.filter(v => v.status === 'Pending').length;
      root.innerHTML = `<div class="hero hero-split"><div class="hero-copy"><div class="hero-eyebrow">${EH.agencyTag(me().agency)}<span>Antique Enforcement Scope</span></div><h1>${esc(me().agency)} personnel workspace</h1><p>Welcome, ${esc(me().name)}. Review traffic records, inspect repeat vehicles, and record citations within your agency scope.</p></div><div class="row wrap hero-actions">${can('create_violation') ? `<a class="btn btn-p" href="#/record">${I('plus')} Record violation</a>` : ''}${can('search_vehicle') ? `<a class="btn btn-g" href="#/search">${I('search')} Search vehicle</a>` : ''}<a class="btn btn-g" href="#/cases">${I('list')} Case management</a></div></div>
        <div class="grid g4 sect">${[
          { label: esc(me().agency) + ' records', value: all.length, icon: 'file', tone: 'acc', href: '#/cases' },
          { label: 'Pending cases', value: pendingCount, icon: 'clock', tone: 'warn', href: '#/cases' },
          { label: 'Vehicles with repeat violations', value: repeatIds.length, icon: 'repeat', tone: 'bad', href: can('search_vehicle') ? '#/search' : '' },
          { label: 'My records', value: all.filter(v => Number(v.byId) === Number(me().id)).length, icon: 'user-check', tone: 'ok', href: '#/mine' }
        ].map(statCard).join('')}</div>
        <div class="grid g-main sect">${agencySummaryCard(all, false)}
        <div class="card"><div class="card-h"><div><h3>Case status</h3><p>Live status breakdown for ${esc(me().agency)}</p></div></div><div class="card-b">${EH.donut(statuses, 'Records')}</div></div></div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><h3>Recent ${esc(me().agency)} records</h3><a class="btn btn-s sm" href="#/cases">View all ${I('arrow-right', 'sm')}</a></div>${newest(all).slice(0, 5).map(v => `<div class="list-i">${EH.plate(vehicle(v.vehicleId), true)}<div class="t"><b>${esc(category(v.typeId).name)}</b><small>${esc(v.municipality)} &middot; ${esc(fmtDate(v.at))}</small></div>${badge(v.status)}<button type="button" class="btn btn-g sm" data-open="${Number(v.id)}">Open</button></div>`).join('') || empty('No records yet', 'Citations recorded by your agency will appear here.')}</div>
        <div class="card"><div class="card-h"><h3>Repeat violations</h3></div>${repeatIds.slice(0, 5).map(([id, count]) => { const car = vehicle(id); return `<div class="list-i">${EH.plate(car, true)}<div class="t"><b>${esc(car.make)} ${esc(car.model)}</b><small>${esc(car.type || '')}${car.reg === 'Expired' ? ' · Registration expired' : ''}</small></div>${badge(count + ' records', 'bad')}${can('search_vehicle') ? `<button type="button" class="btn btn-g sm" data-repeat-lookup="${esc(label(car))}">${I('search', 'sm')} Inspect</button>` : ''}</div>`; }).join('') || empty('No repeat violations found', 'This summary uses the records your agency can access.')}</div></div>`;
      root.onclick = event => {
        const button = event.target.closest('[data-open]');
        if (button) { details(all.find(v => Number(v.id) === Number(button.dataset.open)), ctx.rerender); return; }
        const lookup = event.target.closest('[data-repeat-lookup]');
        if (lookup) { pendingSearchQuery = lookup.dataset.repeatLookup; ctx.go('search'); }
      };
    }
  };

  const record = {
    title: 'Record Violation',
    render(root, ctx) {
      const restricted = allowed('Record Violation', 'create_violation');
      if (restricted) { root.innerHTML = restricted; return; }
      const activeTypes = (D().types || []).filter(t => t.status === 'Active');
      const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      const myTown = me().municipality && municipalities().includes(me().municipality) ? me().municipality : '';
      const all = records();
      root.innerHTML = pageHead('Record Violation', 'Select a vehicle, then enter the violation and location details.', `${EH.agencyTag(me().agency)}<span class="badge b-info">Antique Enforcement</span>`) +
        `<form id="record-form" class="grid g-main"><div class="col" style="gap:18px"><div class="card"><div class="card-h"><h3>1. Vehicle Lookup</h3></div><div class="card-b col"><div class="field"><label for="vehicle-id">Plate / MV file / Conduction sticker *</label><div class="row wrap"><input class="input mono grow" id="vehicle-id" placeholder="Enter a vehicle identifier and press Enter" autocomplete="off" maxlength="64" required><button class="btn btn-p" type="button" id="lookup-vehicle">${I('search')} Find vehicle</button></div></div><div id="vehicle-results" aria-live="polite"></div><div class="field-error" id="vehicle-error" role="alert"></div></div></div>
        <div class="card"><div class="card-h"><h3>2. Violation Details</h3>${myTown ? `<button type="button" class="btn btn-g sm" id="use-my-town">${I('pin', 'sm')} ${esc(myTown)}</button>` : ''}</div><div class="card-b form-grid"><div class="field full"><label for="violation-type">Violation type *</label><select class="select" id="violation-type" required><option value="">Select violation type</option>${activeTypes.map(t => `<option value="${Number(t.id)}">${esc(t.name)} (${esc(t.code)})</option>`).join('')}</select><span class="hint" id="category-hint">${activeTypes.length ? 'Select a category configured by your agency.' : 'An administrator must add an active violation category before recording a citation.'}</span></div>
        <div class="field"><label for="violation-date">Date &amp; time *</label><input class="input" type="datetime-local" id="violation-date" value="${now}" max="${now}" required></div><div class="field"><label for="municipality">Municipality *</label><select class="select" id="municipality" required><option value="">Select municipality</option>${municipalities().map(m => `<option>${esc(m)}</option>`).join('')}</select></div>
        <div class="field full"><label for="location">Specific location / barangay *</label><input class="input" id="location" maxlength="255" placeholder="Enter street or barangay" required></div><div class="field full"><label for="remarks">Remarks</label><textarea class="textarea" id="remarks" maxlength="4000" placeholder="Additional details about the violation"></textarea></div></div></div></div>
        <div class="col" style="gap:18px"><div class="card citation-preview-card"><div class="card-h"><div><h3>Citation Preview</h3><p>Live summary before recording</p></div>${EH.agencyLogo(me().agency)}</div><div class="card-b col"><div class="preview-plate-box" id="record-plate-box"><span class="mono muted">Assigned citation # on submit</span></div><dl class="kv" id="record-preview"><dt>Vehicle</dt><dd class="muted">Not selected</dd><dt>Violation</dt><dd class="muted">Not selected</dd><dt>Municipality</dt><dd class="muted">Not selected</dd><dt>Location</dt><dd class="muted">Not entered</dd><dt>Officer</dt><dd>${esc(me().name)} (${esc(me().agency)})</dd></dl><ol class="preview-stepper" aria-label="Initial citation workflow"><li class="ps-step ps-current"><span class="ps-dot">1</span><span>Recorded</span></li><li class="ps-step"><span class="ps-dot">2</span><span>Under Review</span></li><li class="ps-step"><span class="ps-dot">3</span><span>Settled</span></li></ol><div class="field-error" id="record-error" role="alert"></div><button class="btn btn-p block" type="submit" id="submit-record" ${activeTypes.length ? '' : 'disabled'}>${I('check')} Submit violation</button><button class="btn btn-g block" type="reset">Clear form</button></div></div>
        ${agencySummaryCard(all, true)}</div></form>`;
      const form = $('#record-form', root), query = $('#vehicle-id', form), results = $('#vehicle-results', root), lookupError = $('#vehicle-error', root), submit = $('#submit-record', form), preview = $('#record-preview', root), plateBox = $('#record-plate-box', root);
      let selected = null, found = [], requestId = 0, submitting = false;
      const updatePreview = () => {
        if (!preview) return;
        const typeVal = $('#violation-type', form).value;
        const typeObj = typeVal ? category(typeVal) : null;
        const muniVal = $('#municipality', form).value;
        const locVal = $('#location', form).value.trim();
        if (plateBox) {
          plateBox.innerHTML = selected
            ? `${EH.plate(selected)}<div class="preview-plate-meta"><b>${esc(selected.make)} ${esc(selected.model)}</b><small>${esc(me().agency)} Antique &middot; ${esc(muniVal || 'Select municipality')}</small></div>`
            : `<span class="mono muted">Select a vehicle to preview citation</span>`;
        }
        preview.innerHTML = `<dt>Vehicle</dt><dd>${selected ? `<b class="mono">${esc(label(selected))}</b> (${esc(selected.make)} ${esc(selected.model)})` : '<span class="muted">Not selected</span>'}</dd><dt>Violation</dt><dd>${typeObj ? esc(typeObj.name) : '<span class="muted">Not selected</span>'}</dd><dt>Municipality</dt><dd>${muniVal ? esc(muniVal) : '<span class="muted">Not selected</span>'}</dd><dt>Location</dt><dd>${locVal ? esc(locVal) : '<span class="muted">Not entered</span>'}</dd><dt>Officer</dt><dd>${esc(me().name)} (${esc(me().agency)})</dd>`;
      };
      const select = car => {
        selected = car; query.value = label(car); lookupError.innerHTML = '';
        const priorCount = (car.violations || records().filter(v => Number(v.vehicleId) === Number(car.id))).length;
        results.innerHTML = `<div class="card-sub card-b vehicle-match-box"><div class="row between wrap">${EH.plate(car)}<div class="row wrap">${badge(car.reg === 'Expired' ? 'Registration Expired' : (car.reg || 'Active'), car.reg === 'Expired' ? 'bad' : undefined)}${priorCount > 1 ? badge('Repeat Offender · ' + priorCount + ' prior', 'bad') : priorCount === 1 ? badge('1 prior record', 'warn') : ''}</div></div>${car.reg === 'Expired' ? `<div class="alert al-bad" style="margin-top:12px">${I('alert', 'sm')}<span>Vehicle registration is marked <b>Expired</b>.</span></div>` : ''}<dl class="kv" style="margin-top:14px"><dt>Vehicle</dt><dd>${esc(car.make)} ${esc(car.model)}${car.type ? ' · ' + esc(car.type) : ''}</dd><dt>MV file</dt><dd class="mono">${esc(car.mv)}</dd><dt>Prior agency records</dt><dd class="mono">${priorCount}</dd></dl><button class="btn btn-g sm" type="button" id="change-vehicle" style="margin-top:12px">Choose a different vehicle</button></div>`;
        $('#change-vehicle', results).onclick = () => { selected = null; results.innerHTML = ''; query.value = ''; query.focus(); updatePreview(); };
        updatePreview();
      };
      query.oninput = () => { selected = null; ++requestId; results.innerHTML = ''; lookupError.innerHTML = ''; updatePreview(); };
      query.onkeydown = event => { if (event.key === 'Enter' && !selected) { event.preventDefault(); $('#lookup-vehicle', form).click(); } };
      const townBtn = $('#use-my-town', root);
      if (townBtn) townBtn.onclick = () => { $('#municipality', form).value = myTown; updatePreview(); };
      form.addEventListener('input', updatePreview);
      form.addEventListener('change', updatePreview);
      $('#lookup-vehicle', form).onclick = async () => {
        const button = $('#lookup-vehicle', form);
        const q = query.value.trim();
        if (!q) {
          query.focus();
          const msg = 'Enter a vehicle identifier.';
          EH.setFeedback(lookupError, 'err', msg); EH.btnState(button, 'err'); EH.toast(msg, 'err'); return;
        }
        const currentRequest = ++requestId; button.disabled = true; button.setAttribute('aria-busy', 'true'); lookupError.innerHTML = ''; results.innerHTML = '<p class="muted">Looking up vehicle records...</p>';
        try {
          const matches = await EH.api('vehicle_search', { query: { q, by: 'any' } });
          if (!root.isConnected || currentRequest !== requestId) return;
          found = Array.isArray(matches) ? matches : [];
          if (found.length) {
            EH.btnState(button, 'ok', `${found.length} found`);
            results.innerHTML = `<div class="col">${found.map(car => `<button class="btn btn-g row between wrap" type="button" data-select-vehicle="${Number(car.id)}">${EH.plate(car, true)}<span>${esc(car.make)} ${esc(car.model)}</span><span>Select ${I('arrow-right', 'sm')}</span></button>`).join('')}</div>`;
          } else {
            EH.toast('No matching vehicle found.', 'warn');
            results.innerHTML = empty('No matching vehicle found', 'Check the identifier. An administrator can add a missing vehicle record.');
          }
        } catch (requestError) { if (currentRequest === requestId) { results.innerHTML = ''; errorText(lookupError, requestError, button); } }
        finally { if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); } }
      };
      results.onclick = event => { const button = event.target.closest('[data-select-vehicle]'); if (button) { const car = found.find(v => Number(v.id) === Number(button.dataset.selectVehicle)); if (car) select(car); } };
      $('#violation-type', form).onchange = event => { const type = category(event.target.value); $('#category-hint', form).textContent = type.penalty ? 'Penalty information: ' + type.penalty : 'Refer to the issuing agency for penalty assessment.'; updatePreview(); };
      form.onreset = () => { ++requestId; selected = null; found = []; results.innerHTML = ''; lookupError.innerHTML = ''; $('#record-error', form).innerHTML = ''; $('#category-hint', form).textContent = activeTypes.length ? 'Select a category configured by your agency.' : 'An administrator must add an active violation category before recording a citation.'; setTimeout(updatePreview, 0); };
      form.onsubmit = async event => {
        event.preventDefault(); if (submitting || !form.reportValidity()) return;
        const error = $('#record-error', form); error.innerHTML = '';
        if (!selected) {
          const msg = 'Find and select a vehicle before submitting.';
          EH.setFeedback(error, 'err', msg); EH.btnState(submit, 'err'); EH.toast(msg, 'err'); query.focus(); return;
        }
        submitting = true; submit.disabled = true; submit.setAttribute('aria-busy', 'true');
        try {
          const saved = await EH.api('violation_create', { method: 'POST', body: { vehicleId: selected.id, typeId: Number($('#violation-type', form).value), municipality: $('#municipality', form).value, location: $('#location', form).value.trim(), at: $('#violation-date', form).value.replace('T', ' '), remarks: $('#remarks', form).value.trim() } });
          await EH.reload(); EH.toast((saved.citation || saved.violation?.citation || 'Citation') + ' recorded.', 'ok'); ctx.go('mine');
        } catch (requestError) { errorText(error, requestError, submit); }
        finally { submitting = false; if (submit.isConnected) { submit.disabled = !activeTypes.length; submit.removeAttribute('aria-busy'); } }
      };
      if (pendingVehicle) { select(pendingVehicle); pendingVehicle = null; }
      updatePreview();
    }
  };

  const search = {
    title: 'Vehicle Search',
    render(root, ctx) {
      const restricted = allowed('Vehicle Search', 'search_vehicle'); if (restricted) { root.innerHTML = restricted; return; }
      root.innerHTML = pageHead('Vehicle Search & History', 'Look up a plate number, MV file number, or conduction sticker.') + `<div class="card card-b"><form id="search-form" class="row wrap search-bar-form"><div class="field search-by-field"><label for="search-type">Search by</label><select class="select" id="search-type"><option value="any">Any identifier</option><option value="plate">Plate number</option><option value="mv">MV file number</option><option value="cs">Conduction sticker</option></select></div><div class="field grow"><label for="search-query">Vehicle identifier</label><div class="iwrap">${I('search')}<input class="input mono" id="search-query" placeholder="Enter a vehicle identifier" autocomplete="off" maxlength="64" required></div></div><button class="btn btn-p search-submit-btn" type="submit">${I('search')} Search</button></form><div class="field-error" id="search-error" role="alert"></div></div><div id="search-result" class="sect" aria-live="polite">${empty('Search vehicle records', 'Enter a permitted identifier to view matching vehicles and your agency history.')}</div>`;
      const form = $('#search-form', root), out = $('#search-result', root), error = $('#search-error', root);
      let matches = [], requestId = 0;
      const run = async () => {
        if (!form.reportValidity()) return;
        const q = $('#search-query', form).value.trim(); if (!q) return;
        const current = ++requestId, button = $('button[type="submit"]', form); button.disabled = true; button.setAttribute('aria-busy', 'true'); error.innerHTML = ''; out.innerHTML = '<div class="card card-b"><p class="muted">Searching vehicle records...</p></div>';
        try {
          const response = await EH.api('vehicle_search', { query: { q, by: $('#search-type', form).value } });
          if (!root.isConnected || current !== requestId) return;
          matches = Array.isArray(response) ? response : [];
          if (matches.length) EH.btnState(button, 'ok', `${matches.length} found`);
          else EH.toast('No matching vehicles found.', 'warn');
          out.innerHTML = matches.length ? matches.map(car => {
            const count = (car.violations || []).length;
            return `<article class="card" style="margin-bottom:18px"><div class="card-b"><div class="row between wrap">${EH.plate(car)}<div class="row wrap">${count > 1 ? badge('Repeat offender · ' + count, 'bad') : ''}${badge(car.reg || 'Registration not specified', car.reg === 'Expired' ? 'bad' : undefined)}</div></div>${car.reg === 'Expired' ? `<div class="alert al-bad" style="margin-top:14px">${I('alert', 'sm')}<span>Registration status is <b>Expired</b> (expiry: ${esc(fmtDate(car.regExpiry))}).</span></div>` : ''}<h2 style="font-size:20px;margin-top:18px">${esc(car.make)} ${esc(car.model)}</h2><dl class="kv" style="margin-top:12px"><dt>Vehicle</dt><dd>${esc(car.type)} &middot; ${esc(car.color)}</dd><dt>MV file</dt><dd class="mono">${esc(car.mv)}</dd><dt>Registered owner</dt><dd>${esc(car.ownerName || car.regOwner || 'Not specified')}</dd><dt>Registration expiry</dt><dd class="mono">${esc(fmtDate(car.regExpiry))}</dd></dl>${can('create_violation') ? `<button class="btn btn-p" type="button" data-record="${Number(car.id)}" style="margin-top:18px">${I('plus')} Record violation for this vehicle</button>` : ''}</div><div class="card-h"><h3>${esc(me().agency)} violation history (${count})</h3></div>${newest(car.violations || []).map(v => `<div class="list-i"><div class="t"><b>${esc(category(v.typeId).name)}</b><small><span class="mono">${esc(v.citation)}</span> &middot; <span class="mono">${esc(fmtDT(v.at))}</span></small></div>${badge(v.status)}<button class="btn btn-g sm" type="button" data-search-case="${Number(v.id)}">Open</button></div>`).join('') || empty('No agency violations found', 'No recorded violations from your agency match this vehicle.')}</article>`;
          }).join('') : `<div class="card card-b">${empty('No matching vehicles found', 'Check the identifier or try a different search field.')}</div>`;
        } catch (requestError) { if (current === requestId) { out.innerHTML = ''; errorText(error, requestError, button); } }
        finally { if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); } }
      };
      form.onsubmit = event => { event.preventDefault(); run(); };
      out.onclick = event => {
        const recordButton = event.target.closest('[data-record]');
        if (recordButton) { pendingVehicle = matches.find(car => Number(car.id) === Number(recordButton.dataset.record)); ctx.go('record'); return; }
        const caseButton = event.target.closest('[data-search-case]');
        if (caseButton) details(matches.flatMap(car => car.violations || []).find(v => Number(v.id) === Number(caseButton.dataset.searchCase)), run, matches);
      };
      if (pendingSearchQuery) { $('#search-query', form).value = pendingSearchQuery; pendingSearchQuery = ''; run(); }
    }
  };

  const cases = {
    title: 'Case Management',
    render(root, ctx) {
      const initStatus = pendingCaseStatus; pendingCaseStatus = '';
      const all = records();
      root.innerHTML = pageHead('Case Management', 'Review citations and case statuses within your ' + esc(me().agency) + ' scope.', `<button type="button" class="btn btn-g" id="export-cases">${I('download')} Export CSV</button>`) +
        `<div class="chips" role="group" aria-label="Quick status filter" style="margin-bottom:16px">${['', ...EH.STATUSES].map(st => {
          const count = st ? all.filter(v => v.status === st).length : all.length;
          const active = initStatus === st;
          return `<button type="button" class="chip ${active ? 'on' : ''}" data-case-status="${esc(st)}" aria-pressed="${active}">${esc(st || 'All')} (${count})</button>`;
        }).join('')}</div><div id="case-table"></div>`;
      const table = caseTable($('#case-table', root), records, { refresh: ctx.rerender, initialStatus: initStatus });
      $$('[data-case-status]', root).forEach(btn => btn.onclick = () => {
        const st = btn.dataset.caseStatus;
        $$('[data-case-status]', root).forEach(b => { b.classList.toggle('on', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
        table.setFilter(0, st);
      });
      $('#export-cases', root).onclick = () => {
        const exportRows = table.rows();
        if (!exportRows.length) { EH.toast('No matching cases to export.', 'warn'); return; }
        EH.csv('ehuli-' + me().agency.toLowerCase() + '-cases.csv', [['Citation', 'Vehicle', 'Violation', 'Municipality', 'Location', 'Date', 'Status']].concat(exportRows.map(v => [v.citation, label(vehicle(v.vehicleId)), category(v.typeId).name, v.municipality, v.location, v.at, v.status])));
        EH.toast(`Exported ${exportRows.length} case${exportRows.length === 1 ? '' : 's'} to CSV.`, 'ok');
      };
    }
  };
  const mine = {
    title: 'My Records',
    render(root, ctx) {
      const myRows = () => records().filter(v => Number(v.byId) === Number(me().id));
      root.innerHTML = pageHead('My Records', 'Citations recorded by your personnel account.', `<button type="button" class="btn btn-g" id="export-mine">${I('download')} Export CSV</button>`) + '<div id="my-table"></div>';
      const table = caseTable($('#my-table', root), myRows, { refresh: ctx.rerender });
      $('#export-mine', root).onclick = () => {
        const exportRows = table.rows();
        if (!exportRows.length) { EH.toast('No recorded citations to export.', 'warn'); return; }
        EH.csv('ehuli-my-records.csv', [['Citation', 'Vehicle', 'Violation', 'Municipality', 'Location', 'Date', 'Status']].concat(exportRows.map(v => [v.citation, label(vehicle(v.vehicleId)), category(v.typeId).name, v.municipality, v.location, v.at, v.status])));
        EH.toast(`Exported ${exportRows.length} record${exportRows.length === 1 ? '' : 's'} to CSV.`, 'ok');
      };
    }
  };

  const reports = {
    title: 'Reports',
    async render(root) {
      const restricted = allowed('Enforcement Reports', 'view_reports'); if (restricted) { root.innerHTML = restricted; return; }
      root.innerHTML = pageHead('Enforcement Reports', 'Filter ' + esc(me().agency) + ' records, then print or download the displayed report.', `<button class="btn btn-g" id="print-report" disabled>${I('printer')} Print</button><button class="btn btn-p" id="export-report" disabled>${I('download')} Export CSV</button>`) +
        `<div class="card card-b no-print"><div class="chips" role="group" aria-label="Date range presets" style="margin-bottom:14px">${[['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['month', 'This month'], ['year', 'This year'], ['all', 'All time']].map(([k, l]) => `<button type="button" class="chip" data-range="${k}">${l}</button>`).join('')}</div><form class="grid g3" id="report-filters"><button type="button" class="filter-sheet-trigger" id="report-filter-open" aria-expanded="false">${I('filter', 'sm')}<span>Report filters</span><span class="filter-count-pill" id="report-filter-count" hidden>0</span></button><div class="filter-sheet-scrim" id="report-filter-scrim"></div><div class="filter-sheet-panel" id="report-filter-panel" aria-label="Report filters"><div class="filter-sheet-head"><h3>Filter report</h3><button type="button" class="btn btn-g icon" id="report-filter-close" aria-label="Close filters">${I('x')}</button></div><div class="filter-sheet-body"><div class="field"><label for="report-from">From</label><input class="input mono" type="date" id="report-from"></div><div class="field"><label for="report-to">To</label><input class="input mono" type="date" id="report-to" aria-describedby="report-error"></div><div class="field"><label for="report-type">Violation type</label><select class="select" id="report-type"><option value="">All types</option>${(D().types || []).map(t => `<option value="${esc(t.code)}">${esc(t.name)}</option>`).join('')}</select></div><div class="field"><label for="report-municipality">Municipality</label><select class="select" id="report-municipality"><option value="">All municipalities</option>${municipalities().map(m => `<option>${esc(m)}</option>`).join('')}</select></div><div class="row wrap report-desktop-actions" style="align-self:end"><button class="btn btn-p" type="submit">Apply filters</button><button class="btn btn-g" type="reset">Reset</button></div></div><div class="filter-sheet-foot"><button type="button" class="btn btn-g" id="report-filter-reset">Reset</button><button type="button" class="btn btn-p" id="report-filter-apply">Apply filters</button></div></div></form><div class="field-error" id="report-error" role="alert"></div></div><div id="report-content" class="sect"></div>`;
      const form = $('#report-filters', root), from = $('#report-from', form), to = $('#report-to', form), error = $('#report-error', root), content = $('#report-content', root), print = $('#print-report', root), csv = $('#export-report', root);
      let report = { vehicles: [], violations: [], types: [] }, requestId = 0;
      const reportSheet = EH.bindFilterSheet({
        trigger: $('#report-filter-open', root),
        scrim: $('#report-filter-scrim', root),
        panel: $('#report-filter-panel', root),
        closeBtn: $('#report-filter-close', root),
        applyBtn: $('#report-filter-apply', root),
        resetBtn: $('#report-filter-reset', root),
        countEl: $('#report-filter-count', root),
        getCount: () => [from.value, to.value, $('#report-type', form).value, $('#report-municipality', form).value].filter(Boolean).length,
        onApply: () => load(true),
        onReset: () => {
          from.value = ''; to.value = '';
          $('#report-type', form).value = '';
          $('#report-municipality', form).value = '';
          to.setCustomValidity('');
          $$('[data-range]', root).forEach(b => b.classList.remove('on'));
          load(false);
        }
      });
      const isoDay = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
      const validate = (announce = false) => {
        const invalid = !!(from.value && to.value && from.value > to.value);
        const msg = 'The end date must be on or after the start date.';
        to.setCustomValidity(invalid ? msg : '');
        to.setAttribute('aria-invalid', String(invalid));
        EH.setFeedback(error, invalid ? 'err' : '', invalid ? msg : '');
        if (invalid && announce) EH.toast(msg, 'err');
        return !invalid;
      };
      from.onchange = () => { validate(); reportSheet.syncCount(); };
      to.onchange = () => { validate(); reportSheet.syncCount(); };
      $('#report-type', form).onchange = () => reportSheet.syncCount();
      $('#report-municipality', form).onchange = () => reportSheet.syncCount();
      const load = async (notify = false) => {
        if (!validate(notify) || !form.reportValidity()) return;
        reportSheet.syncCount();
        const current = ++requestId, submit = $('button[type="submit"]', form); submit.disabled = true; submit.setAttribute('aria-busy', 'true'); print.disabled = true; csv.disabled = true; content.innerHTML = '<div class="card card-b"><p class="muted">Loading report...</p></div>'; error.innerHTML = '';
        try {
          const query = { from: from.value, to: to.value, type: $('#report-type', form).value, municipality: $('#report-municipality', form).value };
          const response = await EH.api('report', { query });
          if (!root.isConnected || current !== requestId) return;
          report = { vehicles: response.vehicles || [], violations: response.violations || [], types: response.types || D().types };
          const all = report.violations, count = key => Object.entries(all.reduce((acc, v) => { const name = key(v); acc[name] = (acc[name] || 0) + 1; return acc; }, {})).map(([name, value]) => ({ label: name, value })).sort((a, b) => b.value - a.value);
          const repeats = Object.values(all.reduce((acc, v) => { acc[v.vehicleId] = (acc[v.vehicleId] || 0) + 1; return acc; }, {})).filter(value => value > 1).length;
          const months = [...new Set(all.map(v => String(v.at).slice(0, 7)))].sort().slice(-12);
          content.innerHTML = `<div class="grid g4">${[['Violations', all.length, 'file'], ['Settled cases', all.filter(v => v.status === 'Settled').length, 'check-circle'], ['Unique vehicles', new Set(all.map(v => v.vehicleId)).size, 'car'], ['Repeat vehicles in range', repeats, 'repeat']].map(([title, value, icon]) => statCard({ label: title, value, icon })).join('')}</div><div class="grid g2 sect"><div class="card"><div class="card-h"><h3>By violation type</h3></div><div class="card-b">${EH.hbars(count(v => category(v.typeId, report.types).name)) || empty('No report data')}</div></div><div class="card"><div class="card-h"><h3>By municipality</h3></div><div class="card-b">${EH.hbars(count(v => v.municipality)) || empty('No report data')}</div></div></div><div class="card sect"><div class="card-h"><h3>Monthly trend</h3><p>Latest 12 months with activity</p></div><div class="card-b">${EH.bars(months.map(month => ({ label: month, value: all.filter(v => String(v.at).startsWith(month)).length })))}</div></div><div id="report-table" class="sect"></div>`;
          caseTable($('#report-table', content), newest(all), { vehicles: report.vehicles, types: report.types, refresh: () => load(false) });
          print.disabled = !all.length; csv.disabled = !all.length; EH.countUp(content);
          if (notify) EH.toast(`Report updated (${all.length} record${all.length === 1 ? '' : 's'}).`, 'ok');
        } catch (requestError) { if (current === requestId) { content.innerHTML = ''; errorText(error, requestError, submit); } }
        finally { if (submit.isConnected) { submit.disabled = false; submit.removeAttribute('aria-busy'); } }
      };
      $$('[data-range]', root).forEach(btn => btn.onclick = () => {
        const now = new Date(), r = btn.dataset.range;
        if (r === 'all') { from.value = ''; to.value = ''; }
        else if (r === '7d') { from.value = isoDay(new Date(now.getTime() - 6 * 86400000)); to.value = isoDay(now); }
        else if (r === '30d') { from.value = isoDay(new Date(now.getTime() - 29 * 86400000)); to.value = isoDay(now); }
        else if (r === 'month') { from.value = isoDay(new Date(now.getFullYear(), now.getMonth(), 1)); to.value = isoDay(now); }
        else if (r === 'year') { from.value = isoDay(new Date(now.getFullYear(), 0, 1)); to.value = isoDay(now); }
        $$('[data-range]', root).forEach(b => b.classList.toggle('on', b === btn));
        load(true);
      });
      form.onsubmit = event => { event.preventDefault(); reportSheet.close(); load(true); };
      form.onreset = () => { to.setCustomValidity(''); $$('[data-range]', root).forEach(b => b.classList.remove('on')); setTimeout(() => { reportSheet.syncCount(); load(false); }, 0); };
      print.onclick = () => window.print();
      csv.onclick = () => {
        if (!report.violations.length) { EH.toast('No report records to export.', 'warn'); return; }
        EH.csv('ehuli-' + me().agency.toLowerCase() + '-report.csv', [['Citation', 'Plate / Sticker', 'Violation', 'Municipality', 'Location', 'Date', 'Agency', 'Status']].concat(newest(report.violations).map(v => [v.citation, label(vehicle(v.vehicleId, report.vehicles)), category(v.typeId, report.types).name, v.municipality, v.location, v.at, v.agency, v.status])));
        EH.toast(`Exported ${report.violations.length} report record${report.violations.length === 1 ? '' : 's'} to CSV.`, 'ok');
      };
      await load(false);
    }
  };

  const personnelNotifications = () => {
    const items = [], all = newest(records());
    const pending = all.filter(v => v.status === 'Pending');
    const underReview = all.filter(v => v.status === 'Under Review');
    const forwarded = all.filter(v => v.status === 'Forwarded');
    const settled = all.filter(v => v.status === 'Settled');
    const repeats = Object.entries(all.reduce((acc, v) => { acc[v.vehicleId] = (acc[v.vehicleId] || 0) + 1; return acc; }, {})).filter(([, c]) => c > 1);
    if (pending.length) {
      items.push({
        id: `pers-pending-${pending.length}-${pending[0].id}`,
        title: `${pending.length} pending ${me().agency} citation${pending.length === 1 ? '' : 's'}`,
        desc: `Latest: ${pending[0].citation} (${category(pending[0].typeId).name} in ${pending[0].municipality}). Open Case Management to review or update status.`,
        time: EH.relTime(pending[0].at),
        icon: 'clock',
        tone: 'warn',
        category: 'Action needed',
        cta: 'Open pending cases',
        onClick(ctx) { pendingCaseStatus = 'Pending'; ctx.go('cases'); }
      });
    }
    if (underReview.length) {
      items.push({
        id: `pers-review-${underReview.length}-${underReview[0].id}`,
        title: `${underReview.length} case${underReview.length === 1 ? '' : 's'} under review`,
        desc: `Latest: ${underReview[0].citation} in ${underReview[0].municipality}. Complete adjudication or mark settled once resolved.`,
        time: EH.relTime(underReview[0].at),
        icon: 'file',
        tone: 'info',
        category: 'Action needed',
        cta: 'Review cases',
        onClick(ctx) { pendingCaseStatus = 'Under Review'; ctx.go('cases'); }
      });
    }
    if (repeats.length && can('search_vehicle')) {
      const topCar = vehicle(repeats[0][0]);
      items.push({
        id: `pers-repeats-${repeats.length}-${repeats[0][0]}`,
        title: `${repeats.length} vehicle${repeats.length === 1 ? '' : 's'} with repeat violations`,
        desc: `Highest count: ${label(topCar)} (${repeats[0][1]} ${me().agency} citations). Inspect agency enforcement history.`,
        icon: 'repeat',
        tone: 'bad',
        category: 'Action needed',
        cta: 'Inspect vehicle',
        onClick(ctx) { pendingSearchQuery = label(topCar); ctx.go('search'); }
      });
    }
    if (forwarded.length) {
      items.push({
        id: `pers-forwarded-${forwarded.length}-${forwarded[0].id}`,
        title: `${forwarded.length} forwarded case${forwarded.length === 1 ? '' : 's'}`,
        desc: `Cases endorsed for further adjudication, including ${forwarded[0].citation}.`,
        time: EH.relTime(forwarded[0].at),
        icon: 'flag',
        tone: 'info',
        category: 'Updates',
        cta: 'View forwarded',
        onClick(ctx) { pendingCaseStatus = 'Forwarded'; ctx.go('cases'); }
      });
    }
    if (settled.length) {
      items.push({
        id: `pers-settled-${settled[0].id}`,
        title: `${settled.length} settled ${me().agency} citation${settled.length === 1 ? '' : 's'}`,
        desc: `Most recent resolution: ${settled[0].citation} (${category(settled[0].typeId).name}).`,
        time: EH.relTime(settled[0].at),
        icon: 'check-circle',
        tone: 'ok',
        category: 'Updates',
        cta: 'View settled',
        onClick(ctx) { pendingCaseStatus = 'Settled'; ctx.go('cases'); }
      });
    }
    return items;
  };
  EH.ready('personnel', () => EH.mount({ role: 'personnel', default: 'dashboard',
    notifications: personnelNotifications,
    nav: [
      { section: 'Overview', items: [{ key: 'dashboard', label: 'Dashboard', icon: 'home' }] },
      { section: 'Enforcement', items: [
        { key: 'record', label: 'Record Violation', icon: 'plus' },
        { key: 'search', label: 'Vehicle Search', icon: 'search' },
        { key: 'cases', label: 'Case Management', icon: 'list', hot: true, pill: () => records().filter(v => v.status === 'Pending').length },
        { key: 'mine', label: 'My Records', icon: 'file' }
      ] },
      { section: 'Insights', items: [{ key: 'reports', label: 'Reports', icon: 'chart' }] }
    ],
    views: { dashboard, record, search, cases, mine, reports }
  }));
})();
