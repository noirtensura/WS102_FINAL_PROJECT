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
  const errorText = (host, error) => { host.textContent = error && error.message ? error.message : 'The request could not be completed. Please try again.'; };
  let pendingVehicle = null;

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
      $('#status-error', form).textContent = '';
      if (editing) { $('#case-status', form).focus({ preventScroll: true }); form.scrollIntoView({ block: 'nearest' }); }
      else { $('.modal-b', ov).scrollTop = 0; button.focus({ preventScroll: true }); }
    };
    EH.modal({ title: 'Citation ' + v.citation, size: 'lg citation-modal',
      html: `<div class="citation-summary"><div class="citation-vehicle">${EH.plate(car)}<div class="citation-summary-copy"><strong class="citation-title">${esc(type.name)}</strong><p>${esc(car.make)} ${esc(car.model)}${car.type ? ' · ' + esc(car.type) : ''}</p></div></div><div class="citation-current"><span>Current status</span>${badge(v.status)}</div></div>
        ${editable ? `<form id="status-form" class="citation-editor" hidden><div class="citation-section-head"><h4>Update case status</h4><button class="btn btn-g sm" type="button" id="cancel-status-edit">Cancel editing</button></div><p class="hint" id="status-guidance">${v.status === 'Settled' ? 'A settled case can be reopened as Under Review.' : 'Choose a new status and enter the reason for this change.'}</p><div class="citation-editor-fields"><div class="field"><label for="case-status">New status *</label><select class="select" id="case-status" required aria-describedby="status-guidance"><option value="" selected disabled>Choose a new status</option>${statusOptions.map(status => `<option>${esc(status)}</option>`).join('')}</select></div><div class="field"><label for="case-note">Reason / reference *</label><textarea class="textarea" id="case-note" maxlength="2000" required placeholder="Enter the reason or supporting reference"></textarea></div></div><p class="field-error" id="status-error" role="alert"></p></form>` : ''}
        <div class="citation-layout"><section class="citation-information" aria-label="Citation information"><h4>Citation information</h4><dl class="kv citation-facts"><dt>Date &amp; time</dt><dd>${esc(fmtDT(v.at))}</dd><dt>Location</dt><dd>${esc(v.location)}<span class="citation-municipality">${esc(v.municipality)}</span></dd><dt>Issuing agency</dt><dd>${EH.agencyTag(v.agency)}</dd><dt>Recorded by</dt><dd>${esc(v.officerName || 'Officer record unavailable')}</dd><dt>Assessment</dt><dd>${esc(type.penalty || 'Refer to the issuing agency')}</dd></dl><div class="citation-notes"><h4>Remarks</h4><p>${esc(v.remarks || 'No additional remarks.')}</p></div></section>
        <section class="citation-history" aria-label="Status history"><h4>Status history</h4><div class="tl">${[...(v.history || [])].reverse().map(h => `<div class="tl-i ${h.status === 'Settled' ? 'ok' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}${h.by ? '<br>By ' + esc(h.by) : ''}</small><p>${esc(h.note || '')}</p></div>`).join('') || '<p class="muted">No status history is available.</p>'}</div>${!editable ? '<p class="hint citation-readonly">Your account has read-only access to this citation.</p>' : ''}</section></div>`,
      buttons: [{ label: 'Close' }, ...(editable ? [{ label: actionLabel, cls: 'btn-p', icon: 'edit', onClick(close, ov) { const form = $('#status-form', ov); if (form.hidden) setEditing(ov, true); else form.requestSubmit(); return false; } }] : [])],
      onMount(ov, close) {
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
          error.textContent = '';
          if (!$('#case-note', form).value.trim()) { error.textContent = 'Enter the reason or reference for this change.'; return; }
          saving = true; button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'Saving…';
          try {
            const result = await EH.api('violation_status', { method: 'POST', body: { id: v.id, status: $('#case-status', form).value, note: $('#case-note', form).value.trim() } });
            await EH.reload(); close(); EH.toast(result.notification === 'Sent' ? 'Case updated. Resolution confirmation email sent.' : result.notification === 'Pending' || result.notification === 'Failed' ? 'Case updated. Resolution confirmation email queued.' : 'Case status updated.');
            if (refresh) await refresh();
          } catch (requestError) { errorText(error, requestError); }
          finally { saving = false; button.removeAttribute('aria-busy'); button.innerHTML = I('check', 'sm') + ' Save status'; sync(); }
        };
      }
    });
  }

  function caseTable(host, rows = records, extra = {}) {
    const cars = extra.vehicles || D().vehicles, types = extra.types || D().types;
    const table = EH.table(host, {
      rows, pageSize: 8,
      text: v => `${v.citation} ${label(vehicle(v.vehicleId, cars))} ${category(v.typeId, types).name} ${v.location} ${v.municipality}`,
      placeholder: 'Search citation, vehicle, violation or location', empty: 'No violations found', emptyHint: 'Recorded violations in your agency scope will appear here.',
      filters: [{ label: 'Status', options: EH.STATUSES, match: (v, status) => v.status === status }, { label: 'Municipality', options: municipalities(), match: (v, name) => v.municipality === name }],
      columns: [
        { label: 'Citation', sort: v => v.citation, render: v => `<b class="mono">${esc(v.citation)}</b>` },
        { label: 'Vehicle', sort: v => label(vehicle(v.vehicleId, cars)), render: v => EH.plate(vehicle(v.vehicleId, cars), true) },
        { label: 'Violation', sort: v => category(v.typeId, types).name, render: v => esc(category(v.typeId, types).name) },
        { label: 'Location', sort: v => v.municipality, render: v => `${esc(v.municipality)}<br><small class="muted">${esc(v.location)}</small>` },
        { label: 'Date', sort: v => v.at, render: v => esc(fmtDT(v.at)) },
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

  const dashboard = {
    title: 'Dashboard',
    render(root, ctx) {
      const all = records(), repeatIds = Object.entries(all.reduce((counts, v) => { counts[v.vehicleId] = (counts[v.vehicleId] || 0) + 1; return counts; }, {})).filter(([, count]) => count > 1);
      const statuses = EH.STATUSES.map((status, i) => ({ label: status, value: all.filter(v => v.status === status).length, color: ['#F4A261', '#67B5E0', '#52D1C2', '#C4B5FD'][i] }));
      root.innerHTML = `<div class="hero"><h1>${esc(me().agency)} personnel workspace</h1><p>Welcome, ${esc(me().name)}. Review traffic records and enforcement activity within your agency scope.</p><div class="row wrap" style="margin-top:18px">${can('create_violation') ? `<a class="btn btn-p" href="#/record">${I('plus')} Record violation</a>` : ''}${can('search_vehicle') ? `<a class="btn btn-g" href="#/search">${I('search')} Search vehicle</a>` : ''}</div></div>
        <div class="grid g4 sect">${[[me().agency + ' records', all.length, 'file', 'acc'], ['Pending cases', all.filter(v => v.status === 'Pending').length, 'clock', 'warn'], ['Vehicles with repeat violations', repeatIds.length, 'repeat', 'bad'], ['My records', all.filter(v => Number(v.byId) === Number(me().id)).length, 'user-check', 'ok']].map(([title, value, icon, tone]) => statCard({ label: esc(title), value, icon, tone })).join('')}</div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><h3>Recent ${esc(me().agency)} records</h3><a class="btn btn-s sm" href="#/cases">View all ${I('arrow-right', 'sm')}</a></div>${newest(all).slice(0, 5).map(v => `<div class="list-i">${EH.plate(vehicle(v.vehicleId), true)}<div class="t"><b>${esc(category(v.typeId).name)}</b><small>${esc(v.municipality)} &middot; ${esc(fmtDate(v.at))}</small></div><button type="button" class="btn btn-g sm" data-open="${Number(v.id)}">Open</button></div>`).join('') || empty('No records yet', 'Citations recorded by your agency will appear here.')}</div>
        <div class="card"><div class="card-h"><h3>Case status</h3></div><div class="card-b">${EH.donut(statuses, 'Records')}</div></div></div>
        <div class="card sect"><div class="card-h"><h3>Repeat violations in your agency records</h3></div>${repeatIds.slice(0, 5).map(([id, count]) => `<div class="list-i">${EH.plate(vehicle(id), true)}<div class="t"><b>${esc(vehicle(id).make)} ${esc(vehicle(id).model)}</b></div>${badge(count + ' records', 'warn')}</div>`).join('') || empty('No repeat violations found', 'This summary uses the records your agency can access.')}</div>`;
      root.onclick = event => { const button = event.target.closest('[data-open]'); if (button) details(all.find(v => Number(v.id) === Number(button.dataset.open)), ctx.rerender); };
    }
  };

  const record = {
    title: 'Record Violation',
    render(root, ctx) {
      const restricted = allowed('Record Violation', 'create_violation');
      if (restricted) { root.innerHTML = restricted; return; }
      const activeTypes = (D().types || []).filter(t => t.status === 'Active');
      const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      root.innerHTML = pageHead('Record Violation', 'Select a vehicle, then enter the violation and location details.') +
        `<form id="record-form" class="grid g-main"><div class="col" style="gap:18px"><div class="card"><div class="card-h"><h3>1. Vehicle</h3></div><div class="card-b col"><div class="field"><label for="vehicle-id">Plate / MV file / Conduction sticker *</label><div class="row wrap"><input class="input grow" id="vehicle-id" placeholder="Enter a vehicle identifier" autocomplete="off" maxlength="64" required><button class="btn btn-s" type="button" id="lookup-vehicle">${I('search')} Find vehicle</button></div></div><div id="vehicle-results" aria-live="polite"></div><p class="field-error" id="vehicle-error" role="alert"></p></div></div>
        <div class="card"><div class="card-h"><h3>2. Violation details</h3></div><div class="card-b form-grid"><div class="field full"><label for="violation-type">Violation type *</label><select class="select" id="violation-type" required><option value="">Select violation type</option>${activeTypes.map(t => `<option value="${Number(t.id)}">${esc(t.name)} (${esc(t.code)})</option>`).join('')}</select><span class="hint" id="category-hint">${activeTypes.length ? 'Select a category configured by your agency.' : 'An administrator must add an active violation category before recording a citation.'}</span></div>
        <div class="field"><label for="violation-date">Date &amp; time *</label><input class="input" type="datetime-local" id="violation-date" value="${now}" max="${now}" required></div><div class="field"><label for="municipality">Municipality *</label><select class="select" id="municipality" required><option value="">Select municipality</option>${municipalities().map(m => `<option>${esc(m)}</option>`).join('')}</select></div>
        <div class="field full"><label for="location">Specific location / barangay *</label><input class="input" id="location" maxlength="255" placeholder="Enter street or barangay" required></div><div class="field full"><label for="remarks">Remarks</label><textarea class="textarea" id="remarks" maxlength="4000" placeholder="Additional details about the violation"></textarea></div></div></div></div>
        <div class="col" style="gap:18px"><div class="card"><div class="card-h"><h3>Encoding officer</h3>${EH.agencyLogo(me().agency)}</div><div class="card-b"><dl class="kv"><dt>Officer</dt><dd>${esc(me().name)}</dd><dt>Agency</dt><dd>${esc(me().agency)} Antique</dd><dt>Citation number</dt><dd>Assigned when saved</dd></dl></div></div><div class="card"><div class="card-b col"><p class="hint">Your officer account and agency are recorded automatically. Review the details before submitting.</p><p class="field-error" id="record-error" role="alert"></p><button class="btn btn-p block" type="submit" id="submit-record" ${activeTypes.length ? '' : 'disabled'}>${I('check')} Submit violation</button><button class="btn btn-g block" type="reset">Clear form</button></div></div></div></form>`;
      const form = $('#record-form', root), query = $('#vehicle-id', form), results = $('#vehicle-results', root), lookupError = $('#vehicle-error', root), submit = $('#submit-record', form);
      let selected = null, found = [], requestId = 0, submitting = false;
      const select = car => {
        selected = car; query.value = label(car); lookupError.textContent = '';
        results.innerHTML = `<div class="card-sub card-b"><div class="row between wrap">${EH.plate(car)}${badge(car.reg || 'Registration not specified', car.reg === 'Expired' ? 'bad' : undefined)}</div><dl class="kv" style="margin-top:14px"><dt>Vehicle</dt><dd>${esc(car.make)} ${esc(car.model)}</dd><dt>MV file</dt><dd class="mono">${esc(car.mv)}</dd><dt>Prior agency records</dt><dd>${(car.violations || records().filter(v => Number(v.vehicleId) === Number(car.id))).length}</dd></dl><button class="btn btn-g sm" type="button" id="change-vehicle" style="margin-top:12px">Choose a different vehicle</button></div>`;
        $('#change-vehicle', results).onclick = () => { selected = null; results.innerHTML = ''; query.value = ''; query.focus(); };
      };
      query.oninput = () => { selected = null; ++requestId; results.innerHTML = ''; lookupError.textContent = ''; };
      $('#lookup-vehicle', form).onclick = async () => {
        const q = query.value.trim(); if (!q) { query.focus(); lookupError.textContent = 'Enter a vehicle identifier.'; return; }
        const currentRequest = ++requestId, button = $('#lookup-vehicle', form); button.disabled = true; lookupError.textContent = ''; results.innerHTML = '<p class="muted">Looking up vehicle records...</p>';
        try {
          const matches = await EH.api('vehicle_search', { query: { q, by: 'any' } });
          if (!root.isConnected || currentRequest !== requestId) return;
          found = Array.isArray(matches) ? matches : [];
          results.innerHTML = found.length ? `<div class="col">${found.map(car => `<button class="btn btn-g row between wrap" type="button" data-select-vehicle="${Number(car.id)}">${EH.plate(car, true)}<span>${esc(car.make)} ${esc(car.model)}</span><span>Select ${I('arrow-right', 'sm')}</span></button>`).join('')}</div>` : empty('No matching vehicle found', 'Check the identifier. An administrator can add a missing vehicle record.');
        } catch (requestError) { if (currentRequest === requestId) { results.innerHTML = ''; errorText(lookupError, requestError); } }
        finally { button.disabled = false; }
      };
      results.onclick = event => { const button = event.target.closest('[data-select-vehicle]'); if (button) { const car = found.find(v => Number(v.id) === Number(button.dataset.selectVehicle)); if (car) select(car); } };
      $('#violation-type', form).onchange = event => { const type = category(event.target.value); $('#category-hint', form).textContent = type.penalty ? 'Penalty information: ' + type.penalty : 'Refer to the issuing agency for penalty assessment.'; };
      form.onreset = () => { ++requestId; selected = null; found = []; results.innerHTML = ''; lookupError.textContent = ''; $('#record-error', form).textContent = ''; $('#category-hint', form).textContent = activeTypes.length ? 'Select a category configured by your agency.' : 'An administrator must add an active violation category before recording a citation.'; };
      form.onsubmit = async event => {
        event.preventDefault(); if (submitting || !form.reportValidity()) return;
        const error = $('#record-error', form); error.textContent = '';
        if (!selected) { error.textContent = 'Find and select a vehicle before submitting.'; query.focus(); return; }
        submitting = true; submit.disabled = true;
        try {
          const saved = await EH.api('violation_create', { method: 'POST', body: { vehicleId: selected.id, typeId: Number($('#violation-type', form).value), municipality: $('#municipality', form).value, location: $('#location', form).value.trim(), at: $('#violation-date', form).value.replace('T', ' '), remarks: $('#remarks', form).value.trim() } });
          await EH.reload(); EH.toast((saved.citation || saved.violation?.citation || 'Citation') + ' recorded.'); ctx.go('mine');
        } catch (requestError) { errorText(error, requestError); }
        finally { submitting = false; submit.disabled = !activeTypes.length; }
      };
      if (pendingVehicle) { select(pendingVehicle); pendingVehicle = null; }
    }
  };

  const search = {
    title: 'Vehicle Search',
    render(root, ctx) {
      const restricted = allowed('Vehicle Search', 'search_vehicle'); if (restricted) { root.innerHTML = restricted; return; }
      root.innerHTML = pageHead('Vehicle Search & History', 'Look up a plate number, MV file number, or conduction sticker.') + `<div class="card card-b"><form id="search-form" class="row wrap search-bar-form"><div class="field search-by-field"><label for="search-type">Search by</label><select class="select" id="search-type"><option value="any">Any identifier</option><option value="plate">Plate number</option><option value="mv">MV file number</option><option value="cs">Conduction sticker</option></select></div><div class="field grow"><label for="search-query">Vehicle identifier</label><div class="iwrap">${I('search')}<input class="input" id="search-query" placeholder="Enter a vehicle identifier" autocomplete="off" maxlength="64" required></div></div><button class="btn btn-p search-submit-btn" type="submit">${I('search')} Search</button></form><p class="field-error" id="search-error" role="alert"></p></div><div id="search-result" class="sect" aria-live="polite">${empty('Search vehicle records', 'Enter a permitted identifier to view matching vehicles and your agency history.')}</div>`;
      const form = $('#search-form', root), out = $('#search-result', root), error = $('#search-error', root);
      let matches = [], requestId = 0;
      const run = async () => {
        if (!form.reportValidity()) return;
        const q = $('#search-query', form).value.trim(); if (!q) return;
        const current = ++requestId, button = $('button[type="submit"]', form); button.disabled = true; error.textContent = ''; out.innerHTML = '<div class="card card-b"><p class="muted">Searching vehicle records...</p></div>';
        try {
          const response = await EH.api('vehicle_search', { query: { q, by: $('#search-type', form).value } });
          if (!root.isConnected || current !== requestId) return;
          matches = Array.isArray(response) ? response : [];
          out.innerHTML = matches.length ? matches.map(car => `<article class="card" style="margin-bottom:18px"><div class="card-b"><div class="row between wrap">${EH.plate(car)}${badge(car.reg || 'Registration not specified')}</div><h2 style="font-size:20px;margin-top:18px">${esc(car.make)} ${esc(car.model)}</h2><dl class="kv" style="margin-top:12px"><dt>Vehicle</dt><dd>${esc(car.type)} &middot; ${esc(car.color)}</dd><dt>MV file</dt><dd class="mono">${esc(car.mv)}</dd><dt>Registered owner</dt><dd>${esc(car.ownerName || car.regOwner || 'Not specified')}</dd><dt>Registration expiry</dt><dd>${esc(fmtDate(car.regExpiry))}</dd></dl>${can('create_violation') ? `<button class="btn btn-p" type="button" data-record="${Number(car.id)}" style="margin-top:18px">${I('plus')} Record violation for this vehicle</button>` : ''}</div><div class="card-h"><h3>${esc(me().agency)} violation history (${(car.violations || []).length})</h3></div>${newest(car.violations || []).map(v => `<div class="list-i"><div class="t"><b>${esc(category(v.typeId).name)}</b><small>${esc(v.citation)} &middot; ${esc(fmtDT(v.at))}</small></div>${badge(v.status)}<button class="btn btn-g sm" type="button" data-search-case="${Number(v.id)}">Open</button></div>`).join('') || empty('No agency violations found', 'No recorded violations from your agency match this vehicle.')}</article>`).join('') : `<div class="card card-b">${empty('No matching vehicles found', 'Check the identifier or try a different search field.')}</div>`;
        } catch (requestError) { if (current === requestId) { out.innerHTML = ''; errorText(error, requestError); } }
        finally { button.disabled = false; }
      };
      form.onsubmit = event => { event.preventDefault(); run(); };
      out.onclick = event => {
        const recordButton = event.target.closest('[data-record]');
        if (recordButton) { pendingVehicle = matches.find(car => Number(car.id) === Number(recordButton.dataset.record)); ctx.go('record'); return; }
        const caseButton = event.target.closest('[data-search-case]');
        if (caseButton) details(matches.flatMap(car => car.violations || []).find(v => Number(v.id) === Number(caseButton.dataset.searchCase)), run, matches);
      };
    }
  };

  const cases = { title: 'Case Management', render(root, ctx) { root.innerHTML = pageHead('Case Management', 'Review citations and case statuses within your ' + esc(me().agency) + ' scope.') + '<div id="case-table"></div>'; caseTable($('#case-table', root), records, { refresh: ctx.rerender }); } };
  const mine = { title: 'My Records', render(root, ctx) { root.innerHTML = pageHead('My Records', 'Citations recorded by your personnel account.') + '<div id="my-table"></div>'; caseTable($('#my-table', root), () => records().filter(v => Number(v.byId) === Number(me().id)), { refresh: ctx.rerender }); } };

  const reports = {
    title: 'Reports',
    async render(root) {
      const restricted = allowed('Enforcement Reports', 'view_reports'); if (restricted) { root.innerHTML = restricted; return; }
      root.innerHTML = pageHead('Enforcement Reports', 'Filter ' + esc(me().agency) + ' records, then print or download the displayed report.', `<button class="btn btn-g" id="print-report" disabled>${I('printer')} Print</button><button class="btn btn-p" id="export-report" disabled>${I('download')} Export CSV</button>`) +
        `<div class="card card-b no-print"><form class="grid g3" id="report-filters"><div class="field"><label for="report-from">From</label><input class="input" type="date" id="report-from"></div><div class="field"><label for="report-to">To</label><input class="input" type="date" id="report-to" aria-describedby="report-error"></div><div class="field"><label for="report-type">Violation type</label><select class="select" id="report-type"><option value="">All types</option>${(D().types || []).map(t => `<option value="${esc(t.code)}">${esc(t.name)}</option>`).join('')}</select></div><div class="field"><label for="report-municipality">Municipality</label><select class="select" id="report-municipality"><option value="">All municipalities</option>${municipalities().map(m => `<option>${esc(m)}</option>`).join('')}</select></div><div class="row wrap" style="align-self:end"><button class="btn btn-p" type="submit">Apply filters</button><button class="btn btn-g" type="reset">Reset</button></div></form><p class="field-error" id="report-error" role="alert"></p></div><div id="report-content" class="sect"></div>`;
      const form = $('#report-filters', root), from = $('#report-from', form), to = $('#report-to', form), error = $('#report-error', root), content = $('#report-content', root), print = $('#print-report', root), csv = $('#export-report', root);
      let report = { vehicles: [], violations: [], types: [] }, requestId = 0;
      const validate = () => { const invalid = !!(from.value && to.value && from.value > to.value); to.setCustomValidity(invalid ? 'The end date must be on or after the start date.' : ''); to.setAttribute('aria-invalid', String(invalid)); error.textContent = invalid ? 'The end date must be on or after the start date.' : ''; return !invalid; };
      from.onchange = validate; to.onchange = validate;
      const load = async () => {
        if (!validate() || !form.reportValidity()) return;
        const current = ++requestId, submit = $('button[type="submit"]', form); submit.disabled = true; print.disabled = true; csv.disabled = true; content.innerHTML = '<div class="card card-b"><p class="muted">Loading report...</p></div>'; error.textContent = '';
        try {
          const query = { from: from.value, to: to.value, type: $('#report-type', form).value, municipality: $('#report-municipality', form).value };
          const response = await EH.api('report', { query });
          if (!root.isConnected || current !== requestId) return;
          report = { vehicles: response.vehicles || [], violations: response.violations || [], types: response.types || D().types };
          const all = report.violations, count = key => Object.entries(all.reduce((acc, v) => { const name = key(v); acc[name] = (acc[name] || 0) + 1; return acc; }, {})).map(([name, value]) => ({ label: name, value })).sort((a, b) => b.value - a.value);
          const repeats = Object.values(all.reduce((acc, v) => { acc[v.vehicleId] = (acc[v.vehicleId] || 0) + 1; return acc; }, {})).filter(value => value > 1).length;
          const months = [...new Set(all.map(v => String(v.at).slice(0, 7)))].sort().slice(-12);
          content.innerHTML = `<div class="grid g4">${[['Violations', all.length, 'file'], ['Settled cases', all.filter(v => v.status === 'Settled').length, 'check-circle'], ['Unique vehicles', new Set(all.map(v => v.vehicleId)).size, 'car'], ['Repeat vehicles in range', repeats, 'repeat']].map(([title, value, icon]) => statCard({ label: title, value, icon })).join('')}</div><div class="grid g2 sect"><div class="card"><div class="card-h"><h3>By violation type</h3></div><div class="card-b">${EH.hbars(count(v => category(v.typeId, report.types).name)) || empty('No report data')}</div></div><div class="card"><div class="card-h"><h3>By municipality</h3></div><div class="card-b">${EH.hbars(count(v => v.municipality)) || empty('No report data')}</div></div></div><div class="card sect"><div class="card-h"><h3>Monthly trend</h3><p>Latest 12 months with activity</p></div><div class="card-b">${EH.bars(months.map(month => ({ label: month, value: all.filter(v => String(v.at).startsWith(month)).length })))}</div></div><div id="report-table" class="sect"></div>`;
          caseTable($('#report-table', content), newest(all), { vehicles: report.vehicles, types: report.types, refresh: load });
          print.disabled = !all.length; csv.disabled = !all.length; EH.countUp(content);
        } catch (requestError) { if (current === requestId) { content.innerHTML = ''; errorText(error, requestError); } }
        finally { submit.disabled = false; }
      };
      form.onsubmit = event => { event.preventDefault(); load(); };
      form.onreset = () => { to.setCustomValidity(''); setTimeout(load, 0); };
      print.onclick = () => window.print();
      csv.onclick = () => EH.csv('ehuli-' + me().agency.toLowerCase() + '-report.csv', [['Citation', 'Plate / Sticker', 'Violation', 'Municipality', 'Location', 'Date', 'Agency', 'Status']].concat(newest(report.violations).map(v => [v.citation, label(vehicle(v.vehicleId, report.vehicles)), category(v.typeId, report.types).name, v.municipality, v.location, v.at, v.agency, v.status])));
      await load();
    }
  };

  EH.ready('personnel', () => EH.mount({ role: 'personnel', default: 'dashboard', nav: [
    { section: 'Overview', items: [{ key: 'dashboard', label: 'Dashboard', icon: 'home' }] },
    { section: 'Enforcement', items: [{ key: 'record', label: 'Record Violation', icon: 'plus' }, { key: 'search', label: 'Vehicle Search', icon: 'search' }, { key: 'cases', label: 'Case Management', icon: 'list' }, { key: 'mine', label: 'My Records', icon: 'file' }] },
    { section: 'Insights', items: [{ key: 'reports', label: 'Reports', icon: 'chart' }] }
  ], views: { dashboard, record, search, cases, mine, reports } }));
})();
