/* eHuli - authenticated vehicle owner access to linked records. */
(function () {
  const { icon: I, esc, $, $$, pageHead, statCard, empty, badge, fmtDate, fmtDT, fmtPHP, deadlineBadge } = EH;
  const D = () => EH.data;
  const me = () => EH.user;
  const vehicles = () => (D().vehicles || []).filter(v => Number(v.ownerId) === Number(me().id));
  const records = () => { const ids = new Set(vehicles().map(v => Number(v.id))); return (D().violations || []).filter(v => ids.has(Number(v.vehicleId))).sort((a, b) => String(b.at).localeCompare(String(a.at))); };
  const vehicle = id => vehicles().find(v => Number(v.id) === Number(id));
  const category = id => (D().types || []).find(t => Number(t.id) === Number(id)) || { name: 'Category unavailable', penalty: '', severity: 'Light', demeritPoints: 1, note: '', docs: [] };
  const label = v => v.plate || v.conduction || v.mv || 'Vehicle';
  const isResolved = status => status === 'Settled' || status === 'Dismissed';
  const state = status => badge(status === 'Dismissed' ? 'Dismissed' : status === 'Settled' ? 'Resolved' : status === 'Contested' ? 'Contested' : 'Unsettled', isResolved(status) ? 'ok' : 'warn');
  const ordinal = n => { const v = Number(n) || 1; return v === 1 ? '1st' : v === 2 ? '2nd' : v === 3 ? '3rd' : v + 'th'; };
  let selectedVehicle = '';
  let selectedStatusFilter = '';
  let selectedGuideFilter = null;

  const { municipalities: MUNICIPALITY_COORDS, offices: ANTIQUE_OFFICES } = EH.settlement;

  const regNotice = car => {
    if (car.reg === 'Expired') return { tone: 'bad', text: 'Registration expired' };
    const days = EH.daysUntil(car.regExpiry);
    if (days !== null && days < 0) return { tone: 'bad', text: 'Registration expired' };
    if (days !== null && days <= 30) return { tone: 'warn', text: days === 0 ? 'Expires today' : `Expires in ${days} day${days === 1 ? '' : 's'}` };
    return null;
  };

  function kmBetween(lat1, lng1, lat2, lng2) {
    const toRad = deg => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function nearestMunicipalityName(lat, lng) {
    let best = 'San Jose de Buenavista', bestDist = Infinity;
    Object.entries(MUNICIPALITY_COORDS).forEach(([name, [mLat, mLng]]) => {
      const d = kmBetween(lat, lng, mLat, mLng);
      if (d < bestDist) { bestDist = d; best = name; }
    });
    return { name: best, distance: bestDist };
  }

  function effectiveSettlementAgency(v) {
    if (!v) return 'LTO';
    if (v.ticketType === 'TOP' || v.ticketType === 'e-TOP' || v.handledByAgency === 'LTO') return 'LTO';
    return v.agency || 'LTO';
  }

  function recommendedOfficeForCitation(v) {
    const mun = v.municipality || me().municipality || 'San Jose de Buenavista';
    const coords = MUNICIPALITY_COORDS[mun] || MUNICIPALITY_COORDS['San Jose de Buenavista'];
    if (effectiveSettlementAgency(v) === 'LTO') {
      const ltoOffices = ANTIQUE_OFFICES.filter(o => o.agency === 'LTO')
        .map(o => ({ ...o, distance: kmBetween(coords[0], coords[1], o.lat, o.lng) }))
        .sort((a, b) => a.distance - b.distance);
      return ltoOffices[0] || ANTIQUE_OFFICES[0];
    }
    return ANTIQUE_OFFICES.find(o => o.agency === 'PNP' && o.kind === 'Municipal police inquiry' && o.municipality === mun)
      || ANTIQUE_OFFICES.find(o => o.id === 'pnp-appo')
      || ANTIQUE_OFFICES[0];
  }

  function openContestModal(v, onDone) {
    let sending = false;
    EH.modal({
      title: 'File Written Contest · ' + v.citation,
      size: 'lg',
      html: `<div class="alert al-info" style="margin-bottom:14px">${I('info')}<span><b>RA 10930 &amp; LETAS Notice:</b> File your written protest <b>before paying</b>. Paying a fine is treated as an admission of the violation and records demerit points. Exonerated cases are marked <b>Dismissed</b> with PHP 0 fine and 0 demerit points.</span></div>
        <form id="owner-contest-form" class="form-grid">
          <div class="field full"><label for="oc-grounds">Grounds for contest *</label><select class="select" id="oc-grounds" required><option value="">Select statutory ground</option><option value="Mistaken Identity">Mistaken Identity</option><option value="Incorrect Plate / Vehicle">Incorrect Plate / Vehicle Details</option><option value="Invalid Signage / Enforcer Error">Invalid Signage / Enforcer Procedure Error</option><option value="Already Registered / Valid Document">Already Registered / Valid OR-CR or License</option><option value="Vehicle Sold Prior to Apprehension">Vehicle Sold Prior to Apprehension (Closed Deed of Sale)</option><option value="Other">Other Valid Defense</option></select></div>
          <div class="field full"><label for="oc-statement">Written explanation / defense *</label><textarea class="textarea" id="oc-statement" minlength="10" maxlength="2000" required placeholder="Explain the facts clearly (date, location, circumstances, and why the citation should be reviewed or dismissed)."></textarea></div>
          <div class="field full"><label for="oc-evidence">Supporting evidence reference (optional)</label><input class="input" id="oc-evidence" maxlength="500" placeholder="e.g. Dashcam clip timestamp, renewed LTO OR #, notarized Deed of Sale doc #"></div>
          <p class="hint full">Bring original supporting documents or media if scheduled for an adjudication hearing at ${esc(recommendedOfficeForCitation(v).name)}.</p>
          <div class="field-error full" id="oc-error" role="alert" hidden></div>
        </form>`,
      buttons: [{ label: 'Cancel', cls: 'btn-g' }, { label: 'Submit written contest', cls: 'btn-p', icon: 'check', onClick(close, ov) { $('#owner-contest-form', ov).requestSubmit(); return false; } }],
      onMount(ov, close) {
        const form = $('#owner-contest-form', ov), err = $('#oc-error', ov);
        form.onsubmit = async event => {
          event.preventDefault();
          if (sending || !EH.checkForm(form)) return;
          const btn = $('.modal-f button:last-child', ov);
          sending = true; btn.disabled = true; btn.setAttribute('aria-busy', 'true'); EH.setFeedback(err, '');
          try {
            await EH.api('contest_submit', { method: 'POST', body: { violationId: v.id, grounds: $('#oc-grounds', form).value, statement: $('#oc-statement', form).value.trim(), evidenceSummary: $('#oc-evidence', form).value.trim() } });
            await EH.reload(); close();
            EH.toast('Written contest submitted for adjudication.', 'ok');
            if (onDone) onDone();
          } catch (e) {
            EH.setFeedback(err, 'err', e.message || 'Unable to submit contest.');
            EH.btnState(btn, 'err');
            EH.toast(e.message || 'Unable to submit contest.', 'err');
          } finally { sending = false; if (btn.isConnected) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
        };
      }
    });
  }

  function openClaimVehicleModal(onDone) {
    let sending = false;
    EH.modal({
      title: 'Claim Additional Vehicle',
      size: 'lg',
      html: `<p class="hint" style="margin-bottom:14px">Submit an additional vehicle for administrator verification against your LTO Certificate of Registration (CR) and Official Receipt (OR). Access is granted only after verification (RA 10173).</p>
        <form id="claim-vehicle-form" class="form-grid">
          <div class="field"><label for="cv-type">Vehicle type *</label><select class="select" id="cv-type" required><option value="">Select type</option><option>Motorcycle</option><option>Sedan</option><option>SUV</option><option>Pickup</option><option>MPV</option><option>Van</option><option>Tricycle</option><option>Other</option></select></div>
          <div class="field"><label for="cv-plate">Plate / Conduction number *</label><input class="input mono" id="cv-plate" maxlength="32" style="text-transform:uppercase" required placeholder="e.g. FDX-4821"></div>
          <div class="field"><label for="cv-mv">MV file number *</label><input class="input mono" id="cv-mv" maxlength="64" required placeholder="e.g. 0601-00000942101"></div>
          <div class="field"><label for="cv-make-model">Make and model *</label><input class="input" id="cv-make-model" maxlength="180" required placeholder="e.g. Toyota Vios 1.3 E"></div>
          <div class="field"><label for="cv-deed-ref">Closed Deed of Sale ref (if second-hand)</label><input class="input mono" id="cv-deed-ref" maxlength="80" placeholder="Notarized doc / page / book #"></div>
          <div class="field"><label for="cv-mvcc">PNP-HPG MVCC # (if transferred)</label><input class="input mono" id="cv-mvcc" maxlength="64" placeholder="PNP-HPG Clearance Certificate #"></div>
          <div class="field-error full" id="cv-error" role="alert" hidden></div>
        </form>`,
      buttons: [{ label: 'Cancel', cls: 'btn-g' }, { label: 'Submit vehicle claim', cls: 'btn-p', icon: 'check', onClick(close, ov) { $('#claim-vehicle-form', ov).requestSubmit(); return false; } }],
      onMount(ov, close) {
        const form = $('#claim-vehicle-form', ov), err = $('#cv-error', ov);
        form.onsubmit = async event => {
          event.preventDefault();
          if (sending || !EH.checkForm(form)) return;
          const btn = $('.modal-f button:last-child', ov);
          sending = true; btn.disabled = true; btn.setAttribute('aria-busy', 'true'); EH.setFeedback(err, '');
          try {
            await EH.api('vehicle_request_submit', { method: 'POST', body: { requestType: 'Additional Vehicle', vehicleType: $('#cv-type', form).value, plate: $('#cv-plate', form).value.trim(), mv: $('#cv-mv', form).value.trim(), makeModel: $('#cv-make-model', form).value.trim(), deedOfSaleRef: $('#cv-deed-ref', form).value.trim(), hpgMvccNo: $('#cv-mvcc', form).value.trim() } });
            await EH.reload(); close();
            EH.toast('Vehicle ownership claim submitted for verification.', 'ok');
            if (onDone) onDone();
          } catch (e) {
            EH.setFeedback(err, 'err', e.message || 'Unable to submit vehicle claim.');
            EH.btnState(btn, 'err');
            EH.toast(e.message || 'Unable to submit vehicle claim.', 'err');
          } finally { sending = false; if (btn.isConnected) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
        };
      }
    });
  }

  function openReportSaleModal(car, onDone) {
    let sending = false;
    const today = new Date().toISOString().slice(0, 10);
    EH.modal({
      title: 'Report Sale / Transfer · ' + label(car),
      size: 'lg',
      html: `<div class="alert al-warn" style="margin-bottom:14px">${I('alert')}<span><b>Registered Owner Rule &amp; RA 12209:</b> Under Philippine law, the registered owner on the CR remains liable until LTO transfer is completed. <b>Open Deeds of Sale are prohibited.</b> For motorcycles (RA 12209), sellers must report a sale to LTO within <b>5 working days</b> and buyers must transfer the CR within <b>20 working days</b> after securing a <b>PNP-HPG Motor Vehicle Clearance Certificate (MVCC)</b>.</span></div>
        ${car.openAlarms ? `<div class="alert al-bad" style="margin-bottom:14px">${I('alert')}<span>This vehicle currently has <b>${car.openAlarms} unsettled citation alarm${car.openAlarms === 1 ? '' : 's'}</b>. Settle open LTO/PNP alarms before completing LTO transfer of ownership.</span></div>` : ''}
        <form id="sale-report-form" class="form-grid">
          <div class="field"><label for="sr-date">Date of notarized Deed of Sale *</label><input class="input mono" type="date" id="sr-date" max="${today}" required></div>
          <div class="field"><label for="sr-deed-ref">Closed Deed of Sale doc / notary ref *</label><input class="input mono" id="sr-deed-ref" maxlength="80" required placeholder="e.g. Doc 142, Page 29, Book IV"></div>
          <div class="field"><label for="sr-buyer">Buyer full name *</label><input class="input" id="sr-buyer" maxlength="150" required placeholder="Full legal name of buyer"></div>
          <div class="field"><label for="sr-contact">Buyer contact number / email</label><input class="input" id="sr-contact" maxlength="80" placeholder="Optional contact details"></div>
          <div class="field full"><label for="sr-mvcc">PNP-HPG MVCC # (if already issued)</label><input class="input mono" id="sr-mvcc" maxlength="64" placeholder="Optional PNP-HPG Motor Vehicle Clearance Certificate #"></div>
          <div class="field-error full" id="sr-error" role="alert" hidden></div>
        </form>`,
      buttons: [{ label: 'Cancel', cls: 'btn-g' }, { label: 'Submit sale report', cls: 'btn-p', icon: 'check', onClick(close, ov) { $('#sale-report-form', ov).requestSubmit(); return false; } }],
      onMount(ov, close) {
        const form = $('#sale-report-form', ov), err = $('#sr-error', ov);
        form.onsubmit = async event => {
          event.preventDefault();
          if (sending || !EH.checkForm(form)) return;
          const btn = $('.modal-f button:last-child', ov);
          sending = true; btn.disabled = true; btn.setAttribute('aria-busy', 'true'); EH.setFeedback(err, '');
          try {
            await EH.api('vehicle_request_submit', { method: 'POST', body: { requestType: 'Sale / Transfer Report', vehicleId: car.id, deedOfSaleDate: $('#sr-date', form).value, deedOfSaleRef: $('#sr-deed-ref', form).value.trim(), buyerName: $('#sr-buyer', form).value.trim(), buyerContact: $('#sr-contact', form).value.trim(), hpgMvccNo: $('#sr-mvcc', form).value.trim() } });
            await EH.reload(); close();
            EH.toast('Sale / transfer report submitted for administrator review.', 'ok');
            if (onDone) onDone();
          } catch (e) {
            EH.setFeedback(err, 'err', e.message || 'Unable to submit sale report.');
            EH.btnState(btn, 'err');
            EH.toast(e.message || 'Unable to submit sale report.', 'err');
          } finally { sending = false; if (btn.isConnected) { btn.disabled = false; btn.removeAttribute('aria-busy'); } }
        };
      }
    });
  }

  function detail(id, onChanged) {
    const v = records().find(record => Number(record.id) === Number(id));
    if (!v) return;
    const car = vehicle(v.vehicleId), type = category(v.typeId), resolved = isResolved(v.status), office = recommendedOfficeForCitation(v);
    const hasOpenContest = (v.contests || []).some(c => c.status === 'Submitted' || c.status === 'Under Hearing');
    const canContest = (v.status === 'Pending' || v.status === 'Under Review') && !hasOpenContest;
    const latestContest = (v.contests || [])[0] || null;
    EH.modal({
      title: 'Violation details',
      size: 'lg',
      html: `<div class="row between wrap" style="margin-bottom:14px">${EH.plate(car)}<div class="row wrap">${badge(v.ticketType || 'e-TOP')}${state(v.status)}${badge(v.status)}${deadlineBadge(v)}<button type="button" class="btn btn-g sm no-print" id="owner-copy-citation">${I('copy', 'sm')} Copy #</button><button type="button" class="btn btn-g sm no-print" id="owner-print-citation">${I('printer', 'sm')} Print</button></div></div><h2 style="font-size:22px;margin-bottom:6px">${esc(type.name)}</h2><p class="mono muted" style="margin-bottom:14px">${esc(v.citation)}${v.externalTicketNo ? ' · Ticket #' + esc(v.externalTicketNo) : ''}</p>
      ${EH.caseStepper(v.status)}
      ${v.isOverdue ? `<div class="alert al-bad" style="margin-bottom:14px">${I('alert')}<span><b>Settlement deadline passed (${esc(fmtDate(v.settlementDueDate))}):</b> Under DOTr MC 2026-001 / JAO 2014-01, unsettled citations past 15 working days trigger an LTMS Alarm and automatic 30-day license suspension. Settle promptly at the authorized office.</span></div>` : ''}
      ${v.hpgClearanceStatus === 'Pending' ? `<div class="alert al-warn" style="margin-bottom:14px">${I('shield')}<span><b>PNP-HPG Clearance Required First:</b> Coordinate with the Antique Provincial Highway Patrol Team (PHPT) in San Jose de Buenavista before completing LTO settlement.</span></div>` : ''}
      <div class="grid g2"><div><dl class="kv"><dt>Date &amp; time</dt><dd class="mono">${esc(fmtDT(v.at))}</dd><dt>Location</dt><dd>${esc(v.location)}, ${esc(v.municipality)}</dd><dt>Issuing / Settlement</dt><dd>${EH.agencyTag(v.agency)}${v.handledByAgency && v.handledByAgency !== v.agency ? ' → ' + EH.agencyTag(v.handledByAgency) : ''}</dd><dt>Vehicle</dt><dd>${esc(car.make)} ${esc(car.model)}</dd>${v.driverName ? `<dt>Apprehended driver</dt><dd>${esc(v.driverName)}${v.driverLicense ? ' · <span class="mono">' + esc(v.driverLicense) + '</span>' : ''}</dd>` : ''}<dt>Offense &amp; penalty</dt><dd class="mono">${esc(ordinal(v.offenseCount))} offense · ${esc(v.assessedFine != null ? fmtPHP(v.assessedFine) : (type.penalty || 'Contact the issuing agency for assessment.'))}</dd><dt>RA 10930 Demerits</dt><dd class="mono">${esc(v.demeritPoints || 0)} pt${Number(v.demeritPoints) === 1 ? '' : 's'} (${v.status === 'Dismissed' ? 'Exonerated — 0 pts' : v.demeritApplied ? 'Recorded on license' : 'Pending settlement/ruling'})</dd><dt>Enforcement action</dt><dd>${esc(v.enforcementAction || 'LTMS Alert Only')}${v.impoundLocation ? ' · ' + esc(v.impoundLocation) : ''}${v.impoundReceiptNo ? ' (Receipt #' + esc(v.impoundReceiptNo) + ')' : ''}</dd>${v.settlementDueDate ? `<dt>Contest / Settle due</dt><dd class="mono">${esc(v.contestDueDate ? fmtDate(v.contestDueDate) : '—')} / ${esc(fmtDate(v.settlementDueDate))}</dd>` : ''}${v.orNumber ? `<dt>Official Receipt</dt><dd class="mono">${esc(v.orNumber)}${v.orDate ? ' · ' + esc(fmtDate(v.orDate)) : ''}${v.amountPaid != null ? ' · ' + esc(fmtPHP(v.amountPaid)) : ''}${v.collectingOffice ? '<br><small class="muted">' + esc(v.collectingOffice) + '</small>' : ''}</dd>` : ''}${v.resolutionRef ? `<dt>Adjudication ref</dt><dd class="mono">${esc(v.resolutionRef)}</dd>` : ''}<dt>Remarks</dt><dd>${esc(v.remarks || 'None')}</dd></dl>${latestContest ? `<div class="card-sub card-b" style="margin-top:14px"><div class="row between wrap" style="margin-bottom:6px"><b>Your Written Contest</b>${badge(latestContest.status)}</div><p class="hint"><b>${esc(latestContest.grounds)}:</b> ${esc(latestContest.statement)}</p>${latestContest.resolutionNote ? `<p class="hint" style="margin-top:6px"><b>Ruling:</b> ${esc(latestContest.resolutionNote)}</p>` : ''}</div>` : ''}<div class="divider"></div><h3 style="font-size:16px;margin-bottom:14px">Case progress</h3><div class="tl">${[...(v.history || [])].reverse().map(h => `<div class="tl-i ${isResolved(h.status) ? 'ok' : h.status === 'Contested' ? 'bad' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}</small><p>${esc(h.note || '')}</p></div>`).join('') || '<p class="muted">No status history is available.</p>'}</div></div>
      <div><div class="alert ${resolved ? 'al-ok' : 'al-warn'}">${I(resolved ? 'check-circle' : 'info')}<span>${v.status === 'Dismissed' ? 'This citation was dismissed after adjudication. Zero fine and zero demerit points apply.' : resolved ? 'This citation is marked resolved.' : 'This citation has not been marked resolved. Refer to the settlement office below or file a written contest before paying.'}</span></div><h3 style="font-size:16px;margin:20px 0 12px">Antique settlement inquiry</h3><dl class="kv"><dt>Inquiry office</dt><dd><b>${esc(office.name)}</b></dd><dt>Address</dt><dd>${esc(office.address)}</dd><dt>Payment guidance</dt><dd>${esc(office.payAt)}</dd><dt>Contact &amp; hours</dt><dd>${esc(office.phone || 'Use the contact on your ticket.')} &middot; ${esc(office.hours)}</dd><dt>Directory source</dt><dd><a href="${esc(office.sourceURL)}" target="_blank" rel="noopener noreferrer">${esc(office.sourceTitle)} (${esc(office.sourceDate)})</a></dd></dl><h3 style="font-size:16px;margin:20px 0 12px">Documents &amp; instructions</h3>${(type.docs || []).length ? `<ul class="checklist">${type.docs.map(doc => `<li>${I('check-circle', 'sm')}<span>${esc(doc)}</span></li>`).join('')}</ul>` : '<p class="muted">Confirm the required documents with the issuing agency.</p>'}<p class="hint" style="margin-top:16px">${esc(type.note || 'Use the contact information or office listed on your citation. Keep your official receipts and supporting documents.')}</p><div class="col no-print" style="margin-top:16px;gap:8px"><button type="button" class="btn btn-s block" id="modal-locate-office">${I('pin')} Open in Settlement Guide (${esc(v.municipality)})</button>${canContest ? `<button type="button" class="btn btn-g block" id="owner-contest-btn">${I('flag', 'sm')} File Written Contest (Before Paying)</button>` : ''}</div><div class="alert al-info" style="margin-top:18px">${I('lock')}<span>Official case records can only be updated by authorized personnel.</span></div></div></div>`,
      buttons: [{ label: 'Close', cls: 'btn-p' }],
      onMount(ov, close) {
        const copyBtn = $('#owner-copy-citation', ov);
        if (copyBtn) copyBtn.onclick = () => EH.copy(v.citation, 'Citation number');
        const printBtn = $('#owner-print-citation', ov);
        if (printBtn) printBtn.onclick = () => { EH.toast('Opening print dialog...', 'info'); window.print(); };
        const locateBtn = $('#modal-locate-office', ov);
        if (locateBtn) locateBtn.onclick = () => {
          selectedGuideFilter = { municipality: v.municipality, agency: effectiveSettlementAgency(v), citationId: Number(v.id) };
          close();
          location.hash = '#/guide';
        };
        const contestBtn = $('#owner-contest-btn', ov);
        if (contestBtn) contestBtn.onclick = () => { close(); openContestModal(v, onChanged); };
      }
    });
  }

  const ownerOnboardingConfig = () => ({
    trackKey: 'owner',
    title: 'Vehicle Owner Getting Started',
    bannerTitle: 'Complete your Vehicle Owner setup',
    subtitle: 'Verify your linked vehicles, track deadlines and demerits, and locate Antique settlement offices',
    publicHref: 'onboarding.php?role=owner',
    badgesHtml: `${badge('Vehicle Owner', 'ok')}${badge('RA 10173 · RA 10930 · RA 12209', 'info')}`,
    checklistHint: 'Key steps for verified vehicle owners in Antique Province',
    tipsHint: 'Philippine traffic compliance reminders',
    steps: [
      {
        id: 'verify_account',
        title: 'Confirm verified owner status',
        summary: 'Administrator verification unlocks private access to your linked vehicle records under RA 10173.',
        autoDone: () => me().verification === 'Verified',
        cta: 'View profile',
        href: '#/profile'
      },
      {
        id: 'confirm_contact',
        title: 'Confirm email and mobile number',
        summary: 'Keep your email address current so you receive automated case settlement and dismissal confirmations.',
        autoDone: () => Boolean(me().email && me().phone),
        cta: 'Update contact',
        href: '#/profile'
      },
      {
        id: 'link_vehicle',
        title: 'Check or claim your vehicles',
        summary: 'Confirm your linked vehicles in My Vehicles, submit an additional vehicle claim, or report a sale within 5 working days (RA 12209).',
        autoDone: () => vehicles().length > 0 || (D().myVehicleRequests || []).length > 0,
        cta: 'My Vehicles',
        href: '#/vehicles'
      },
      {
        id: 'review_violations',
        title: 'Review citations and RA 10930 demerits',
        summary: 'Check working-day deadlines and file a written contest before paying if you dispute a citation.',
        cta: 'My Violations',
        href: '#/violations'
      },
      {
        id: 'locate_office',
        title: 'Locate your nearest Antique settlement office',
        summary: 'Use the interactive Antique map and municipality filter to find LTO San Jose, LTO Pandan, PHPT, or municipal offices.',
        cta: 'Settlement Guide',
        href: '#/guide'
      }
    ],
    tips: [
      'eHuli does not collect online payments. Always confirm the official cashier listed on your ticket and keep your Official Receipt (OR).',
      'Under DOTr MC 2026-001, LTO TOP/e-TOP citations carry a 15-working-day settlement window excluding weekends and declared holidays.',
      'Paying a fine admits the violation and records RA 10930 demerit points; file a written contest first if you intend to dispute.'
    ]
  });
  const onboarding = EH.createOnboardingView(ownerOnboardingConfig);

  const overview = {
    title: 'Overview',
    render(root, ctx) {
      const cars = vehicles(), all = records(), unresolved = all.filter(v => !isResolved(v.status)).length;
      const overdue = all.filter(v => v.isOverdue);
      const dem = D().demeritSummary || { appliedPoints: 0, pendingPoints: 0, standing: 'Clean', suspensionThreshold: 10, revocationThreshold: 40 };
      const demTone = dem.appliedPoints >= dem.suspensionThreshold ? 'bad' : dem.appliedPoints >= 3 ? 'warn' : 'ok';
      const expiringCars = cars.map(c => ({ car: c, alert: regNotice(c) })).filter(item => item.alert);
      const featured = all.find(v => !isResolved(v.status)) || all[0] || null;
      const linkedCardsHtml = cars.length
        ? `<div class="col" style="gap:12px">${cars.slice(0, 3).map(car => {
            const history = all.filter(v => Number(v.vehicleId) === Number(car.id));
            const open = history.filter(v => !isResolved(v.status));
            const notice = regNotice(car);
            return `<div class="card-sub card-b owner-veh-mini"><div class="owner-veh-top">${EH.plate(car)}<div class="owner-veh-meta"><b>${esc(car.make)} ${esc(car.model)}</b><small>${esc(car.type || 'Vehicle')}${car.color ? ' · ' + esc(car.color) : ''}</small><div class="row wrap" style="margin-top:6px;gap:6px">${notice ? badge(notice.text, notice.tone) : badge(car.reg || 'Active')}${open.length ? `<span class="badge b-warn">${open.length} Unsettled</span>` : `<span class="badge b-ok">Clear · 0 Alarms</span>`}</div></div></div><div class="row wrap" style="margin-top:12px"><button type="button" class="btn btn-g sm grow" data-ov-history="${Number(car.id)}">${I('list', 'sm')} View History</button>${open.length ? `<button type="button" class="btn btn-p sm" data-ov-settle="${Number(open[0].id)}">${I('pin', 'sm')} Settle</button>` : ''}</div></div>`;
          }).join('')}</div>`
        : empty('No vehicles linked yet', 'Your verified linked vehicles will appear here once linked by an administrator.');
      const featuredHtml = featured
        ? (() => {
            const fCar = vehicle(featured.vehicleId), fType = category(featured.typeId);
            const timeline = [...(featured.history || [])].reverse().slice(0, 3);
            return `<div class="featured-citation"><div class="row between wrap" style="margin-bottom:12px"><div class="row wrap" style="gap:8px"><b class="mono featured-cit-no">${esc(featured.citation)}</b>${EH.agencyTag(featured.agency)}${badge(featured.ticketType || 'e-TOP')}</div><div class="row wrap" style="gap:6px">${deadlineBadge(featured)}${state(featured.status)}</div></div><p class="featured-cit-title">${esc(fType.name)}</p><p class="muted" style="font-size:13px;margin-bottom:14px">${fCar ? esc(label(fCar)) + ' · ' : ''}${esc(featured.municipality)} · ${esc(fmtDT(featured.at))}${featured.assessedFine != null ? ' · ' + esc(fmtPHP(featured.assessedFine)) : ''}</p>${EH.caseStepper(featured.status)}<div class="tl" style="margin-bottom:14px">${timeline.length ? timeline.map(h => `<div class="tl-i ${isResolved(h.status) ? 'ok' : h.status === 'Contested' ? 'bad' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}</small>${h.note ? `<p>${esc(h.note)}</p>` : ''}</div>`).join('') : `<div class="tl-i warn"><b>${esc(featured.status)}</b><small>${esc(fmtDT(featured.at))}</small><p>${esc(featured.location || featured.municipality)}</p></div>`}</div><div class="readonly-strip">${I('lock', 'sm')}<span>Read-only official enforcement record · RA 10173 protected</span></div><div class="row wrap" style="margin-top:14px"><button type="button" class="btn btn-p grow" data-ov-guide="${Number(featured.id)}">${I('pin', 'sm')} Open Settlement Guide</button><button type="button" class="btn btn-g" data-violation="${Number(featured.id)}">Full details</button></div></div>`;
          })()
        : `<div class="alert al-ok" style="margin:0">${I('check-circle')}<span><b>Clean record.</b> No recorded violations are linked to your vehicles.</span></div>`;
      const activeRegCount = cars.filter(c => c.reg !== 'Expired').length;
      root.innerHTML = `<div class="hero hero-split"><div class="hero-copy"><div class="hero-eyebrow">${badge(me().verification === 'Verified' ? 'Verified Owner' : (me().verification || 'Pending'), me().verification === 'Verified' ? 'ok' : 'warn')}${badge(`RA 10930: ${dem.appliedPoints} pt${dem.appliedPoints === 1 ? '' : 's'} (${dem.standing})`, demTone)}</div><h1>${esc(me().name)}</h1><p>Province of Antique vehicle owner portal &middot; Verified vehicle records and settlement guidance</p></div><div class="row wrap hero-actions"><a class="btn btn-p" href="#/vehicles">${I('car')} My vehicles</a><a class="btn btn-g" href="#/guide">${I('pin')} Settlement guide</a></div></div>
        ${EH.onboardingBanner(ownerOnboardingConfig())}
        ${overdue.length ? `<div class="alert al-bad sect">${I('alert')}<span><b>${overdue.length} overdue citation${overdue.length === 1 ? '' : 's'} past settlement deadline:</b> Settle promptly to clear LTMS Alarm / 30-day license suspension risk (DOTr MC 2026-001).</span></div>` : ''}
        ${unresolved ? `<div class="alert al-warn sect">${I('info')}<span>You have <b>${unresolved} unsettled citation${unresolved === 1 ? '' : 's'}</b>. Review citation details to file a contest before paying, or check the <a href="#/guide"><b>Settlement Guide</b></a> for authorized Antique offices.</span></div>` : ''}
        ${expiringCars.length ? `<div class="alert al-bad sect">${I('alert')}<span><b>Vehicle registration reminder:</b> ${expiringCars.map(({ car, alert }) => `${esc(label(car))} (${esc(alert.text.toLowerCase())})`).join(', ')}. Review under <a href="#/vehicles"><b>My Vehicles</b></a>.</span></div>` : ''}
        <div class="grid g4 sect">${[
          { label: 'Linked vehicles', value: cars.length, tone: 'acc', href: '#/vehicles', sub: `${activeRegCount} active registration` },
          { label: 'Unsettled cases', value: unresolved, tone: unresolved ? 'warn' : 'ok', href: '#/violations', sub: overdue.length ? `${overdue.length} overdue` : 'Within settlement period' },
          { label: 'Resolved / Dismissed', value: all.length - unresolved, tone: 'ok', href: '#/violations', sub: `${all.length} total recorded` },
          { label: 'RA 10930 demerit pts', value: dem.appliedPoints, tone: demTone, href: '#/violations', sub: `${dem.pendingPoints} pending · ${dem.suspensionThreshold} pt threshold` }
        ].map(statCard).join('')}</div>
        <div class="grid g2 sect"><div class="card"><div class="card-h"><h3>My Linked Vehicles</h3><a class="btn btn-g sm" href="#/vehicles">All vehicles ${I('arrow-right', 'sm')}</a></div><div class="card-b">${linkedCardsHtml}</div></div>
        <div class="card"><div class="card-h"><h3>Citation Details &amp; Progress</h3><a class="btn btn-g sm" href="#/violations">All violations ${I('arrow-right', 'sm')}</a></div><div class="card-b">${featuredHtml}</div></div></div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><h3>Latest violations</h3><a class="btn btn-g sm" href="#/violations">View all ${I('arrow-right', 'sm')}</a></div>${all.slice(0, 5).map(v => `<div class="list-i">${EH.plate(vehicle(v.vehicleId), true)}<div class="t"><b>${esc(category(v.typeId).name)}</b><small><span class="mono">${esc(v.citation)}</span> &middot; ${esc(v.ticketType || 'e-TOP')} &middot; <span class="mono">${esc(fmtDate(v.at))}</span></small></div>${state(v.status)}<button class="btn btn-g sm" type="button" data-violation="${Number(v.id)}">Details</button></div>`).join('') || empty('No violations recorded', cars.length ? 'No recorded citations are linked to your vehicles.' : 'Your verified linked vehicles and their records will appear here.')}</div>
        <div class="card"><div class="card-h"><h3>My account</h3>${badge(me().verification || 'Pending')}</div><div class="card-b"><div class="ucell" style="margin-bottom:20px"><div class="avatar">${esc(EH.initials(me().name))}</div><div><b>${esc(me().name)}</b><small>${esc(me().username)}</small></div></div><dl class="kv"><dt>Email</dt><dd>${esc(me().email || 'Not provided')}</dd><dt>Contact</dt><dd>${esc(me().phone || 'Not provided')}</dd><dt>License</dt><dd class="mono">${esc(me().license || 'Not provided')}</dd><dt>RA 10930 Standing</dt><dd>${badge(dem.standing, demTone)}</dd></dl><a class="btn btn-g block" href="#/profile" style="margin-top:20px">${I('user')} Profile &amp; security</a></div></div></div>`;
      EH.bindOnboardingBanner(root, 'owner');
      root.onclick = event => {
        const button = event.target.closest('[data-violation]');
        if (button) { detail(button.dataset.violation, ctx.rerender); return; }
        const histBtn = event.target.closest('[data-ov-history]');
        if (histBtn) { selectedVehicle = histBtn.dataset.ovHistory; ctx.go('violations'); return; }
        const settleBtn = event.target.closest('[data-ov-settle], [data-ov-guide]');
        if (settleBtn) {
          const cid = Number(settleBtn.dataset.ovSettle || settleBtn.dataset.ovGuide);
          const v = all.find(r => Number(r.id) === cid);
          if (v) selectedGuideFilter = { municipality: v.municipality, agency: effectiveSettlementAgency(v), citationId: Number(v.id) };
          ctx.go('guide');
        }
      };
    }
  };

  const vehicleView = {
    title: 'My Vehicles',
    render(root, ctx) {
      const cars = vehicles();
      const myReqs = D().myVehicleRequests || [];
      root.innerHTML = pageHead('My Vehicles', 'Verified vehicles linked to your ownership account. Report sales within 5 working days (RA 12209)', `<button type="button" class="btn btn-p" id="claim-vehicle-btn">${I('plus')} Claim additional vehicle</button>`) + (cars.length ? `<div class="grid g2">${cars.map(car => {
        const history = records().filter(v => Number(v.vehicleId) === Number(car.id)), open = history.filter(v => !isResolved(v.status));
        const notice = regNotice(car);
        return `<article class="card card-b"><div class="row between wrap">${EH.plate(car)}<div class="row wrap">${notice ? badge(notice.text, notice.tone) : ''}${badge(car.reg || 'Registration not specified')}${open.length ? badge(open.length + ' Unsettled Alarm' + (open.length === 1 ? '' : 's'), 'warn') : badge('Clear for Renewal / Transfer', 'ok')}</div></div><h2 style="font-size:22px;margin-top:20px">${esc(car.make)} ${esc(car.model)}</h2><p class="muted">${esc(car.type)} &middot; ${esc(car.color)}</p><div class="divider"></div><dl class="kv"><dt>MV file number</dt><dd class="mono">${esc(car.mv || 'Not provided')}</dd><dt>Registration expiry</dt><dd>${esc(fmtDate(car.regExpiry))}</dd><dt>Recorded violations</dt><dd>${history.length}</dd><dt>Unsettled citations</dt><dd>${open.length ? `<b style="color:var(--warn)">${open.length}</b>` : '0'}</dd></dl><div class="row wrap" style="margin-top:20px"><button class="btn btn-s grow" type="button" data-history="${Number(car.id)}">${I('list')} View violation history</button>${open.length ? `<button class="btn btn-g sm" type="button" data-car-guide="${Number(open[0].id)}">${I('pin', 'sm')} Settle</button>` : ''}<button class="btn btn-g sm" type="button" data-report-sale="${Number(car.id)}">${I('repeat', 'sm')} Report Sale / Transfer</button></div></article>`;
      }).join('')}</div>` : `<div class="card card-b">${empty('No vehicles linked yet', 'Submit a vehicle claim or contact the administrator to verify your ownership documents and link your vehicle.')}</div>`) +
      (myReqs.length ? `<div class="card sect"><div class="card-h"><h3>My Vehicle Claims &amp; Sale / Transfer Reports</h3></div><div class="card-b col" style="gap:10px">${myReqs.map(r => `<div class="card-sub card-b"><div class="row between wrap"><div class="row wrap" style="gap:8px">${badge(r.requestType, r.requestType === 'Sale / Transfer Report' ? 'warn' : 'info')}<b class="mono">${esc(r.plate || r.mv)}</b><span>${esc(r.makeModel)}</span></div>${badge(r.status)}</div><p class="hint" style="margin-top:6px">Submitted ${esc(fmtDT(r.created))}${r.buyerName ? ' · Buyer: ' + esc(r.buyerName) : ''}${r.deedOfSaleRef ? ' · Deed: ' + esc(r.deedOfSaleRef) : ''}${r.hpgMvccNo ? ' · HPG MVCC: ' + esc(r.hpgMvccNo) : ''}</p>${r.reviewNote ? `<p class="hint" style="margin-top:4px"><b>Admin review:</b> ${esc(r.reviewNote)}</p>` : ''}</div>`).join('')}</div></div>` : '') +
      `<div class="alert al-info sect">${I('lock')}<span>Your account can view its linked vehicles only (RA 10173 Data Privacy Act). Closed, notarized Deeds of Sale and PNP-HPG MVCC are required for formal LTO transfer of ownership.</span></div>`;
      $('#claim-vehicle-btn', root).onclick = () => openClaimVehicleModal(ctx.rerender);
      root.onclick = event => {
        const button = event.target.closest('[data-history]');
        if (button) { selectedVehicle = button.dataset.history; ctx.go('violations'); return; }
        const guideBtn = event.target.closest('[data-car-guide]');
        if (guideBtn) {
          const v = records().find(r => Number(r.id) === Number(guideBtn.dataset.carGuide));
          if (v) selectedGuideFilter = { municipality: v.municipality, agency: effectiveSettlementAgency(v), citationId: Number(v.id) };
          ctx.go('guide');
          return;
        }
        const saleBtn = event.target.closest('[data-report-sale]');
        if (saleBtn) {
          const car = vehicle(saleBtn.dataset.reportSale);
          if (car) openReportSaleModal(car, ctx.rerender);
        }
      };
    }
  };

  const violations = {
    title: 'My Violations',
    render(root, ctx) {
      const cars = vehicles(), all = records();
      let status = selectedStatusFilter || 'all', carId = selectedVehicle, agency = '', searchQuery = '';
      selectedVehicle = ''; selectedStatusFilter = '';
      root.innerHTML = pageHead('Violation & Case Status', 'Review recorded citations, working-day deadlines, RA 10930 demerits, and contest or settlement options', all.length ? `<button type="button" class="btn btn-g" id="export-owner-violations">${I('download')} Export CSV</button>` : '') +
        `<div class="owner-filter-bar" style="margin-bottom:16px"><div class="tabs" role="group" aria-label="Violation status"><button type="button" class="${status === 'all' ? 'on' : ''}" data-status="all" aria-pressed="${status === 'all'}">All (${all.length})</button><button type="button" class="${status === 'unsettled' ? 'on' : ''}" data-status="unsettled" aria-pressed="${status === 'unsettled'}">Unsettled (${all.filter(v => !isResolved(v.status)).length})</button><button type="button" class="${status === 'resolved' ? 'on' : ''}" data-status="resolved" aria-pressed="${status === 'resolved'}">Resolved (${all.filter(v => isResolved(v.status)).length})</button></div><div class="row wrap owner-filter-inputs"><div class="iwrap owner-vsearch">${I('search')}<input class="input" type="search" id="owner-violation-search" placeholder="Search citation, violation or town" aria-label="Search citations"></div><button type="button" class="filter-sheet-trigger" id="owner-filter-open" aria-expanded="false">${I('filter', 'sm')}<span>Filters</span><span class="filter-count-pill" id="owner-filter-count" hidden>0</span></button><div class="filter-sheet-scrim" id="owner-filter-scrim"></div><div class="filter-sheet-panel" id="owner-filter-panel" aria-label="Violation filters"><div class="filter-sheet-head"><h3>Filter citations</h3><button type="button" class="btn btn-g icon" id="owner-filter-close" aria-label="Close filters">${I('x')}</button></div><div class="filter-sheet-body"><select class="select" id="owner-agency-filter" aria-label="Filter by agency" style="width:auto"><option value="">All agencies</option><option value="LTO">LTO</option><option value="PNP">PNP</option></select><select class="select" id="owner-vehicle-filter" aria-label="Filter by vehicle" style="width:auto"><option value="">All vehicles</option>${cars.map(car => `<option value="${Number(car.id)}" ${Number(carId) === Number(car.id) ? 'selected' : ''}>${esc(label(car))}</option>`).join('')}</select></div><div class="filter-sheet-foot"><button type="button" class="btn btn-g" id="owner-filter-reset">Reset</button><button type="button" class="btn btn-p" id="owner-filter-apply">Apply filters</button></div></div></div></div><div id="owner-violations"></div>`;
      const filtered = () => {
        const q = searchQuery.trim().toLowerCase();
        return all.filter(v => {
          if (carId && Number(v.vehicleId) !== Number(carId)) return false;
          if (agency && v.agency !== agency) return false;
          if (status === 'resolved' && !isResolved(v.status)) return false;
          if (status === 'unsettled' && isResolved(v.status)) return false;
          if (q) {
            const hay = `${v.citation} ${v.ticketType || ''} ${category(v.typeId).name} ${v.municipality} ${v.location} ${v.agency} ${label(vehicle(v.vehicleId))}`.toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });
      };
      const ownerFilterSheet = EH.bindFilterSheet({
        trigger: $('#owner-filter-open', root),
        scrim: $('#owner-filter-scrim', root),
        panel: $('#owner-filter-panel', root),
        closeBtn: $('#owner-filter-close', root),
        applyBtn: $('#owner-filter-apply', root),
        resetBtn: $('#owner-filter-reset', root),
        countEl: $('#owner-filter-count', root),
        getCount: () => (agency ? 1 : 0) + (carId ? 1 : 0),
        onApply: () => { EH.toast('Violation filters applied.', 'info'); },
        onReset: () => {
          agency = ''; carId = '';
          $('#owner-agency-filter', root).value = '';
          $('#owner-vehicle-filter', root).value = '';
          draw();
          EH.toast('Violation filters reset.', 'info');
        }
      });
      const draw = () => {
        ownerFilterSheet.syncCount();
        const list = filtered();
        $('#owner-violations', root).innerHTML = list.length ? `<div class="col" style="gap:14px">${list.map(v => {
          const office = recommendedOfficeForCitation(v);
          const canContest = (v.status === 'Pending' || v.status === 'Under Review') && !(v.contests || []).some(c => c.status === 'Submitted' || c.status === 'Under Hearing');
          return `<article class="card card-b"><div class="row between wrap">${EH.plate(vehicle(v.vehicleId), true)}<div class="row wrap">${EH.agencyTag(v.agency)}${badge(v.ticketType || 'e-TOP')}${deadlineBadge(v)}${state(v.status)}</div></div><h2 style="font-size:18px;margin-top:16px">${esc(category(v.typeId).name)}</h2><p class="muted" style="margin-top:5px"><span class="mono">${esc(v.citation)}</span> &middot; ${esc(v.municipality)} &middot; <span class="mono">${esc(fmtDT(v.at))}</span>${v.assessedFine != null ? ' &middot; <span class="mono">' + esc(fmtPHP(v.assessedFine)) + '</span>' : ''}${v.demeritPoints ? ' &middot; ' + esc(v.demeritPoints) + ' pt' + (Number(v.demeritPoints) === 1 ? '' : 's') : ''}</p><p class="hint" style="margin-top:8px">${I('pin', 'sm')} <b>Settlement inquiry:</b> ${esc(office.name)} (${esc(office.payAt)})</p><div class="row wrap" style="margin-top:16px"><button type="button" class="btn btn-s" data-violation="${Number(v.id)}">View citation ${I('arrow-right', 'sm')}</button>${canContest ? `<button type="button" class="btn btn-g sm" data-contest-citation="${Number(v.id)}">${I('flag', 'sm')} File Contest</button>` : ''}<button type="button" class="btn btn-g sm" data-guide-citation="${Number(v.id)}">${I('pin', 'sm')} Settlement Guide (${esc(v.municipality)})</button></div></article>`;
        }).join('')}</div>` : `<div class="card card-b">${empty('No violations found', all.length ? 'No citations match the selected filters.' : 'There are no recorded citations for your linked vehicles.')}</div>`;
      };
      $$('[data-status]', root).forEach(button => button.onclick = () => { status = button.dataset.status; $$('[data-status]', root).forEach(b => { b.classList.toggle('on', b === button); b.setAttribute('aria-pressed', String(b === button)); }); draw(); });
      $('#owner-vehicle-filter', root).onchange = event => { carId = event.target.value; draw(); };
      $('#owner-agency-filter', root).onchange = event => { agency = event.target.value; draw(); };
      $('#owner-violation-search', root).oninput = EH.debounce(event => { searchQuery = event.target.value; draw(); }, 100);
      const exportBtn = $('#export-owner-violations', root);
      if (exportBtn) exportBtn.onclick = () => {
        const list = filtered();
        if (!list.length) { EH.toast('No matching citations to export.', 'warn'); return; }
        EH.csv('ehuli-my-violations.csv', [['Citation', 'Ticket Type', 'Vehicle', 'Violation', 'Assessed Fine', 'Demerit Pts', 'Agency', 'Municipality', 'Location', 'Date', 'Due Date', 'Status', 'OR Number']].concat(list.map(v => [v.citation, v.ticketType || '', label(vehicle(v.vehicleId)), category(v.typeId).name, v.assessedFine ?? '', v.demeritPoints ?? 0, v.agency, v.municipality, v.location, v.at, v.settlementDueDate || '', v.status, v.orNumber || ''])));
        EH.toast(`Exported ${list.length} citation${list.length === 1 ? '' : 's'} to CSV.`, 'ok');
      };
      $('#owner-violations', root).onclick = event => {
        const button = event.target.closest('[data-violation]');
        if (button) { detail(button.dataset.violation, ctx.rerender); return; }
        const contestBtn = event.target.closest('[data-contest-citation]');
        if (contestBtn) {
          const v = records().find(record => Number(record.id) === Number(contestBtn.dataset.contestCitation));
          if (v) openContestModal(v, ctx.rerender);
          return;
        }
        const guideBtn = event.target.closest('[data-guide-citation]');
        if (guideBtn) {
          const v = records().find(record => Number(record.id) === Number(guideBtn.dataset.guideCitation));
          if (v) selectedGuideFilter = { municipality: v.municipality, agency: effectiveSettlementAgency(v), citationId: Number(v.id) };
          ctx.go('guide');
        }
      };
      draw();
    }
  };

  const guide = {
    title: 'Settlement Guide',
    render(root) {
      const all = records(), unsettled = all.filter(v => !isResolved(v.status));
      const preset = selectedGuideFilter;
      selectedGuideFilter = null;
      const municipalities = (EH.MUNICIPALITIES && EH.MUNICIPALITIES.length ? EH.MUNICIPALITIES : Object.keys(MUNICIPALITY_COORDS)).slice();
      const defaultMunicipality = [preset?.municipality, unsettled[0]?.municipality, me().municipality]
        .find(name => MUNICIPALITY_COORDS[name]) || 'San Jose de Buenavista';

      let nearMunicipality = defaultMunicipality;
      let agencyFilter = (preset && preset.agency) || 'all';
      let radiusFilter = 'all';
      let query = '';
      let activeCitationId = preset && preset.citationId ? Number(preset.citationId) : 0;
      let gpsPoint = null;

      const questions = [
        ['Can I pay through eHuli?', 'eHuli does not collect payments. Ask the issuing office to confirm the authorized cashier or official payment channel for your ticket. Keep the official receipt.'],
        ['Does the nearest office always accept my payment?', 'The directory finds nearby inquiry points. The venue printed on your ticket takes priority. Confirm that the office handles your case before travelling; police stations and LTO branches may refer you to another office.'],
        ['What if I want to contest the citation?', 'File a written contest promptly through your Violations tab or directly with the issuing adjudication office BEFORE paying. Under RA 10930, paying admits the violation and logs demerit points; an exonerated case is marked Dismissed with zero fine and zero demerit points.'],
        ['Can a local officer confiscate my driver\'s license on the spot?', 'Under DOTr MC 2026-001 / LTO MC MVL-2026-4846, routine on-the-spot physical confiscation is suspended in favor of LTMS Alert tagging. Under RA 4136 Sec. 29 and DILG directives, non-deputized municipal police and LGU enforcers cannot confiscate driver\'s licenses.'],
        ['What if I sold my vehicle?', 'Under the Registered Owner Rule and RA 12209, report the sale using a closed, notarized Deed of Sale within 5 working days (for motorcycles) and ensure the buyer secures PNP-HPG Motor Vehicle Clearance (MVCC) and completes LTO transfer within 20 working days.'],
        ['When will a settled citation show as resolved?', 'The status changes after authorized personnel encode your Official Receipt and update the official case record. Keep your receipt or supporting reference if you need to inquire.']
      ];

      const ltoCount = ANTIQUE_OFFICES.filter(o => o.agency === 'LTO').length;
      const pnpCount = ANTIQUE_OFFICES.filter(o => o.agency === 'PNP').length;

      root.innerHTML = pageHead('Settlement Guide', 'Find nearby offices in Antique and follow the settlement process for your ticket') +
        `<div class="steps">${[
          ['Check your ticket', 'Read the ticket type (TOP/e-TOP vs TCT/OVR), issuing unit, settlement venue, working-day deadline, and case status.'],
          ['Confirm the office', 'Search below, then contact the office to confirm it can process your ticket and assess the amount.'],
          ['Settle or contest officially', 'Bring your ticket, valid ID, and OR/CR. File a written contest before paying if disputing, or pay the authorized cashier.'],
          ['Keep the proof', 'Keep your Official Receipt (OR) and confirm any alarm lifting, HPG release, or case-record update with the handling agency.']
        ].map(([title, copy]) => `<div class="card step"><h3>${title}</h3><p>${copy}</p></div>`).join('')}</div>` +

        `<div class="grid g2 sect">
          <div class="card card-b agency-settle-card">
            <div class="row between wrap" style="margin-bottom:10px">${EH.agencyTag('LTO')}<div class="row wrap" style="gap:6px">${badge('TOP / e-TOP', 'warn')}${badge('15 Working Days', 'info')}</div></div>
            <h2 style="font-size:18px;margin-bottom:6px">LTO apprehension cases</h2>
            <p class="muted" style="font-size:13.5px;margin-bottom:12px">Follow this process for an LTO TOP/e-TOP, including one issued by a deputized PNP/HPG officer.</p>
            <ul class="checklist">
              <li>${I('check-circle', 'sm')}<span><b>Confirm the handling office.</b> Contact LTO Antique District Office in Barangay 6, San Jose, or ask Pandan Extension Office in Jinalinan for guidance. Settlement requires an office with LETAS functions; confirm availability for your case.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Clear PNP-HPG alarms first (if applicable).</b> For impounded or HPG-flagged cases, secure clearance from Antique PHPT before LTO settlement.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Pay the authorized collecting officer or cashier.</b> Receive the official receipt to clear the LTMS alert and avoid the automatic 30-day license suspension.</span></li>
            </ul>
            <p class="hint" style="margin-top:14px"><a href="https://lto.gov.ph/wp-content/uploads/2023/09/1-CC2024-SETTLEMENT.pdf" target="_blank" rel="noopener noreferrer">LTO settlement service charter</a></p>
          </div>
          <div class="card card-b agency-settle-card">
            <div class="row between wrap" style="margin-bottom:10px">${EH.agencyTag('PNP')}${badge('Follow the ticket deadline', 'info')}</div>
            <h2 style="font-size:18px;margin-bottom:6px">Municipal ordinance citations</h2>
            <p class="muted" style="font-size:13.5px;margin-bottom:12px">For a local traffic citation (TCT/OVR), use the issuing municipality and instructions printed on the ticket.</p>
            <ul class="checklist">
              <li>${I('check-circle', 'sm')}<span><b>Ask the issuing traffic office or police station</b> to confirm the violation, amount, deadline, and payment counter.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Pay at the designated municipal cashier or authorized channel.</b> If directed to the Municipal Treasurer, bring the ticket and assessment there. A police station listing does not identify a cashier.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Keep the receipt</b> and ask the issuing unit whether proof must be returned to complete the case.</span></li>
            </ul>
            <p class="hint" style="margin-top:14px">A deputized PNP/HPG-issued TOP still requires LTO LETAS settlement. Check the ticket type before choosing a venue.</p>
          </div>
        </div>` +

        `<section class="card card-b sect guide-requirements" aria-labelledby="guide-requirements-heading">
          <h2 id="guide-requirements-heading" style="font-size:18px">Documents &amp; deadlines</h2>
          <p>Bring your original ticket / TOP / e-TOP and identification. For impounded vehicles, bring the impounding receipt and confirm vehicle documents such as OR/CR. A representative may need authorization or a Special Power of Attorney and a copy of the ticket holder's government ID. Ask the office for case-specific requirements.</p>
          <p><b>LTO timing (DOTr MC 2026-001):</b> The January 2026 directive uses <b>15 working days</b> (excluding weekends and declared holidays) for covered traffic fine settlements, suspends routine on-the-spot license confiscation in favor of LTMS Alert tagging, and applies a 30-day suspension if unpaid past deadline. Municipal citations follow their own ticket and ordinance deadlines.</p>
          <p class="hint"><a href="https://lto.gov.ph/news/lto-issues-implementing-guidelines-on-15-day-settlement-period-for-traffic-violation-fines/" target="_blank" rel="noopener noreferrer">LTO 2026 settlement-period guidelines</a>. For a disputed case, file a written contest promptly before paying.</p>
        </section>` +

        `<section class="card sect" id="nearby-settlement-card" aria-labelledby="nearby-heading">
          <div class="card-h">
            <div>
              <h2 id="nearby-heading" style="font-size:18px">Find a nearby office in Antique</h2>
              <p>Search LTO offices and police inquiry points across all 18 municipalities. Confirm the payment venue on your ticket before travelling.</p>
            </div>
            <div class="row wrap">
              <button type="button" class="btn btn-p sm" id="nearby-gps-btn">${I('pin', 'sm')} Use my location</button>
              <button type="button" class="btn btn-g sm" id="nearby-reset-btn">Reset filters</button>
            </div>
          </div>
          <div class="card-b">
            ${unsettled.length ? `<div class="nearby-citation-bar" id="nearby-citation-bar">
              <div class="nearby-citation-label">${I('info', 'sm')}<span><b>Your unsettled citations (${unsettled.length}):</b> Select one to find a relevant inquiry office. The ticket's designated settlement venue takes priority.</span></div>
              <div class="chips">
                ${unsettled.map(c => `<button type="button" class="chip ${Number(activeCitationId) === Number(c.id) ? 'on' : ''}" data-match-citation="${Number(c.id)}" aria-pressed="${Number(activeCitationId) === Number(c.id)}"><span class="mono">${esc(c.citation)}</span> &middot; ${esc(c.agency)}${c.ticketType ? ' (' + esc(c.ticketType) + ')' : ''} &middot; ${esc(c.municipality)}</button>`).join('')}
              </div>
            </div>` : ''}

            <div class="nearby-controls">
              <div class="field">
                <label for="nearby-search">Search office, municipality, or service</label>
                <div class="iwrap">${I('search')}<input class="input" type="search" id="nearby-search" placeholder="e.g. San Jose, Sibalom, Pandan, TOP"></div>
              </div>
              <button type="button" class="filter-sheet-trigger" id="nearby-filter-open" aria-expanded="false">${I('filter', 'sm')}<span>Location &amp; distance filters</span><span class="filter-count-pill" id="nearby-filter-count" hidden>0</span></button>
              <div class="filter-sheet-scrim" id="nearby-filter-scrim"></div>
              <div class="filter-sheet-panel" id="nearby-filter-panel" aria-label="Office location and distance filters">
                <div class="filter-sheet-head"><h3>Filter nearby offices</h3><button type="button" class="btn btn-g icon" id="nearby-filter-close" aria-label="Close filters">${I('x')}</button></div>
                <div class="filter-sheet-body">
                  <div class="field">
                    <label for="nearby-municipality">Near municipality in Antique</label>
                    <select class="select" id="nearby-municipality">
                      <option value="">All of Antique (A–Z)</option>
                      ${municipalities.map(m => `<option value="${esc(m)}" ${m === nearMunicipality ? 'selected' : ''}>Near ${esc(m)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field">
                    <label for="nearby-radius">Approximate area distance</label>
                    <select class="select" id="nearby-radius">
                      <option value="all">Nearest first (All Antique)</option>
                      <option value="15">Within 15 km (Nearby)</option>
                      <option value="35">Within 35 km</option>
                      <option value="same">Same municipality &amp; nearest LTO</option>
                    </select>
                  </div>
                </div>
                <div class="filter-sheet-foot">
                  <button type="button" class="btn btn-g" id="nearby-filter-reset">Reset</button>
                  <button type="button" class="btn btn-p" id="nearby-filter-apply">Apply filters</button>
                </div>
              </div>
            </div>

            <div class="row between wrap" style="margin-top:16px;gap:12px">
              <div class="tabs" role="group" aria-label="Filter offices by issuing agency">
                <button type="button" class="${agencyFilter === 'all' ? 'on' : ''}" data-office-agency="all" aria-pressed="${agencyFilter === 'all'}">All Offices (${ANTIQUE_OFFICES.length})</button>
                <button type="button" class="${agencyFilter === 'LTO' ? 'on' : ''}" data-office-agency="LTO" aria-pressed="${agencyFilter === 'LTO'}">LTO offices (${ltoCount})</button>
                <button type="button" class="${agencyFilter === 'PNP' ? 'on' : ''}" data-office-agency="PNP" aria-pressed="${agencyFilter === 'PNP'}">Police inquiries (${pnpCount})</button>
              </div>
              <span class="hint" id="nearby-count" aria-live="polite"></span>
            </div>

            <div id="nearby-summary" class="nearby-summary-bar" role="status" aria-live="polite"></div>
            <div id="nearby-gps-status" class="action-status" aria-live="polite" style="margin-bottom:14px" hidden></div>
            <p class="hint nearby-distance-note">Distances estimate a straight line to municipality centers, not exact office locations or travel time. Road and ferry routes can differ, especially for Caluya. Directions opens Google Maps for the named office. Your location is used on this page to sort results and is not saved.</p>
            <div class="nearby-explorer">
              <div class="antique-map-panel" role="region" aria-label="Antique Province interactive municipality locator">
                <div class="antique-map-head">
                  <div><b>Antique Province Map</b><small id="antique-map-ref">Select a pin to sort nearest offices</small></div>
                  <span class="badge b-info" id="antique-map-badge">18 Towns</span>
                </div>
                <div class="antique-map-canvas" id="antique-office-map">
                  <svg class="antique-map-svg" viewBox="0 0 420 480" fill="none" aria-hidden="true">
                    <g class="map-grid-lines" stroke="currentColor" stroke-opacity="0.08" stroke-width="1">
                      <line x1="0" y1="96" x2="420" y2="96"/><line x1="0" y1="192" x2="420" y2="192"/>
                      <line x1="0" y1="288" x2="420" y2="288"/><line x1="0" y1="384" x2="420" y2="384"/>
                      <line x1="105" y1="0" x2="105" y2="480"/><line x1="210" y1="0" x2="210" y2="480"/>
                      <line x1="315" y1="0" x2="315" y2="480"/>
                    </g>
                    <!-- Caluya Islands (Northern Antique) -->
                    <path class="map-land" d="M46 46 C62 36, 86 42, 90 56 C94 70, 74 78, 56 72 C42 66, 38 54, 46 46 Z" stroke-width="1.25"/>
                    <circle cx="96" cy="40" r="6" class="map-land" stroke-width="1"/>
                    <!-- Mainland Antique / Western Panay Silhouette -->
                    <path class="map-land" d="M222 86 C236 74, 274 72, 314 88 C338 98, 360 110, 382 128 L398 190 L404 298 L390 398 L334 442 C292 452, 246 446, 232 428 C222 414, 244 396, 246 376 C248 358, 224 352, 232 332 C240 314, 260 304, 268 286 C276 266, 294 252, 292 226 C290 202, 276 184, 286 164 C296 144, 316 132, 312 114 C308 98, 266 104, 238 106 C220 107, 214 94, 222 86 Z" stroke-width="1.25"/>
                    <!-- Antique Coastal Highway Corridor -->
                    <path class="map-highway" d="M237 96 C262 102, 294 102, 319 108 C326 122, 322 142, 301 181 C291 206, 294 246, 305 276 C288 296, 274 309, 250 351 C264 368, 256 392, 241 425" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                  <div class="antique-map-pins" id="antique-map-pins"></div>
                </div>
                <div class="antique-map-legend">
                  <span><i class="ml-dot ml-lto"></i>LTO Office</span>
                  <span><i class="ml-dot ml-pnp"></i>Police Inquiry</span>
                  <span><i class="ml-dot ml-ref"></i>Active Location</span>
                </div>
              </div>
              <div id="nearby-results" class="office-grid" tabindex="0" role="region" aria-label="Nearby Antique office references"></div>
            </div>
          </div>
        </section>` +

        `<section class="card card-b sect guide-sources" aria-labelledby="guide-sources-heading"><h2 id="guide-sources-heading" style="font-size:18px">Official sources</h2><p class="hint">Checked ${esc(EH.settlement.checkedOn)}. Directory publication dates appear on each listing. Confirm current contacts and hours before visiting.</p><ul>${EH.settlement.sources.map(source => `<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.title)}</a></li>`).join('')}</ul></section>` +
        `<div class="card sect"><div class="card-h"><h3>Frequently asked questions</h3></div><div class="card-b">${questions.map(([question, answer]) => `<div class="acc"><button type="button" aria-expanded="false">${question}${I('chevron-down')}</button><div class="ab">${answer}</div></div>`).join('')}</div></div>`;

      const searchInput = $('#nearby-search', root);
      const muniSelect = $('#nearby-municipality', root);
      const radiusSelect = $('#nearby-radius', root);
      const gpsBtn = $('#nearby-gps-btn', root);
      const resetBtn = $('#nearby-reset-btn', root);
      const summaryEl = $('#nearby-summary', root);
      const gpsStatusEl = $('#nearby-gps-status', root);
      const resultsEl = $('#nearby-results', root);
      const countEl = $('#nearby-count', root);
      const mapPinsEl = $('#antique-map-pins', root);
      const mapRefEl = $('#antique-map-ref', root);
      const mapBadgeEl = $('#antique-map-badge', root);
      const nearbySheet = EH.bindFilterSheet({
        trigger: $('#nearby-filter-open', root),
        scrim: $('#nearby-filter-scrim', root),
        panel: $('#nearby-filter-panel', root),
        closeBtn: $('#nearby-filter-close', root),
        applyBtn: $('#nearby-filter-apply', root),
        resetBtn: $('#nearby-filter-reset', root),
        countEl: $('#nearby-filter-count', root),
        getCount: () => (nearMunicipality ? 1 : 0) + (radiusFilter !== 'all' ? 1 : 0),
        onApply: () => { EH.toast('Office filters applied.', 'info'); },
        onReset: () => {
          nearMunicipality = defaultMunicipality;
          muniSelect.value = defaultMunicipality;
          radiusFilter = 'all';
          radiusSelect.value = 'all';
          EH.setFeedback(gpsStatusEl, '');
          drawOffices();
          EH.toast('Office filters reset.', 'info');
        }
      });

      const projectCoords = (lat, lng) => ({
        x: Math.max(8, Math.min(92, ((lng - 121.48) / 0.76) * 84 + 8)),
        y: Math.max(7, Math.min(93, ((12.02 - lat) / 1.66) * 86 + 7))
      });

      const keyLabeledTowns = new Set(['San Jose de Buenavista', 'Pandan', 'Culasi', 'Bugasong', 'Sibalom', 'Caluya', 'Anini-y']);
      const shortTownName = name => name === 'San Jose de Buenavista' ? 'San Jose' : name;

      const drawMap = (refCoords, filtered) => {
        if (!mapPinsEl) return;
        const townOffices = new Map();
        filtered.forEach(o => {
          const list = townOffices.get(o.municipality) || [];
          list.push(o);
          townOffices.set(o.municipality, list);
        });
        const activeTown = refCoords ? refCoords.municipality : '';
        if (mapRefEl) mapRefEl.textContent = refCoords ? `Sorted nearest to ${refCoords.label}` : 'Select a town pin to sort nearest offices';
        if (mapBadgeEl) mapBadgeEl.textContent = `${filtered.length} matching`;

        let html = '';
        if (refCoords) {
          const rp = projectCoords(refCoords.lat, refCoords.lng);
          html += `<span class="map-gps-pulse" style="left:${rp.x.toFixed(1)}%;top:${rp.y.toFixed(1)}%" aria-hidden="true"></span>`;
        }
        Object.entries(MUNICIPALITY_COORDS).forEach(([town, [lat, lng]]) => {
          const pt = projectCoords(lat, lng);
          const list = townOffices.get(town) || [];
          const hasLto = list.some(o => o.agency === 'LTO');
          const hasMatch = list.length > 0;
          const isActive = town === activeTown;
          const showLabel = isActive || hasLto || keyLabeledTowns.has(town);
          const cls = `map-pin ${hasLto ? 'pin-lto' : hasMatch ? 'pin-pnp' : 'pin-dim'} ${isActive ? 'is-active' : ''} ${showLabel ? 'has-lbl' : ''}`;
          const lblPos = (town === 'Caluya' || town === 'Sibalom') ? 'lbl-right' : 'lbl-left';
          html += `<button type="button" class="${cls} ${lblPos}" style="left:${pt.x.toFixed(1)}%;top:${pt.y.toFixed(1)}%" data-map-town="${esc(town)}" aria-label="Sort offices near ${esc(town)}${list.length ? ` (${list.length} matching)` : ''}" title="${esc(town)}${list.length ? ` · ${list.length} office reference${list.length === 1 ? '' : 's'}` : ''}"><span class="map-pin-dot" aria-hidden="true"></span>${showLabel ? `<span class="map-pin-lbl">${esc(shortTownName(town))}</span>` : ''}</button>`;
        });
        mapPinsEl.innerHTML = html;
      };

      const syncAgencyTabs = () => {
        $$('[data-office-agency]', root).forEach(btn => {
          const on = btn.dataset.officeAgency === agencyFilter;
          btn.classList.toggle('on', on);
          btn.setAttribute('aria-pressed', String(on));
        });
      };

      const syncCitationChips = () => {
        $$('[data-match-citation]', root).forEach(btn => {
          const on = Number(btn.dataset.matchCitation) === Number(activeCitationId);
          btn.classList.toggle('on', on);
          btn.setAttribute('aria-pressed', String(on));
        });
      };

      const drawOffices = () => {
        nearbySheet.syncCount();
        let refCoords = null;
        if (nearMunicipality === '__gps__' && gpsPoint) {
          refCoords = { lat: gpsPoint.lat, lng: gpsPoint.lng, label: `your location (near ${gpsPoint.nearestTown})`, municipality: gpsPoint.nearestTown };
        } else if (nearMunicipality && MUNICIPALITY_COORDS[nearMunicipality]) {
          const [lat, lng] = MUNICIPALITY_COORDS[nearMunicipality];
          refCoords = { lat, lng, label: nearMunicipality, municipality: nearMunicipality };
        }
        radiusSelect.disabled = !refCoords;

        const withDist = ANTIQUE_OFFICES.map(office => ({
          ...office,
          distance: refCoords ? kmBetween(refCoords.lat, refCoords.lng, office.lat, office.lng) : null
        }));

        const ltoOffices = withDist.filter(o => o.agency === 'LTO').sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
        const nearestLto = ltoOffices[0] || withDist[0];
        const localPnp = refCoords
          ? withDist.find(o => o.agency === 'PNP' && o.kind === 'Municipal police inquiry' && o.municipality === refCoords.municipality)
          : null;

        const activeCitation = unsettled.find(c => Number(c.id) === Number(activeCitationId)) || null;
        const recommendedIds = new Set();
        if (activeCitation) {
          if (effectiveSettlementAgency(activeCitation) === 'LTO') {
            recommendedIds.add(nearestLto.id);
            if (activeCitation.hpgClearanceStatus === 'Pending') recommendedIds.add('pnp-appo');
          } else {
            const citePnp = withDist.find(o => o.agency === 'PNP' && o.kind === 'Municipal police inquiry' && o.municipality === activeCitation.municipality);
            if (citePnp) recommendedIds.add(citePnp.id);
            if (activeCitation.status === 'Forwarded' || activeCitation.hpgClearanceStatus === 'Pending') recommendedIds.add('pnp-appo');
          }
        } else if (refCoords) {
          if (agencyFilter !== 'PNP') recommendedIds.add(nearestLto.id);
          if (agencyFilter !== 'LTO' && localPnp) recommendedIds.add(localPnp.id);
        }

        const q = query.trim().toLowerCase();
        const filtered = withDist.filter(office => {
          if (agencyFilter !== 'all' && office.agency !== agencyFilter) return false;
          if (refCoords && radiusFilter !== 'all') {
            const isRecommendedLto = office.agency === 'LTO' && office.id === nearestLto.id;
            if (radiusFilter === 'same') {
              if (office.municipality !== refCoords.municipality && !isRecommendedLto) return false;
            } else {
              const maxKm = Number(radiusFilter);
              if (office.distance > maxKm) return false;
            }
          }
          if (q) {
            const haystack = `${office.name} ${office.municipality} ${office.agency} ${office.kind} ${office.address} ${office.payAt} ${office.services} ${office.phone} ${office.altPhone}`.toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });

        filtered.sort((a, b) => {
          if (refCoords) return (a.distance ?? 999) - (b.distance ?? 999);
          return a.name.localeCompare(b.name);
        });

        countEl.textContent = `Showing ${filtered.length} of ${ANTIQUE_OFFICES.length} office references`;
        drawMap(refCoords, filtered);

        if (activeCitation) {
          const targetOffice = recommendedOfficeForCitation(activeCitation);
          summaryEl.innerHTML = `<div class="alert al-info" style="margin:0">${I('pin')}<div><b>Inquiry for ${esc(activeCitation.citation)} (${esc(activeCitation.agency)} &middot; ${esc(activeCitation.municipality)}):</b> Contact <b>${esc(targetOffice.name)}</b> to confirm the handling office and payment venue. ${activeCitation.status === 'Forwarded' ? 'This case is forwarded; follow the referral recorded on the ticket or case history. ' : ''}${activeCitation.hpgClearanceStatus === 'Pending' ? 'PNP-HPG clearance at Antique PHPT is required prior to LTO settlement. ' : ''}If the ticket is an LTO TOP/e-TOP, follow the LTO process above regardless of the officer's agency.</div></div>`;
        } else if (refCoords) {
          summaryEl.innerHTML = `<div class="alert al-info" style="margin:0">${I('pin')}<div>Matching offices are sorted by approximate area distance from <b>${esc(refCoords.label)}</b>. ${filtered.length ? `Nearest matching reference: <b>${esc(filtered[0].name)}</b>.` : 'No office references match these filters.'} The nearest office can assist with inquiries; confirm the authorized settlement venue on your ticket.</div></div>`;
        } else {
          summaryEl.innerHTML = `<div class="alert al-info" style="margin:0">${I('info')}<div>Browsing <b>${filtered.length} matching office references</b> across Antique. Choose a municipality or <b>Use my location</b> for approximate nearest-first sorting.</div></div>`;
        }

        if (!filtered.length) {
          resultsEl.innerHTML = `<div class="card card-b" style="grid-column:1 / -1">${empty('No matching settlement offices found', 'Try clearing your search text or switching the distance filter to Nearest first (All Antique).')}</div>`;
          return;
        }

        resultsEl.innerHTML = filtered.map(office => {
          const isRec = recommendedIds.has(office.id);
          const sameTown = refCoords && office.municipality === refCoords.municipality;
          const distBadge = office.distance != null
            ? (sameTown && nearMunicipality !== '__gps__'
              ? badge(`In ${office.municipality} · Local office`, 'ok')
              : badge(`Approx. ${office.distance.toFixed(1)} km to town center`, office.distance <= 15 ? 'info' : 'mute'))
            : badge(office.municipality, 'mute');
          const recBadge = isRec
            ? badge(office.agency === 'LTO' ? 'Nearby LTO inquiry' : activeCitation ? 'Issuing-area inquiry' : 'Local police inquiry', 'ok')
            : '';
          const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(office.mapQuery || (office.name + ' ' + office.address))}`;
          const dialPhone = office.phone ? office.phone.replace(/[^0-9+]/g, '') : '';

          return `<article class="card card-b office-card ${isRec ? 'recommended' : ''}" data-office-id="${esc(office.id)}" ${office.distance != null ? `data-distance-km="${office.distance}"` : ''}>
            <div class="office-head">
              <div class="row wrap" style="gap:6px">${EH.agencyTag(office.agency)}${badge(office.kind, office.agency === 'LTO' ? 'warn' : 'info')}</div>
              <div class="row wrap" style="gap:6px">${recBadge}${distBadge}</div>
            </div>
            <h3 class="office-title">${esc(office.name)}</h3>
            <p class="office-sub">${I('pin', 'sm')}<span><b>${esc(office.municipality)}</b>, Province of Antique</span></p>
            <dl class="kv office-kv">
              <dt>Address</dt><dd>${esc(office.address)}</dd>
              <dt>Payment inquiry</dt><dd>${esc(office.payAt)}</dd>
              <dt>Services</dt><dd>${esc(office.services)}</dd>
              <dt>Office hours</dt><dd>${esc(office.hours)}</dd>
              <dt>Contact</dt><dd>${esc(office.phone || 'Use the contact on your ticket; no phone is listed in the source.')}${office.altPhone ? ` &middot; <span class="muted">${esc(office.altPhone)}</span>` : ''}</dd>
              <dt>Source</dt><dd><a href="${esc(office.sourceURL)}" target="_blank" rel="noopener noreferrer">${esc(office.sourceTitle)} (${esc(office.sourceDate)})</a></dd>
            </dl>
            <p class="hint" style="margin-bottom:12px">${esc(office.locationNote)}</p>
            <div class="office-actions">
              <a class="btn btn-p sm" href="${esc(mapsUrl)}" target="_blank" rel="noopener noreferrer">${I('pin', 'sm')} Directions</a>
              ${dialPhone ? `<a class="btn btn-g sm" href="tel:${esc(dialPhone)}">${I('phone', 'sm')} Call ${esc(office.phone)}</a>` : ''}
              <button type="button" class="btn btn-g sm" data-copy-office="${esc(office.id)}">${I('copy', 'sm')} Copy address</button>
            </div>
          </article>`;
        }).join('');
      };

      if (mapPinsEl) {
        mapPinsEl.onclick = event => {
          const pin = event.target.closest('[data-map-town]');
          if (!pin) return;
          nearMunicipality = pin.dataset.mapTown;
          muniSelect.value = nearMunicipality;
          activeCitationId = 0;
          syncCitationChips();
          drawOffices();
          EH.toast(`Sorted offices nearest to ${nearMunicipality}, Antique`, 'info');
        };
      }

      resultsEl.onclick = event => {
        const copyBtn = event.target.closest('[data-copy-office]');
        if (!copyBtn) return;
        const office = ANTIQUE_OFFICES.find(o => o.id === copyBtn.dataset.copyOffice);
        if (office) EH.copy(`${office.name} — ${office.address}`, 'Office address');
      };

      searchInput.oninput = EH.debounce(event => {
        query = event.target.value;
        drawOffices();
      }, 100);

      muniSelect.onchange = event => {
        nearMunicipality = event.target.value;
        if (!nearMunicipality) { radiusFilter = 'all'; radiusSelect.value = 'all'; }
        activeCitationId = 0;
        syncCitationChips();
        drawOffices();
      };

      radiusSelect.onchange = event => {
        radiusFilter = event.target.value;
        drawOffices();
      };

      $$('[data-office-agency]', root).forEach(btn => {
        btn.onclick = () => {
          agencyFilter = btn.dataset.officeAgency;
          activeCitationId = 0;
          syncAgencyTabs();
          syncCitationChips();
          drawOffices();
        };
      });

      $$('[data-match-citation]', root).forEach(btn => {
        btn.onclick = () => {
          const cid = Number(btn.dataset.matchCitation);
          let matched = null;
          if (activeCitationId === cid) {
            activeCitationId = 0;
            agencyFilter = 'all';
          } else {
            const c = unsettled.find(item => Number(item.id) === cid);
            if (!c) return;
            matched = c;
            activeCitationId = cid;
            nearMunicipality = c.municipality;
            muniSelect.value = c.municipality;
            agencyFilter = effectiveSettlementAgency(c);
            radiusFilter = 'all';
            radiusSelect.value = 'all';
          }
          syncAgencyTabs();
          syncCitationChips();
          drawOffices();
          EH.toast(matched ? `Matched inquiry offices for ${matched.citation} (${matched.municipality}).` : 'Cleared citation office filter.', 'info');
        };
      });

      gpsBtn.onclick = () => {
        EH.setFeedback(gpsStatusEl, '');
        if (!navigator.geolocation) {
          const msg = 'Geolocation is not supported by this browser. Select your municipality in Antique instead.';
          EH.setFeedback(gpsStatusEl, 'warn', msg);
          EH.btnState(gpsBtn, 'err');
          EH.toast(msg, 'warn');
          return;
        }
        gpsBtn.disabled = true;
        gpsBtn.setAttribute('aria-busy', 'true');
        navigator.geolocation.getCurrentPosition(
          position => {
            gpsBtn.disabled = false;
            gpsBtn.removeAttribute('aria-busy');
            const { latitude, longitude } = position.coords;
            const nearest = nearestMunicipalityName(latitude, longitude);
            if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || nearest.distance > 100) {
              const msg = 'Your location is outside the Antique search area. Select a municipality instead.';
              EH.setFeedback(gpsStatusEl, 'warn', msg);
              EH.btnState(gpsBtn, 'err');
              EH.toast(msg, 'warn');
              return;
            }
            gpsPoint = { lat: latitude, lng: longitude, nearestTown: nearest.name };
            let gpsOpt = $('option[value="__gps__"]', muniSelect);
            if (!gpsOpt) {
              gpsOpt = document.createElement('option');
              gpsOpt.value = '__gps__';
              muniSelect.insertBefore(gpsOpt, muniSelect.firstElementChild.nextSibling);
            }
            gpsOpt.textContent = `My GPS location (near ${nearest.name})`;
            nearMunicipality = '__gps__';
            muniSelect.value = '__gps__';
            activeCitationId = 0;
            syncCitationChips();
            drawOffices();
            const okMsg = `Sorted offices nearest to ${nearest.name}, Antique.`;
            EH.setFeedback(gpsStatusEl, 'ok', okMsg);
            EH.btnState(gpsBtn, 'ok', 'Location found');
            EH.toast(okMsg, 'ok');
          },
          error => {
            gpsBtn.disabled = false;
            gpsBtn.removeAttribute('aria-busy');
            const message = error && error.code === 1
              ? 'Location permission was denied. Select a municipality in Antique to find nearby offices.'
              : error && error.code === 3
                ? 'Location request timed out. Select a municipality in Antique to find nearby offices.'
                : 'Unable to read your location. Select a municipality in Antique to find nearby offices.';
            EH.setFeedback(gpsStatusEl, 'err', message);
            EH.btnState(gpsBtn, 'err', 'Location failed');
            EH.toast(message, 'err');
          },
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
        );
      };

      resetBtn.onclick = () => {
        query = '';
        searchInput.value = '';
        nearMunicipality = defaultMunicipality;
        muniSelect.value = defaultMunicipality;
        radiusFilter = 'all';
        radiusSelect.value = 'all';
        agencyFilter = 'all';
        activeCitationId = 0;
        EH.setFeedback(gpsStatusEl, '');
        syncAgencyTabs();
        syncCitationChips();
        drawOffices();
        EH.toast('Office filters reset', 'info');
      };

      drawOffices();
      EH.accordion(root);
    }
  };

  const ownerNotifications = () => {
    const items = [], cars = vehicles(), all = records();
    all.filter(v => !isResolved(v.status)).forEach(v => {
      const car = vehicle(v.vehicleId);
      items.push({
        id: `owner-unsettled-${v.id}-${v.status}-${v.isOverdue ? 'over' : 'ok'}`,
        title: v.isOverdue ? `Overdue citation alarm: ${v.citation}` : `Unsettled citation: ${v.citation}`,
        desc: `${category(v.typeId).name} · ${v.agency} (${v.municipality})${car ? ' · ' + label(car) : ''} · Status: ${v.status}${v.settlementDueDate ? ' · Due: ' + fmtDate(v.settlementDueDate) : ''}`,
        time: EH.relTime(v.at),
        icon: v.isOverdue ? 'alert' : 'clock',
        tone: v.isOverdue ? 'bad' : 'warn',
        category: 'Action needed',
        cta: 'View citation',
        onClick(ctx) { detail(v.id, ctx.rerender); }
      });
    });
    cars.forEach(car => {
      const notice = regNotice(car);
      if (notice) {
        items.push({
          id: `owner-reg-${car.id}-${notice.text}`,
          title: `${label(car)}: ${notice.text}`,
          desc: `${car.make} ${car.model} · Registration expiry: ${fmtDate(car.regExpiry)}`,
          icon: 'car',
          tone: notice.tone,
          category: 'Action needed',
          cta: 'View vehicles',
          href: '#/vehicles'
        });
      }
    });
    all.filter(v => isResolved(v.status)).slice(0, 5).forEach(v => {
      items.push({
        id: `owner-resolved-${v.id}-${v.status}`,
        title: `${v.status === 'Dismissed' ? 'Dismissed' : 'Resolved'} citation: ${v.citation}`,
        desc: `${category(v.typeId).name} · ${v.agency} (${v.municipality}) marked ${v.status}`,
        time: EH.relTime(v.at),
        icon: 'check-circle',
        tone: 'ok',
        category: 'Updates',
        cta: 'View citation',
        onClick(ctx) { detail(v.id, ctx.rerender); }
      });
    });
    return items;
  };
  EH.ready('owner', () => EH.mount({ role: 'owner', default: 'overview',
    notifications: ownerNotifications,
    nav: [
      { section: 'My Portal', items: [
        { key: 'overview', label: 'Overview', icon: 'home' },
        { key: 'vehicles', label: 'My Vehicles', icon: 'car' },
        { key: 'violations', label: 'My Violations', icon: 'file', hot: true, pill: () => records().filter(v => !isResolved(v.status)).length }
      ] },
      { section: 'Help', items: [{ key: 'guide', label: 'Settlement Guide', icon: 'book' }, { key: 'onboarding', label: 'Getting Started', icon: 'check-circle' }, { key: 'profile', label: 'Profile & Security', icon: 'user' }] }
    ],
    views: { overview, vehicles: vehicleView, violations, guide, onboarding }
  }));
})();
