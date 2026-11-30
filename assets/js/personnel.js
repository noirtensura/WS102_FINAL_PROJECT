/* eHuli - authenticated LTO / PNP workflows backed by the PHP API. */
(function () {
  const { icon: I, esc, $, $$, pageHead, statCard, empty, badge, fmtDate, fmtDT, fmtPHP, deadlineBadge } = EH;
  const D = () => EH.data;
  const me = () => EH.user;
  const can = key => EH.can(key);
  const records = () => (D().violations || []).filter(v => v.agency === me().agency || v.handledByAgency === me().agency);
  const municipalities = () => D().municipalities || EH.MUNICIPALITIES || [];
  const vehicle = (id, list = D().vehicles) => (list || []).find(v => Number(v.id) === Number(id)) || { id, plate: '', conduction: '', mv: '', make: '', model: '', regOwner: '' };
  const category = (id, list = D().types) => (list || []).find(t => Number(t.id) === Number(id)) || { name: 'Unavailable category', code: '', penalty: '', severity: 'Light', demeritPoints: 1, docs: [], note: '' };
  const label = v => v.plate || v.conduction || v.mv || 'Vehicle';
  const newest = list => [...list].sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const allowed = (title, permission) => can(permission) ? '' : pageHead(title, '') + `<div class="card card-b">${empty('Access restricted', 'Your account does not have permission for this action.')}</div>`;
  const errorText = (host, error, button) => {
    const msg = error && error.message ? error.message : 'The request could not be completed. Please try again.';
    EH.setFeedback(host, 'err', msg);
    if (button) EH.btnState(button, 'err');
    EH.toast(msg, 'err');
  };
  const ordinal = n => { const v = Number(n) || 1; return v === 1 ? '1st' : v === 2 ? '2nd' : v === 3 ? '3rd' : v + 'th'; };
  const tierFine = (type, count) => {
    if (!type) return null;
    if (count <= 1) return type.fineFirst ?? null;
    if (count === 2) return type.fineSecond ?? type.fineFirst ?? null;
    if (count === 3) return type.fineThird ?? type.fineSecond ?? type.fineFirst ?? null;
    return type.fineSubsequent ?? type.fineThird ?? type.fineSecond ?? type.fineFirst ?? null;
  };
  const authorityBadge = () => me().agency === 'LTO'
    ? badge('LTO TOP / e-TOP Authority', 'ok')
    : me().deputized
      ? badge('LTO-Deputized PNP (' + me().deputationNo + ')', 'ok')
      : badge('Municipal TCT / OVR Only (RA 4136 / DILG)', 'info');
  let pendingVehicle = null, pendingSearchQuery = '', pendingCaseStatus = '';

  function details(v, refresh, vehicles = D().vehicles, types = D().types) {
    if (!v) return;
    const car = vehicle(v.vehicleId, vehicles), type = category(v.typeId, types);
    const inScope = v.agency === me().agency || v.handledByAgency === me().agency;
    const editable = can('update_status') && inScope;
    const canHpg = me().agency === 'PNP' && v.agency === 'PNP';
    const transitions = {
      Pending: ['Under Review', 'Contested', 'Settled', 'Dismissed', 'Forwarded'],
      'Under Review': ['Pending', 'Contested', 'Settled', 'Dismissed', 'Forwarded'],
      Contested: ['Under Review', 'Settled', 'Dismissed', 'Forwarded'],
      Forwarded: ['Under Review', 'Contested', 'Settled', 'Dismissed'],
      Settled: ['Under Review'],
      Dismissed: ['Under Review']
    };
    const statusOptions = transitions[v.status] || [], actionLabel = (v.status === 'Settled' || v.status === 'Dismissed') ? 'Reopen case' : 'Update status';
    const openContest = (v.contests || []).find(c => c.status === 'Submitted' || c.status === 'Under Hearing') || null;
    const defaultOffice = (v.handledByAgency === 'LTO' || v.ticketType === 'TOP' || v.ticketType === 'e-TOP')
      ? 'LTO Antique District Office Cashier (San Jose de Buenavista)'
      : `Municipal Treasurer's Office (${v.municipality}, Antique)`;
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
    const contestBlock = (v.contests || []).length
      ? `<div class="card-sub card-b" style="margin-bottom:16px">
          <div class="row between wrap" style="margin-bottom:8px"><h4>Written Contest / Adjudication</h4>${badge(v.contests[0].status)}</div>
          <dl class="kv">
            <dt>Filed by</dt><dd>${esc(v.contests[0].ownerName)} · <span class="mono">${esc(fmtDT(v.contests[0].createdAt))}</span></dd>
            <dt>Grounds</dt><dd><b>${esc(v.contests[0].grounds)}</b></dd>
            <dt>Statement</dt><dd>${esc(v.contests[0].statement)}</dd>
            ${v.contests[0].evidenceSummary ? `<dt>Evidence ref</dt><dd>${esc(v.contests[0].evidenceSummary)}</dd>` : ''}
            ${v.contests[0].resolutionNote ? `<dt>Ruling note</dt><dd>${esc(v.contests[0].resolutionNote)}${v.contests[0].resolutionRef ? ' (Ref: ' + esc(v.contests[0].resolutionRef) + ')' : ''}</dd>` : ''}
          </dl>
          ${openContest && editable ? `<form id="contest-review-form" class="form-grid" style="margin-top:12px">
            <div class="field"><label for="contest-decision">Adjudication decision *</label><select class="select" id="contest-decision" required><option value="">Select ruling</option><option value="Under Hearing">Schedule / Under Hearing</option><option value="Granted">Grant Contest (Dismiss — 0 Fine / 0 Demerits)</option><option value="Denied">Deny Contest (Affirm — Payable)</option></select></div>
            <div class="field"><label for="contest-res-ref">Resolution / Order #</label><input class="input mono" id="contest-res-ref" maxlength="80" placeholder="e.g. LETAS-RES-2026-001"></div>
            <div class="field full"><label for="contest-res-note">Adjudication findings / note *</label><textarea class="textarea" id="contest-res-note" maxlength="2000" required placeholder="Document the adjudication ruling and evidence reviewed"></textarea></div>
            <div class="field-error full" id="contest-review-error" role="alert"></div>
            <div class="full"><button type="submit" class="btn btn-s sm" id="contest-review-submit">${I('check', 'sm')} Record adjudication ruling</button></div>
          </form>` : ''}
        </div>`
      : '';
    const hpgBlock = canHpg
      ? `<div class="card-sub card-b" style="margin-bottom:16px">
          <div class="row between wrap" style="margin-bottom:8px"><h4>PNP-HPG / PHPT Clearance</h4>${badge(v.hpgClearanceStatus || 'Not Required')}</div>
          <p class="hint" style="margin-bottom:10px">Record Antique PHPT clearance before an HPG-flagged or impounded case can be settled at LTO.</p>
          <form id="hpg-clearance-form" class="form-grid">
            <div class="field"><label for="hpg-status">Clearance status *</label><select class="select" id="hpg-status" required><option value="Pending" ${v.hpgClearanceStatus === 'Pending' ? 'selected' : ''}>Pending PHPT Clearance</option><option value="Cleared" ${v.hpgClearanceStatus === 'Cleared' ? 'selected' : ''}>Cleared by Antique PHPT</option></select></div>
            <div class="field"><label for="hpg-ref">PHPT Clearance / MVCC #</label><input class="input mono" id="hpg-ref" maxlength="64" value="${esc(v.hpgClearanceRef || '')}" placeholder="Required when Cleared"></div>
            <div class="field full"><label for="hpg-note">Clearance verification remarks *</label><input class="input" id="hpg-note" maxlength="1000" required placeholder="e.g. Macro-etching and alarm verification cleared by Antique PHPT"></div>
            <div class="field-error full" id="hpg-error" role="alert"></div>
            <div class="full"><button type="submit" class="btn btn-s sm" id="hpg-submit">${I('shield', 'sm')} Update HPG clearance</button></div>
          </form>
        </div>`
      : '';
    EH.modal({ title: 'Citation ' + v.citation, size: 'lg citation-modal',
      html: `<div class="citation-summary"><div class="citation-vehicle">${EH.plate(car)}<div class="citation-summary-copy"><strong class="citation-title">${esc(type.name)}</strong><p>${esc(car.make)} ${esc(car.model)}${car.type ? ' · ' + esc(car.type) : ''}</p><div class="row wrap" style="margin-top:6px;gap:6px">${badge(v.ticketType || 'e-TOP')}${badge(type.severity || 'Light')}${deadlineBadge(v)}${v.hpgClearanceStatus && v.hpgClearanceStatus !== 'Not Required' ? badge('HPG: ' + v.hpgClearanceStatus, v.hpgClearanceStatus === 'Cleared' ? 'ok' : 'bad') : ''}</div></div></div><div class="citation-current"><span>Current status</span>${badge(v.status)}<div class="row wrap no-print" style="margin-top:4px"><button type="button" class="btn btn-g sm" id="copy-citation-btn">${I('copy', 'sm')} Copy #</button><button type="button" class="btn btn-g sm" id="print-citation-btn">${I('printer', 'sm')} Print</button></div></div></div>
        ${EH.caseStepper(v.status)}
        ${v.isOverdue ? `<div class="alert al-bad" style="margin-bottom:14px">${I('alert')}<span><b>Past settlement deadline (${esc(fmtDate(v.settlementDueDate))}):</b> Unsettled past the ${v.ticketType === 'TCT' || v.ticketType === 'OVR' ? 'municipal ordinance' : '15-working-day DOTr/LTO'} window. Subject to LTMS Alarm and 30-day license suspension under JAO 2014-01 / DOTr MC 2026-001.</span></div>` : ''}
        ${v.hpgClearanceStatus === 'Pending' ? `<div class="alert al-warn" style="margin-bottom:14px">${I('shield')}<span><b>PNP-HPG Clearance Pending:</b> Antique PHPT must record clearance before this citation can be marked Settled.</span></div>` : ''}
        ${editable ? `<form id="status-form" class="citation-editor" hidden><div class="citation-section-head"><h4>Update case status</h4><button class="btn btn-g sm" type="button" id="cancel-status-edit">Cancel editing</button></div><p class="hint" id="status-guidance">${(v.status === 'Settled' || v.status === 'Dismissed') ? 'A resolved case can be reopened as Under Review.' : 'Choose a new status and enter the reason or supporting reference.'}</p><div class="citation-editor-fields"><div class="field"><label for="case-status">New status *</label><select class="select" id="case-status" required aria-describedby="status-guidance"><option value="" selected disabled>Choose a new status</option>${statusOptions.map(status => `<option>${esc(status)}</option>`).join('')}</select></div><div class="field"><label for="case-note">Reason / reference *</label><textarea class="textarea" id="case-note" maxlength="2000" required placeholder="Enter the reason or supporting reference"></textarea></div></div>
          <div id="settle-fields" class="form-grid" style="margin-top:12px" hidden>
            <div class="field"><label for="or-number">Official Receipt (OR) #</label><input class="input mono" id="or-number" maxlength="64" value="${esc(v.orNumber || '')}" placeholder="e.g. LTO-OR-2026-00412"></div>
            <div class="field"><label for="or-date">Receipt date</label><input class="input mono" type="date" id="or-date" value="${esc(v.orDate || new Date().toISOString().slice(0, 10))}"></div>
            <div class="field"><label for="collecting-office">Authorized collecting office</label><input class="input" id="collecting-office" maxlength="150" value="${esc(v.collectingOffice || defaultOffice)}"></div>
            <div class="field"><label for="amount-paid">Amount paid (PHP)</label><input class="input mono" type="number" step="0.01" min="0" id="amount-paid" value="${v.amountPaid != null ? esc(v.amountPaid) : (v.assessedFine != null ? esc(v.assessedFine) : '')}" placeholder="0.00"></div>
          </div>
          <div id="dismiss-fields" class="form-grid" style="margin-top:12px" hidden>
            <div class="field full"><label for="resolution-ref">Adjudication / Dismissal Resolution #</label><input class="input mono" id="resolution-ref" maxlength="80" value="${esc(v.resolutionRef || '')}" placeholder="e.g. LETAS-DISM-2026-014"></div>
            <p class="hint full">Marking a case Dismissed exonerates the motorist: PHP 0 fine and 0 RA 10930 demerit points applied.</p>
          </div>
          <div id="forward-fields" class="form-grid" style="margin-top:12px" hidden>
            <div class="field full"><label for="forward-to-agency">Endorse handling agency</label><select class="select" id="forward-to-agency"><option value="${esc(me().agency)}">Keep within ${esc(me().agency)} Adjudication</option><option value="LTO">Endorse to LTO Antique District Office (LETAS)</option></select></div>
          </div>
          <div class="field-error" id="status-error" role="alert"></div></form>` : ''}
        ${contestBlock}
        ${hpgBlock}
        <div class="citation-layout"><section class="citation-information" aria-label="Citation information"><h4>Citation &amp; regulatory details</h4><dl class="kv citation-facts"><dt>Date &amp; time</dt><dd class="mono">${esc(fmtDT(v.at))}</dd><dt>Location</dt><dd>${esc(v.location)}<span class="citation-municipality">${esc(v.municipality)}</span></dd><dt>Issuing / Handling</dt><dd>${EH.agencyTag(v.agency)}${v.handledByAgency && v.handledByAgency !== v.agency ? ' → ' + EH.agencyTag(v.handledByAgency) : ''}</dd><dt>Ticket instrument</dt><dd class="mono">${esc(v.ticketType || 'e-TOP')}${v.externalTicketNo ? ' · #' + esc(v.externalTicketNo) : ''}</dd><dt>Recorded by</dt><dd>${esc(v.officerName || 'Officer record unavailable')}${v.officerDeputation ? ' <small class="muted mono">(' + esc(v.officerDeputation) + ')</small>' : ''}</dd><dt>Apprehended driver</dt><dd>${esc(v.driverName || 'Not specified')}${v.driverLicense ? ' · <span class="mono">' + esc(v.driverLicense) + '</span>' : ''}${v.licenseClassification && v.licenseClassification !== 'Not Specified' ? ' (' + esc(v.licenseClassification) + ')' : ''}</dd><dt>Registered owner</dt><dd>${esc(v.snapshotRegisteredOwner || car.ownerName || car.regOwner || 'Not specified')}</dd><dt>Offense &amp; fine</dt><dd class="mono">${esc(ordinal(v.offenseCount))} offense · ${esc(v.assessedFine != null ? fmtPHP(v.assessedFine) : (type.penalty || 'Refer to issuing agency'))}</dd><dt>RA 10930 Demerits</dt><dd class="mono">${esc(v.demeritPoints || 0)} pt${Number(v.demeritPoints) === 1 ? '' : 's'} (${v.status === 'Dismissed' ? 'Exonerated — 0 applied' : v.demeritApplied ? 'Applied' : 'Pending finality'})</dd><dt>Enforcement action</dt><dd>${esc(v.enforcementAction || 'LTMS Alert Only')}${v.impoundLocation ? ' · ' + esc(v.impoundLocation) : ''}${v.impoundReceiptNo ? ' (Receipt #' + esc(v.impoundReceiptNo) + ')' : ''}</dd><dt>Contest / Settlement due</dt><dd class="mono">${esc(v.contestDueDate ? fmtDate(v.contestDueDate) : '—')} / ${esc(v.settlementDueDate ? fmtDate(v.settlementDueDate) : '—')}</dd>${v.orNumber ? `<dt>Official Receipt</dt><dd class="mono">${esc(v.orNumber)}${v.orDate ? ' · ' + esc(fmtDate(v.orDate)) : ''}${v.amountPaid != null ? ' · ' + esc(fmtPHP(v.amountPaid)) : ''}${v.collectingOffice ? '<br><small class="muted">' + esc(v.collectingOffice) + '</small>' : ''}</dd>` : ''}${v.resolutionRef ? `<dt>Resolution ref</dt><dd class="mono">${esc(v.resolutionRef)}</dd>` : ''}</dl><div class="citation-notes"><h4>Remarks</h4><p>${esc(v.remarks || 'No additional remarks.')}</p></div></section>
        <section class="citation-history" aria-label="Status history"><h4>Status history</h4><div class="tl">${[...(v.history || [])].reverse().map(h => `<div class="tl-i ${h.status === 'Settled' || h.status === 'Dismissed' ? 'ok' : h.status === 'Contested' ? 'bad' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}${h.by ? '<br>By ' + esc(h.by) : ''}</small><p>${esc(h.note || '')}</p></div>`).join('') || '<p class="muted">No status history is available.</p>'}</div>${!editable ? '<p class="hint citation-readonly">Your account has read-only access to this citation.</p>' : ''}</section></div>`,
      buttons: [{ label: 'Close' }, ...(editable ? [{ label: actionLabel, cls: 'btn-p', icon: 'edit', onClick(close, ov) { const form = $('#status-form', ov); if (form.hidden) setEditing(ov, true); else form.requestSubmit(); return false; } }] : [])],
      onMount(ov, close) {
        const copyBtn = $('#copy-citation-btn', ov);
        if (copyBtn) copyBtn.onclick = () => EH.copy(v.citation, 'Citation number');
        const printBtn = $('#print-citation-btn', ov);
        if (printBtn) printBtn.onclick = () => { EH.toast('Opening print dialog...', 'info'); window.print(); };
        const contestForm = $('#contest-review-form', ov);
        if (contestForm && openContest) {
          contestForm.onsubmit = async event => {
            event.preventDefault();
            if (!EH.checkForm(contestForm)) return;
            const btn = $('#contest-review-submit', contestForm), errEl = $('#contest-review-error', contestForm);
            btn.disabled = true; btn.setAttribute('aria-busy', 'true'); errEl.innerHTML = '';
            try {
              await EH.api('contest_review', { method: 'POST', body: { contestId: openContest.id, decision: $('#contest-decision', contestForm).value, resolutionRef: $('#contest-res-ref', contestForm).value.trim(), resolutionNote: $('#contest-res-note', contestForm).value.trim() } });
              await EH.reload(); close();
              EH.toast('Contest ruling recorded.', 'ok');
              if (refresh) await refresh();
            } catch (e) { errorText(errEl, e, btn); }
            finally { if (btn.isConnected) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
          };
        }
        const hpgForm = $('#hpg-clearance-form', ov);
        if (hpgForm) {
          hpgForm.onsubmit = async event => {
            event.preventDefault();
            if (!EH.checkForm(hpgForm)) return;
            const btn = $('#hpg-submit', hpgForm), errEl = $('#hpg-error', hpgForm);
            btn.disabled = true; btn.setAttribute('aria-busy', 'true'); errEl.innerHTML = '';
            try {
              await EH.api('hpg_clearance', { method: 'POST', body: { violationId: v.id, clearanceStatus: $('#hpg-status', hpgForm).value, clearanceRef: $('#hpg-ref', hpgForm).value.trim(), note: $('#hpg-note', hpgForm).value.trim() } });
              await EH.reload(); close();
              EH.toast('PNP-HPG clearance updated.', 'ok');
              if (refresh) await refresh();
            } catch (e) { errorText(errEl, e, btn); }
            finally { if (btn.isConnected) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
          };
        }
        const form = $('#status-form', ov);
        if (!form) return;
        const button = $('.modal-f button:last-child', ov);
        button.dataset.statusAction = '';
        const syncFields = () => {
          const st = $('#case-status', form).value;
          $('#settle-fields', form).hidden = st !== 'Settled';
          $('#dismiss-fields', form).hidden = st !== 'Dismissed';
          $('#forward-fields', form).hidden = st !== 'Forwarded' || me().agency !== 'PNP';
        };
        const sync = () => { syncFields(); button.disabled = saving || (!form.hidden && (!$('#case-status', form).value || !$('#case-note', form).value.trim())); };
        form.oninput = sync; form.onchange = sync;
        $('#cancel-status-edit', form).onclick = () => { if (!saving) { form.reset(); syncFields(); setEditing(ov, false); EH.toast('Status edit cancelled.', 'info'); } };
        form.onsubmit = async event => {
          event.preventDefault();
          if (saving || !EH.checkForm(form)) return;
          const error = $('#status-error', form);
          error.innerHTML = '';
          if (!$('#case-note', form).value.trim()) {
            const msg = 'Enter the reason or reference for this change.';
            EH.setFeedback(error, 'err', msg); EH.btnState(button, 'err'); EH.toast(msg, 'err'); return;
          }
          const nextStatus = $('#case-status', form).value;
          const payload = { id: v.id, status: nextStatus, note: $('#case-note', form).value.trim() };
          if (nextStatus === 'Settled') {
            const orNo = $('#or-number', form).value.trim();
            const orDt = $('#or-date', form).value;
            const office = $('#collecting-office', form).value.trim();
            const amt = $('#amount-paid', form).value.trim();
            if (orNo) payload.orNumber = orNo;
            if (orDt) payload.orDate = orDt;
            if (office) payload.collectingOffice = office;
            if (amt !== '') payload.amountPaid = amt;
          } else if (nextStatus === 'Dismissed') {
            const ref = $('#resolution-ref', form).value.trim();
            if (ref) payload.resolutionRef = ref;
          } else if (nextStatus === 'Forwarded' && me().agency === 'PNP') {
            payload.forwardToAgency = $('#forward-to-agency', form).value;
          }
          saving = true; button.disabled = true; button.setAttribute('aria-busy', 'true'); button.textContent = 'Saving…';
          try {
            const result = await EH.api('violation_status', { method: 'POST', body: payload });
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
      text: v => `${v.citation} ${v.ticketType || ''} ${v.externalTicketNo || ''} ${v.driverName || ''} ${label(vehicle(v.vehicleId, cars))} ${category(v.typeId, types).name} ${v.location} ${v.municipality}`,
      placeholder: 'Search citation, ticket, driver, vehicle or location', empty: 'No violations found', emptyHint: 'Recorded violations in your agency scope will appear here.',
      filters: [{ label: 'Status', options: EH.STATUSES, match: (v, status) => v.status === status }, { label: 'Ticket', options: ['e-TOP', 'TOP', 'TCT', 'OVR'], match: (v, t) => v.ticketType === t }, { label: 'Municipality', options: municipalities(), match: (v, name) => v.municipality === name }],
      columns: [
        { label: 'Citation', sort: v => v.citation, render: v => `<b class="mono">${esc(v.citation)}</b><br><small class="muted">${esc(v.ticketType || 'e-TOP')}${v.agency !== me().agency ? ' · From ' + esc(v.agency) : ''}</small>` },
        { label: 'Vehicle', sort: v => label(vehicle(v.vehicleId, cars)), render: v => EH.plate(vehicle(v.vehicleId, cars), true) },
        { label: 'Violation', sort: v => category(v.typeId, types).name, render: v => `${esc(category(v.typeId, types).name)}${v.assessedFine != null ? '<br><small class="muted mono">' + esc(ordinal(v.offenseCount)) + ' · ' + esc(fmtPHP(v.assessedFine)) + '</small>' : ''}` },
        { label: 'Location', sort: v => v.municipality, render: v => `${esc(v.municipality)}<br><small class="muted">${esc(v.location)}</small>` },
        { label: 'Date / Due', sort: v => v.at, render: v => `<span class="mono">${esc(fmtDT(v.at))}</span>${deadlineBadge(v) ? '<br>' + deadlineBadge(v) : ''}` },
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
    const settled = all.filter(v => v.status === 'Settled' || v.status === 'Dismissed').length;
    const pending = all.filter(v => v.status === 'Pending').length;
    const review = all.filter(v => v.status === 'Under Review' || v.status === 'Contested' || v.status === 'Forwarded').length;
    const byTown = Object.entries(all.reduce((acc, v) => {
      const m = v.municipality || 'Antique';
      acc[m] = (acc[m] || 0) + 1;
      return acc;
    }, {})).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, compact ? 3 : 5);
    return `<div class="card agency-summary-card"><div class="card-h"><div><h3>Agency Case Summary</h3><p>${esc(me().agency)} handling scope by municipality</p></div>${EH.agencyTag(me().agency)}</div><div class="card-b"><div class="agency-pills"><span class="badge b-ok"><b data-count="${settled}">${settled}</b>&nbsp;Resolved</span><span class="badge b-warn"><b data-count="${pending}">${pending}</b>&nbsp;Pending</span><span class="badge b-info"><b data-count="${review}">${review}</b>&nbsp;Active</span></div>${byTown.length ? `<div class="agency-bars">${EH.hbars(byTown)}</div>` : '<p class="hint" style="margin-top:12px">Municipality totals appear once citations are recorded.</p>'}</div></div>`;
  };

  const personnelOnboardingConfig = () => {
    const isPnp = me().agency === 'PNP';
    const trackKey = isPnp ? 'pnp' : 'lto';
    const hasRecorded = () => records().some(v => Number(v.byId) === Number(me().id));
    if (isPnp) {
      return {
        trackKey,
        title: 'PNP Personnel Getting Started',
        bannerTitle: 'Complete your PNP Personnel setup',
        subtitle: 'Confirm your RA 4136 / DILG ticketing scope, vehicle lookup workflow, and Antique PHPT clearance steps',
        publicHref: 'onboarding.php?role=pnp',
        badgesHtml: `${EH.agencyTag('PNP')}${authorityBadge()}`,
        checklistHint: 'Essential enforcement steps for PNP Antique and HPG officers',
        tipsHint: 'PNP Antique ticketing and clearance scope',
        steps: [
          {
            id: 'profile_security',
            title: 'Verify badge ID, unit, and security details',
            summary: `Confirm your badge ID${me().pnpUnit ? ` (${me().pnpUnit})` : ''} and keep your account password current.`,
            autoDone: () => Boolean(me().email && me().badgeId),
            cta: 'Profile & Security',
            href: '#/profile'
          },
          {
            id: 'pnp_authority',
            title: 'Confirm RA 4136 / DILG ticketing authority',
            summary: me().deputized
              ? `Your account holds active LTO Deputation (${me().deputationNo}), authorizing municipal TCT/OVR and LTO-routed TOP/e-TOP citations.`
              : 'Your account is scoped to municipal TCT and OVR ordinance tickets. Contact an administrator if you hold an LTO Deputation Order.',
            cta: 'Record Violation',
            href: '#/record'
          },
          {
            id: 'vehicle_lookup',
            title: 'Look up a vehicle and inspect alarms',
            summary: 'Search by plate number, MV file number, or conduction sticker to check registration status and repeat violations.',
            cta: 'Vehicle Search',
            href: '#/search'
          },
          {
            id: 'citation_or_hpg',
            title: 'Record a citation or Antique PHPT clearance',
            summary: 'Issue municipal/deputized citations and record PHPT Clearance / MVCC numbers for impounded or HPG-flagged vehicles.',
            autoDone: hasRecorded,
            cta: 'Case Management',
            href: '#/cases'
          },
          {
            id: 'agency_reports',
            title: 'Review PNP reports and CSV exports',
            summary: 'Filter citations by date range, violation type, or municipality and print or export agency reports.',
            cta: 'Reports',
            href: '#/reports'
          }
        ],
        tips: [
          'Under RA 4136 Sec. 29 and DILG rules, non-deputized municipal police issue TCT/OVR only and do not confiscate driver\'s licenses.',
          'Deputized PNP/HPG TOP and e-TOP citations automatically route to LTO Antique LETAS for 15-working-day settlement.',
          'Impounded or HPG-flagged cases require Antique PHPT clearance recorded in Case Management before LTO settlement can complete.'
        ]
      };
    }
    return {
      trackKey,
      title: 'LTO Personnel Getting Started',
      bannerTitle: 'Complete your LTO Personnel setup',
      subtitle: 'Review TOP / e-TOP ticketing, JAO 2014-01 tiered assessments, LETAS contest adjudication, and reporting',
      publicHref: 'onboarding.php?role=lto',
      badgesHtml: `${EH.agencyTag('LTO')}${authorityBadge()}`,
      checklistHint: 'Essential enforcement steps for LTO Antique officers and supervisors',
      tipsHint: 'LTO Antique enforcement and adjudication scope',
      steps: [
        {
          id: 'profile_security',
          title: 'Verify badge ID and contact details',
          summary: 'Confirm your LTO badge identifier, agency email, and strong account password.',
          autoDone: () => Boolean(me().email && me().badgeId),
          cta: 'Profile & Security',
          href: '#/profile'
        },
        {
          id: 'lto_authority',
          title: 'Review TOP / e-TOP and DOTr MC 2026-001 rules',
          summary: 'Citations automatically apply the 15-working-day holiday-aware settlement window and JAO 2014-01 tiered fine schedule.',
          cta: 'Record Violation',
          href: '#/record'
        },
        {
          id: 'vehicle_lookup',
          title: 'Run a vehicle history lookup',
          summary: 'Search plate, MV file, or conduction sticker to review prior LTO records, open alarms, and RA 10930 demerit standing.',
          cta: 'Vehicle Search',
          href: '#/search'
        },
        {
          id: 'first_citation',
          title: 'Record citations, contests, and OR settlements',
          summary: 'Issue TOP/e-TOP citations and manage LETAS contest rulings or Official Receipt settlements in Case Management.',
          autoDone: hasRecorded,
          cta: 'Case Management',
          href: '#/cases'
        },
        {
          id: 'agency_reports',
          title: 'Review LTO enforcement reports and CSV export',
          summary: 'Filter LTO enforcement data by period, offense category, or Antique municipality and export CSV summaries.',
          cta: 'Reports',
          href: '#/reports'
        }
      ],
      tips: [
        'Under DOTr MC 2026-001, routine on-the-spot confiscation uses LTMS Alert tagging rather than physical license confiscation.',
        'Marking a citation Dismissed exonerates the motorist with PHP 0 fine and 0 RA 10930 demerit points.',
        'Resolving a verified linked owner\'s citation automatically queues a resolution confirmation email.'
      ]
    };
  };
  const onboarding = EH.createOnboardingView(personnelOnboardingConfig);

  const dashboard = {
    title: 'Dashboard',
    render(root, ctx) {
      const all = records(), repeatIds = Object.entries(all.reduce((counts, v) => { counts[v.vehicleId] = (counts[v.vehicleId] || 0) + 1; return counts; }, {})).filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]);
      const statuses = EH.STATUSES.map((status, i) => ({ label: status, value: all.filter(v => v.status === status).length, color: ['#d9923b', '#4fa3eb', '#dc5a52', '#3fb984', '#2f9e6f', '#8c9099'][i] })).filter(s => s.value > 0 || ['Pending', 'Under Review', 'Settled', 'Forwarded'].includes(s.label));
      const pendingCount = all.filter(v => v.status === 'Pending').length;
      const overdueCount = all.filter(v => v.isOverdue).length;
      const contestedCount = all.filter(v => v.status === 'Contested').length;
      const resolvedCount = all.filter(v => v.status === 'Settled' || v.status === 'Dismissed').length;
      root.innerHTML = `<div class="hero hero-split"><div class="hero-copy"><div class="hero-eyebrow">${EH.agencyTag(me().agency)}${authorityBadge()}</div><h1>${esc(me().agency)} personnel workspace</h1><p>${esc(me().name)} &middot; Record traffic citations, manage LETAS and municipal adjudication, and inspect Antique vehicle histories</p></div><div class="row wrap hero-actions">${can('create_violation') ? `<a class="btn btn-p" href="#/record">${I('plus')} Record violation</a>` : ''}${can('search_vehicle') ? `<a class="btn btn-g" href="#/search">${I('search')} Search vehicle</a>` : ''}</div></div>
        ${EH.onboardingBanner(personnelOnboardingConfig())}
        ${(overdueCount || contestedCount) ? `<div class="alert al-warn sect">${I('alert')}<span>${overdueCount ? `<b>${overdueCount} overdue citation${overdueCount === 1 ? '' : 's'}</b> past settlement deadline (LTMS Alarm / 30-day suspension alert). ` : ''}${contestedCount ? `<b>${contestedCount} contested case${contestedCount === 1 ? '' : 's'}</b> awaiting adjudication review.` : ''}</span></div>` : ''}
        <div class="grid g4 sect">${[
          { label: esc(me().agency) + ' records', value: all.length, tone: 'acc', href: '#/cases', sub: `${resolvedCount} resolved` },
          { label: 'Pending cases', value: pendingCount, tone: 'warn', href: '#/cases', sub: 'Awaiting review or settlement' },
          { label: 'Overdue / Contested', value: overdueCount + contestedCount, tone: (overdueCount + contestedCount) ? 'bad' : 'ok', href: '#/cases', sub: `${overdueCount} overdue · ${contestedCount} contested` },
          { label: 'My records', value: all.filter(v => Number(v.byId) === Number(me().id)).length, tone: 'ok', href: '#/mine', sub: 'Issued by your account' }
        ].map(statCard).join('')}</div>
        <div class="grid g-main sect">${agencySummaryCard(all, false)}
        <div class="card"><div class="card-h"><div><h3>Case status</h3><p>Status breakdown for ${esc(me().agency)}</p></div></div><div class="card-b">${EH.donut(statuses, 'Records')}</div></div></div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><h3>Recent ${esc(me().agency)} records</h3><a class="btn btn-g sm" href="#/cases">View all ${I('arrow-right', 'sm')}</a></div>${newest(all).slice(0, 5).map(v => `<div class="list-i">${EH.plate(vehicle(v.vehicleId), true)}<div class="t"><b>${esc(category(v.typeId).name)}</b><small>${esc(v.ticketType || 'e-TOP')} &middot; ${esc(v.municipality)} &middot; <span class="mono">${esc(fmtDate(v.at))}</span></small></div>${badge(v.status)}<button type="button" class="btn btn-g sm" data-open="${Number(v.id)}">Open</button></div>`).join('') || empty('No records yet', 'Citations recorded by your agency will appear here.')}</div>
        <div class="card"><div class="card-h"><h3>Repeat violations</h3></div>${repeatIds.slice(0, 5).map(([id, count]) => { const car = vehicle(id); return `<div class="list-i">${EH.plate(car, true)}<div class="t"><b>${esc(car.make)} ${esc(car.model)}</b><small>${esc(car.type || '')}${car.reg === 'Expired' ? ' · Registration expired' : ''}</small></div>${badge(count + ' records', 'bad')}${can('search_vehicle') ? `<button type="button" class="btn btn-g sm" data-repeat-lookup="${esc(label(car))}">${I('search', 'sm')} Inspect</button>` : ''}</div>`; }).join('') || empty('No repeat violations found', 'This summary uses the records your agency can access.')}</div></div>`;
      EH.bindOnboardingBanner(root, me().agency === 'PNP' ? 'pnp' : 'lto');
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
      const isLto = me().agency === 'LTO';
      const isDeputized = !!me().deputized;
      const ticketOptions = isLto
        ? [['e-TOP', 'e-TOP — LTO Electronic Temporary Operator\'s Permit (15 working days)'], ['TOP', 'TOP — LTO Physical Temporary Operator\'s Permit (15 working days)']]
        : isDeputized
          ? [['TCT', 'TCT — Municipal Traffic Citation Ticket (Municipal Treasurer)'], ['OVR', 'OVR — Ordinance Violation Receipt (Municipal Treasurer)'], ['e-TOP', 'e-TOP — Deputized PNP/HPG LTO Citation (Routed to LTO LETAS)'], ['TOP', 'TOP — Deputized PNP/HPG LTO Permit (Routed to LTO LETAS)']]
          : [['TCT', 'TCT — Municipal Traffic Citation Ticket (Municipal Treasurer)'], ['OVR', 'OVR — Ordinance Violation Receipt (Municipal Treasurer)']];
      const actionOptions = [
        ['LTMS Alert Only', 'LTMS Alert Only (No Physical License Confiscation — Jan 2026 Policy)'],
        ['Vehicle Impounded', 'Vehicle Impounded (Unregistered / DUI / HPG Hold)'],
        ['Plate Confiscated', 'Plate Confiscated'],
        ...(isDeputized ? [['License Confiscated - Statutory', 'License Confiscated — Statutory Exception (e.g. RA 10586 DUI)']] : [])
      ];
      root.innerHTML = pageHead('Record Violation', 'Select a vehicle, verify driver details, and issue the authorized ticket instrument', `${EH.agencyTag(me().agency)}${authorityBadge()}`) +
        `<form id="record-form" class="grid g-main"><div class="col" style="gap:16px"><div class="card"><div class="card-h"><h3>1. Vehicle Lookup</h3></div><div class="card-b col"><div class="field"><label for="vehicle-id">Plate / MV file / Conduction sticker *</label><div class="row wrap"><input class="input mono grow" id="vehicle-id" placeholder="Plate, MV file, or conduction sticker" autocomplete="off" maxlength="64" required><button class="btn btn-p" type="button" id="lookup-vehicle">${I('search')} Find vehicle</button></div></div><div id="vehicle-results" aria-live="polite"></div><div class="field-error" id="vehicle-error" role="alert"></div></div></div>
        <div class="card"><div class="card-h"><h3>2. Ticket, Driver &amp; Violation Details</h3>${myTown ? `<button type="button" class="btn btn-g sm" id="use-my-town">${I('pin', 'sm')} ${esc(myTown)}</button>` : ''}</div><div class="card-b form-grid">
          <div class="field"><label for="ticket-type">Ticket instrument *</label><select class="select" id="ticket-type" required>${ticketOptions.map(([val, lbl]) => `<option value="${esc(val)}">${esc(lbl)}</option>`).join('')}</select></div>
          <div class="field"><label for="external-ticket">External TOP / TCT serial # (optional)</label><input class="input mono" id="external-ticket" maxlength="40" placeholder="e.g. TOP-06-2026-0142"></div>
          <div class="field full"><label for="violation-type">Violation type *</label><select class="select" id="violation-type" required><option value="">Select violation type</option>${activeTypes.map(t => `<option value="${Number(t.id)}">${esc(t.name)} (${esc(t.code)} · ${esc(t.severity || 'Light')} · ${esc(t.demeritPoints ?? 1)} pt${Number(t.demeritPoints) === 1 ? '' : 's'})</option>`).join('')}</select><span class="hint" id="category-hint">${activeTypes.length ? 'Select a category configured by your agency.' : 'An administrator must add an active violation category before recording a citation.'}</span></div>
          <div class="field"><label for="violation-date">Date &amp; time *</label><input class="input" type="datetime-local" id="violation-date" value="${now}" max="${now}" required></div>
          <div class="field"><label for="municipality">Municipality *</label><select class="select" id="municipality" required><option value="">Select municipality</option>${municipalities().map(m => `<option>${esc(m)}</option>`).join('')}</select></div>
          <div class="field full"><label for="location">Specific location / barangay *</label><input class="input" id="location" maxlength="255" placeholder="Enter street or barangay" required></div>
          <div class="field"><label for="driver-name">Apprehended driver name</label><input class="input" id="driver-name" maxlength="150" placeholder="Driver operating the vehicle (optional)"></div>
          <div class="field"><label for="driver-license">Driver's license number</label><input class="input mono" id="driver-license" maxlength="40" placeholder="e.g. M06-23-914201"></div>
          <div class="field"><label for="license-class">License classification</label><select class="select" id="license-class"><option value="Not Specified">Not Specified</option><option value="Non-Professional">Non-Professional</option><option value="Professional">Professional</option><option value="Student Permit">Student Permit</option><option value="Unlicensed">Unlicensed / No License</option></select></div>
          <div class="field"><label for="enforcement-action">Enforcement action *</label><select class="select" id="enforcement-action" required>${actionOptions.map(([val, lbl]) => `<option value="${esc(val)}">${esc(lbl)}</option>`).join('')}</select></div>
          <div class="field" id="impound-loc-wrap" hidden><label for="impound-location">Impound yard / station</label><input class="input" id="impound-location" maxlength="180" placeholder="e.g. Antique PHPT Compound, San Jose"></div>
          <div class="field" id="impound-rec-wrap" hidden><label for="impound-receipt">Impounding receipt #</label><input class="input mono" id="impound-receipt" maxlength="64" placeholder="e.g. IMP-ANT-2026-009"></div>
          ${!isLto ? `<div class="field full"><label><input type="checkbox" id="hpg-clearance-required"> <span>Require PNP-HPG / Antique PHPT Clearance before LTO settlement</span></label><p class="hint">Enable for impounded vehicles, alarm hits, or technical inspections requiring PHPT clearance.</p></div>` : ''}
          <div class="field full"><label for="remarks">Remarks</label><textarea class="textarea" id="remarks" maxlength="4000" placeholder="Additional details about the violation"></textarea></div>
        </div></div></div>
        <div class="col" style="gap:18px"><div class="card citation-preview-card"><div class="card-h"><div><h3>Citation Preview</h3><p>Live regulatory assessment</p></div>${EH.agencyLogo(me().agency)}</div><div class="card-b col"><div class="preview-plate-box" id="record-plate-box"><span class="mono muted">Assigned citation # on submit</span></div><dl class="kv" id="record-preview"><dt>Vehicle</dt><dd class="muted">Not selected</dd><dt>Ticket type</dt><dd class="mono">${esc(ticketOptions[0][0])}</dd><dt>Violation</dt><dd class="muted">Not selected</dd><dt>Estimated fine</dt><dd class="muted">Select category</dd><dt>Settlement window</dt><dd class="mono">${esc(isLto ? (D().settings?.ltoSettlementDays || 15) : (D().settings?.municipalSettlementDays || 7))} working days</dd><dt>Municipality</dt><dd class="muted">Not selected</dd><dt>Location</dt><dd class="muted">Not entered</dd><dt>Officer</dt><dd>${esc(me().name)} (${esc(me().agency)})</dd></dl><ol class="preview-stepper" aria-label="Initial citation workflow"><li class="ps-step ps-current"><span class="ps-dot">1</span><span>Recorded</span></li><li class="ps-step"><span class="ps-dot">2</span><span>Under Review</span></li><li class="ps-step"><span class="ps-dot">3</span><span>Settled</span></li></ol><div class="field-error" id="record-error" role="alert"></div><button class="btn btn-p block" type="submit" id="submit-record" ${activeTypes.length ? '' : 'disabled'}>${I('check')} Submit violation</button><button class="btn btn-g block" type="reset">Clear form</button></div></div>
        ${agencySummaryCard(all, true)}</div></form>`;
      const form = $('#record-form', root), query = $('#vehicle-id', form), results = $('#vehicle-results', root), lookupError = $('#vehicle-error', root), submit = $('#submit-record', form), preview = $('#record-preview', root), plateBox = $('#record-plate-box', root);
      let selected = null, found = [], requestId = 0, submitting = false;
      const syncImpound = () => {
        const isImp = $('#enforcement-action', form).value === 'Vehicle Impounded';
        $('#impound-loc-wrap', form).hidden = !isImp;
        $('#impound-rec-wrap', form).hidden = !isImp;
      };
      const updatePreview = () => {
        syncImpound();
        if (!preview) return;
        const typeVal = $('#violation-type', form).value;
        const typeObj = typeVal ? category(typeVal) : null;
        const ticketVal = $('#ticket-type', form).value;
        const muniVal = $('#municipality', form).value;
        const locVal = $('#location', form).value.trim();
        const priorSame = selected && typeObj ? (selected.violations || records().filter(v => Number(v.vehicleId) === Number(selected.id))).filter(v => Number(v.typeId) === Number(typeObj.id) && v.status !== 'Dismissed').length : 0;
        const nextOffense = priorSame + 1;
        const estFine = typeObj ? tierFine(typeObj, nextOffense) : null;
        const days = (ticketVal === 'TOP' || ticketVal === 'e-TOP') ? (D().settings?.ltoSettlementDays || 15) : (D().settings?.municipalSettlementDays || 7);
        if (plateBox) {
          plateBox.innerHTML = selected
            ? `${EH.plate(selected)}<div class="preview-plate-meta"><b>${esc(selected.make)} ${esc(selected.model)}</b><small>${esc(me().agency)} Antique &middot; ${esc(ticketVal)} &middot; ${esc(muniVal || 'Select municipality')}</small></div>`
            : `<span class="mono muted">Select a vehicle to preview citation</span>`;
        }
        preview.innerHTML = `<dt>Vehicle</dt><dd>${selected ? `<b class="mono">${esc(label(selected))}</b> (${esc(selected.make)} ${esc(selected.model)})` : '<span class="muted">Not selected</span>'}</dd><dt>Ticket type</dt><dd class="mono">${esc(ticketVal)}${ticketVal === 'TOP' || ticketVal === 'e-TOP' ? ' (LTO LETAS)' : ' (Municipal)'}</dd><dt>Violation</dt><dd>${typeObj ? esc(typeObj.name) : '<span class="muted">Not selected</span>'}</dd><dt>Offense &amp; fine</dt><dd class="mono">${typeObj ? `${esc(ordinal(nextOffense))} · ${esc(estFine != null ? fmtPHP(estFine) : (typeObj.penalty || 'Per schedule'))}` : '<span class="muted">Select category</span>'}</dd><dt>RA 10930 Demerits</dt><dd class="mono">${typeObj ? `${esc(typeObj.demeritPoints ?? 1)} pt${Number(typeObj.demeritPoints) === 1 ? '' : 's'} (${esc(typeObj.severity || 'Light')})` : '<span class="muted">—</span>'}</dd><dt>Settlement window</dt><dd class="mono">${esc(days)} working days</dd><dt>Municipality</dt><dd>${muniVal ? esc(muniVal) : '<span class="muted">Not selected</span>'}</dd><dt>Location</dt><dd>${locVal ? esc(locVal) : '<span class="muted">Not entered</span>'}</dd><dt>Officer</dt><dd>${esc(me().name)} (${esc(me().agency)})</dd>`;
      };
      const select = car => {
        selected = car; query.value = label(car); lookupError.innerHTML = '';
        const priorCount = (car.violations || records().filter(v => Number(v.vehicleId) === Number(car.id))).length;
        results.innerHTML = `<div class="card-sub card-b vehicle-match-box"><div class="row between wrap">${EH.plate(car)}<div class="row wrap">${badge(car.reg === 'Expired' ? 'Registration Expired' : (car.reg || 'Active'), car.reg === 'Expired' ? 'bad' : undefined)}${car.openAlarms ? badge(car.openAlarms + ' Open Alarm' + (car.openAlarms === 1 ? '' : 's'), 'warn') : ''}${priorCount > 1 ? badge('Repeat Offender · ' + priorCount + ' prior', 'bad') : priorCount === 1 ? badge('1 prior record', 'warn') : ''}</div></div>${car.reg === 'Expired' ? `<div class="alert al-bad" style="margin-top:12px">${I('alert', 'sm')}<span>Vehicle registration is marked <b>Expired</b> (JAO 2014-01 unregistered MV rules may apply).</span></div>` : ''}<dl class="kv" style="margin-top:14px"><dt>Vehicle</dt><dd>${esc(car.make)} ${esc(car.model)}${car.type ? ' · ' + esc(car.type) : ''}</dd><dt>MV file</dt><dd class="mono">${esc(car.mv)}</dd><dt>Registered owner</dt><dd>${esc(car.ownerName || car.regOwner || 'Not specified')}</dd><dt>Prior agency records</dt><dd class="mono">${priorCount}</dd></dl><div class="row wrap" style="margin-top:12px">${(car.ownerName || car.regOwner) ? `<button class="btn btn-s sm" type="button" id="use-reg-owner">${I('user', 'sm')} Copy registered owner as driver</button>` : ''}<button class="btn btn-g sm" type="button" id="change-vehicle">Choose a different vehicle</button></div></div>`;
        const copyOwnerBtn = $('#use-reg-owner', results);
        if (copyOwnerBtn) copyOwnerBtn.onclick = () => { $('#driver-name', form).value = car.ownerName || car.regOwner || ''; updatePreview(); EH.toast('Registered owner copied to driver field.', 'info'); };
        $('#change-vehicle', results).onclick = () => { selected = null; results.innerHTML = ''; query.value = ''; query.focus(); updatePreview(); };
        updatePreview();
      };
      query.oninput = () => { selected = null; ++requestId; results.innerHTML = ''; lookupError.innerHTML = ''; updatePreview(); };
      query.onkeydown = event => { if (event.key === 'Enter' && !selected) { event.preventDefault(); $('#lookup-vehicle', form).click(); } };
      const townBtn = $('#use-my-town', root);
      if (townBtn) townBtn.onclick = () => { $('#municipality', form).value = myTown; updatePreview(); EH.toast(`Municipality set to ${myTown}.`, 'info'); };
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
            EH.toast(`Found ${found.length} matching vehicle${found.length === 1 ? '' : 's'}.`, 'ok');
            results.innerHTML = `<div class="col">${found.map(car => `<button class="btn btn-g row between wrap" type="button" data-select-vehicle="${Number(car.id)}">${EH.plate(car, true)}<span>${esc(car.make)} ${esc(car.model)}</span><span>Select ${I('arrow-right', 'sm')}</span></button>`).join('')}</div>`;
          } else {
            EH.toast('No matching vehicle found.', 'warn');
            results.innerHTML = empty('No matching vehicle found', 'Check the identifier. An administrator can add a missing vehicle record.');
          }
        } catch (requestError) { if (currentRequest === requestId) { results.innerHTML = ''; errorText(lookupError, requestError, button); } }
        finally { if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); } }
      };
      results.onclick = event => { const button = event.target.closest('[data-select-vehicle]'); if (button) { const car = found.find(v => Number(v.id) === Number(button.dataset.selectVehicle)); if (car) { select(car); EH.toast(`Selected ${label(car)}.`, 'info'); } } };
      $('#violation-type', form).onchange = event => { const type = category(event.target.value); $('#category-hint', form).textContent = type.penalty ? 'Penalty schedule: ' + type.penalty + (type.accessoryPenalty ? ' · ' + type.accessoryPenalty : '') : 'Refer to the issuing agency for penalty assessment.'; updatePreview(); };
      form.onreset = () => { ++requestId; selected = null; found = []; results.innerHTML = ''; lookupError.innerHTML = ''; $('#record-error', form).innerHTML = ''; $('#category-hint', form).textContent = activeTypes.length ? 'Select a category configured by your agency.' : 'An administrator must add an active violation category before recording a citation.'; setTimeout(updatePreview, 0); EH.toast('Violation form cleared.', 'info'); };
      form.onsubmit = async event => {
        event.preventDefault(); if (submitting || !EH.checkForm(form)) return;
        const error = $('#record-error', form); error.innerHTML = '';
        if (!selected) {
          const msg = 'Find and select a vehicle before submitting.';
          EH.setFeedback(error, 'err', msg); EH.btnState(submit, 'err'); EH.toast(msg, 'err'); query.focus(); return;
        }
        submitting = true; submit.disabled = true; submit.setAttribute('aria-busy', 'true');
        try {
          const body = {
            vehicleId: selected.id,
            typeId: Number($('#violation-type', form).value),
            municipality: $('#municipality', form).value,
            location: $('#location', form).value.trim(),
            at: $('#violation-date', form).value.replace('T', ' '),
            remarks: $('#remarks', form).value.trim(),
            ticketType: $('#ticket-type', form).value,
            externalTicketNo: $('#external-ticket', form).value.trim(),
            driverName: $('#driver-name', form).value.trim(),
            driverLicense: $('#driver-license', form).value.trim(),
            licenseClassification: $('#license-class', form).value,
            enforcementAction: $('#enforcement-action', form).value,
            impoundLocation: $('#impound-location', form).value.trim(),
            impoundReceiptNo: $('#impound-receipt', form).value.trim(),
            hpgClearanceRequired: !!$('#hpg-clearance-required', form)?.checked
          };
          const saved = await EH.api('violation_create', { method: 'POST', body });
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
      root.innerHTML = pageHead('Vehicle Search & History', 'Look up a plate number, MV file number, or conduction sticker') + `<div class="card card-b"><form id="search-form" class="row wrap search-bar-form"><div class="field search-by-field"><label for="search-type">Search by</label><select class="select" id="search-type"><option value="any">Any identifier</option><option value="plate">Plate number</option><option value="mv">MV file number</option><option value="cs">Conduction sticker</option></select></div><div class="field grow"><label for="search-query">Vehicle identifier</label><div class="iwrap">${I('search')}<input class="input mono" id="search-query" placeholder="Plate, MV file, or conduction sticker" autocomplete="off" maxlength="64" required></div></div><button class="btn btn-p search-submit-btn" type="submit">${I('search')} Search</button></form><div class="field-error" id="search-error" role="alert"></div></div><div id="search-result" class="sect" aria-live="polite">${empty('Search vehicle records', 'Enter a permitted identifier to view matching vehicles and your agency history.')}</div>`;
      const form = $('#search-form', root), out = $('#search-result', root), error = $('#search-error', root);
      let matches = [], requestId = 0;
      const run = async () => {
        if (!EH.checkForm(form)) return;
        const q = $('#search-query', form).value.trim(); if (!q) return;
        const current = ++requestId, button = $('button[type="submit"]', form); button.disabled = true; button.setAttribute('aria-busy', 'true'); error.innerHTML = ''; out.innerHTML = '<div class="card card-b"><p class="muted">Searching vehicle records...</p></div>';
        try {
          const response = await EH.api('vehicle_search', { query: { q, by: $('#search-type', form).value } });
          if (!root.isConnected || current !== requestId) return;
          matches = Array.isArray(response) ? response : [];
          if (matches.length) {
            EH.btnState(button, 'ok', `${matches.length} found`);
            EH.toast(`Found ${matches.length} matching vehicle${matches.length === 1 ? '' : 's'}.`, 'ok');
          } else EH.toast('No matching vehicles found.', 'warn');
          out.innerHTML = matches.length ? matches.map(car => {
            const count = (car.violations || []).length;
            const dem = car.demeritSummary;
            const hist = car.ownershipHistory || [];
            return `<article class="card" style="margin-bottom:18px"><div class="card-b"><div class="row between wrap">${EH.plate(car)}<div class="row wrap">${car.openAlarms ? badge(car.openAlarms + ' Open Alarm' + (car.openAlarms === 1 ? '' : 's'), car.overdueAlarms ? 'bad' : 'warn') : badge('No Open Alarms', 'ok')}${count > 1 ? badge('Repeat offender · ' + count, 'bad') : ''}${badge(car.reg || 'Registration not specified', car.reg === 'Expired' ? 'bad' : undefined)}</div></div>${car.reg === 'Expired' ? `<div class="alert al-bad" style="margin-top:14px">${I('alert', 'sm')}<span>Registration status is <b>Expired</b> (expiry: ${esc(fmtDate(car.regExpiry))}).</span></div>` : ''}<h2 style="font-size:20px;margin-top:18px">${esc(car.make)} ${esc(car.model)}</h2><dl class="kv" style="margin-top:12px"><dt>Vehicle</dt><dd>${esc(car.type)} &middot; ${esc(car.color)}</dd><dt>MV file</dt><dd class="mono">${esc(car.mv)}</dd><dt>Registered owner</dt><dd>${esc(car.ownerName || car.regOwner || 'Not specified')}</dd><dt>Registration expiry</dt><dd class="mono">${esc(fmtDate(car.regExpiry))}</dd>${dem ? `<dt>RA 10930 Demerits</dt><dd class="mono">${esc(dem.appliedPoints)} applied · ${esc(dem.pendingPoints)} pending (${esc(dem.standing)})</dd>` : ''}</dl>${can('create_violation') ? `<button class="btn btn-p" type="button" data-record="${Number(car.id)}" style="margin-top:18px">${I('plus')} Record violation for this vehicle</button>` : ''}</div><div class="card-h"><h3>${esc(me().agency)} handling history (${count})</h3></div>${newest(car.violations || []).map(v => `<div class="list-i"><div class="t"><b>${esc(category(v.typeId).name)}</b><small><span class="mono">${esc(v.citation)}</span> &middot; ${esc(v.ticketType || 'e-TOP')} &middot; <span class="mono">${esc(fmtDT(v.at))}</span></small></div><div class="row wrap">${deadlineBadge(v)}${badge(v.status)}</div><button class="btn btn-g sm" type="button" data-search-case="${Number(v.id)}">Open</button></div>`).join('') || empty('No agency violations found', 'No recorded violations in your agency scope match this vehicle.')}${hist.length ? `<div class="card-h"><h3>Ownership &amp; transfer log (${hist.length})</h3></div><div class="card-b"><div class="tl">${hist.map(h => `<div class="tl-i ok"><b>${esc(h.registeredOwner || 'Unlinked')}</b><small>${esc(fmtDT(h.startedAt))}${h.endedAt ? ' → ' + esc(fmtDT(h.endedAt)) : ' (Current)'}</small><p>${esc(h.transferReason || '')}${h.hpgMvccNo ? ' · HPG MVCC: ' + esc(h.hpgMvccNo) : ''}${h.deedOfSaleRef ? ' · Deed: ' + esc(h.deedOfSaleRef) : ''}</p></div>`).join('')}</div></div>` : ''}</article>`;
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
      root.innerHTML = pageHead('Case Management', 'Review citations, contests, and case statuses within your ' + esc(me().agency) + ' scope', `<button type="button" class="btn btn-g" id="export-cases">${I('download')} Export CSV</button>`) +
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
        EH.csv('ehuli-' + me().agency.toLowerCase() + '-cases.csv', [['Citation', 'Ticket Type', 'Vehicle', 'Driver', 'Violation', 'Offense #', 'Assessed Fine', 'Demerit Pts', 'Municipality', 'Location', 'Date', 'Due Date', 'Status', 'OR Number']].concat(exportRows.map(v => [v.citation, v.ticketType || '', label(vehicle(v.vehicleId)), v.driverName || '', category(v.typeId).name, v.offenseCount || 1, v.assessedFine ?? '', v.demeritPoints ?? 0, v.municipality, v.location, v.at, v.settlementDueDate || '', v.status, v.orNumber || ''])));
        EH.toast(`Exported ${exportRows.length} case${exportRows.length === 1 ? '' : 's'} to CSV.`, 'ok');
      };
    }
  };
  const mine = {
    title: 'My Records',
    render(root, ctx) {
      const myRows = () => records().filter(v => Number(v.byId) === Number(me().id));
      root.innerHTML = pageHead('My Records', 'Citations recorded by your personnel account', `<button type="button" class="btn btn-g" id="export-mine">${I('download')} Export CSV</button>`) + '<div id="my-table"></div>';
      const table = caseTable($('#my-table', root), myRows, { refresh: ctx.rerender });
      $('#export-mine', root).onclick = () => {
        const exportRows = table.rows();
        if (!exportRows.length) { EH.toast('No recorded citations to export.', 'warn'); return; }
        EH.csv('ehuli-my-records.csv', [['Citation', 'Ticket Type', 'Vehicle', 'Driver', 'Violation', 'Municipality', 'Location', 'Date', 'Due Date', 'Status', 'OR Number']].concat(exportRows.map(v => [v.citation, v.ticketType || '', label(vehicle(v.vehicleId)), v.driverName || '', category(v.typeId).name, v.municipality, v.location, v.at, v.settlementDueDate || '', v.status, v.orNumber || ''])));
        EH.toast(`Exported ${exportRows.length} record${exportRows.length === 1 ? '' : 's'} to CSV.`, 'ok');
      };
    }
  };

  const reports = {
    title: 'Reports',
    async render(root) {
      const restricted = allowed('Enforcement Reports', 'view_reports'); if (restricted) { root.innerHTML = restricted; return; }
      root.innerHTML = pageHead('Enforcement Reports', 'Filter ' + esc(me().agency) + ' records, then print or download the displayed report', `<button class="btn btn-g" id="print-report" disabled>${I('printer')} Print</button><button class="btn btn-p" id="export-report" disabled>${I('download')} Export CSV</button>`) +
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
          EH.toast('Report filters reset.', 'info');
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
          content.innerHTML = `<div class="grid g4">${[['Violations', all.length, 'file'], ['Settled / Dismissed', all.filter(v => v.status === 'Settled' || v.status === 'Dismissed').length, 'check-circle'], ['Overdue alarms', all.filter(v => v.isOverdue).length, 'alert'], ['Repeat vehicles in range', repeats, 'repeat']].map(([title, value, icon]) => statCard({ label: title, value, icon })).join('')}</div><div class="grid g2 sect"><div class="card"><div class="card-h"><h3>By violation type</h3></div><div class="card-b">${EH.hbars(count(v => category(v.typeId, report.types).name)) || empty('No report data')}</div></div><div class="card"><div class="card-h"><h3>By municipality</h3></div><div class="card-b">${EH.hbars(count(v => v.municipality)) || empty('No report data')}</div></div></div><div class="card sect"><div class="card-h"><h3>Monthly trend</h3><p>Latest 12 months with activity</p></div><div class="card-b">${EH.bars(months.map(month => ({ label: month, value: all.filter(v => String(v.at).startsWith(month)).length })))}</div></div><div id="report-table" class="sect"></div>`;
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
      form.onreset = () => { to.setCustomValidity(''); $$('[data-range]', root).forEach(b => b.classList.remove('on')); EH.toast('Report filters reset.', 'info'); setTimeout(() => { reportSheet.syncCount(); load(false); }, 0); };
      print.onclick = () => { EH.toast('Opening print dialog...', 'info'); window.print(); };
      csv.onclick = () => {
        if (!report.violations.length) { EH.toast('No report records to export.', 'warn'); return; }
        EH.csv('ehuli-' + me().agency.toLowerCase() + '-report.csv', [['Citation', 'Ticket Type', 'Plate / Sticker', 'Driver', 'Violation', 'Offense #', 'Assessed Fine', 'Demerit Pts', 'Municipality', 'Location', 'Date', 'Due Date', 'Agency', 'Status', 'OR Number']].concat(newest(report.violations).map(v => [v.citation, v.ticketType || '', label(vehicle(v.vehicleId, report.vehicles)), v.driverName || '', category(v.typeId, report.types).name, v.offenseCount || 1, v.assessedFine ?? '', v.demeritPoints ?? 0, v.municipality, v.location, v.at, v.settlementDueDate || '', v.agency, v.status, v.orNumber || ''])));
        EH.toast(`Exported ${report.violations.length} report record${report.violations.length === 1 ? '' : 's'} to CSV.`, 'ok');
      };
      await load(false);
    }
  };

  const personnelNotifications = () => {
    const items = [], all = newest(records());
    const pending = all.filter(v => v.status === 'Pending');
    const contested = all.filter(v => v.status === 'Contested');
    const overdue = all.filter(v => v.isOverdue);
    const underReview = all.filter(v => v.status === 'Under Review');
    const forwarded = all.filter(v => v.status === 'Forwarded');
    const settled = all.filter(v => v.status === 'Settled' || v.status === 'Dismissed');
    const repeats = Object.entries(all.reduce((acc, v) => { acc[v.vehicleId] = (acc[v.vehicleId] || 0) + 1; return acc; }, {})).filter(([, c]) => c > 1);
    if (overdue.length) {
      items.push({
        id: `pers-overdue-${overdue.length}-${overdue[0].id}`,
        title: `${overdue.length} overdue citation alarm${overdue.length === 1 ? '' : 's'}`,
        desc: `Past settlement deadline, including ${overdue[0].citation}. Subject to LTMS Alarm / 30-day license suspension.`,
        time: EH.relTime(overdue[0].at),
        icon: 'alert',
        tone: 'bad',
        category: 'Action needed',
        cta: 'Open cases',
        onClick(ctx) { ctx.go('cases'); }
      });
    }
    if (contested.length) {
      items.push({
        id: `pers-contested-${contested.length}-${contested[0].id}`,
        title: `${contested.length} contested citation${contested.length === 1 ? '' : 's'} for adjudication`,
        desc: `Written protest filed on ${contested[0].citation}. Review evidence and record Grant/Dismiss or Deny ruling.`,
        time: EH.relTime(contested[0].at),
        icon: 'flag',
        tone: 'warn',
        category: 'Action needed',
        cta: 'Review contests',
        onClick(ctx) { pendingCaseStatus = 'Contested'; ctx.go('cases'); }
      });
    }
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
        title: `${settled.length} resolved ${me().agency} citation${settled.length === 1 ? '' : 's'}`,
        desc: `Most recent resolution: ${settled[0].citation} (${category(settled[0].typeId).name}).`,
        time: EH.relTime(settled[0].at),
        icon: 'check-circle',
        tone: 'ok',
        category: 'Updates',
        cta: 'View cases',
        onClick(ctx) { pendingCaseStatus = settled[0].status; ctx.go('cases'); }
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
        { key: 'cases', label: 'Case Management', icon: 'list', hot: true, pill: () => records().filter(v => v.status === 'Pending' || v.status === 'Contested').length },
        { key: 'mine', label: 'My Records', icon: 'file' }
      ] },
      { section: 'Insights', items: [{ key: 'reports', label: 'Reports', icon: 'chart' }] },
      { section: 'Help', items: [{ key: 'onboarding', label: 'Getting Started', icon: 'book' }] }
    ],
    views: { dashboard, record, search, cases, mine, reports, onboarding }
  }));
})();
