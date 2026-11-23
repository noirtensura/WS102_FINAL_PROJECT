/* eHuli - authenticated vehicle owner access to linked records. */
(function () {
  const { icon: I, esc, $, $$, pageHead, statCard, empty, badge, fmtDate, fmtDT } = EH;
  const D = () => EH.data;
  const me = () => EH.user;
  const vehicles = () => (D().vehicles || []).filter(v => Number(v.ownerId) === Number(me().id));
  const records = () => { const ids = new Set(vehicles().map(v => Number(v.id))); return (D().violations || []).filter(v => ids.has(Number(v.vehicleId))).sort((a, b) => String(b.at).localeCompare(String(a.at))); };
  const vehicle = id => vehicles().find(v => Number(v.id) === Number(id));
  const category = id => (D().types || []).find(t => Number(t.id) === Number(id)) || { name: 'Category unavailable', penalty: '', note: '', docs: [] };
  const label = v => v.plate || v.conduction || v.mv || 'Vehicle';
  const state = status => badge(status === 'Settled' ? 'Resolved' : 'Unsettled', status === 'Settled' ? 'ok' : 'warn');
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

  function recommendedOfficeForCitation(v) {
    const mun = v.municipality || me().municipality || 'San Jose de Buenavista';
    const coords = MUNICIPALITY_COORDS[mun] || MUNICIPALITY_COORDS['San Jose de Buenavista'];
    if (v.agency === 'LTO') {
      const ltoOffices = ANTIQUE_OFFICES.filter(o => o.agency === 'LTO')
        .map(o => ({ ...o, distance: kmBetween(coords[0], coords[1], o.lat, o.lng) }))
        .sort((a, b) => a.distance - b.distance);
      return ltoOffices[0] || ANTIQUE_OFFICES[0];
    }
    return ANTIQUE_OFFICES.find(o => o.agency === 'PNP' && o.kind === 'Municipal police inquiry' && o.municipality === mun)
      || ANTIQUE_OFFICES.find(o => o.id === 'pnp-appo')
      || ANTIQUE_OFFICES[0];
  }

  function detail(id) {
    const v = records().find(record => Number(record.id) === Number(id));
    if (!v) return;
    const car = vehicle(v.vehicleId), type = category(v.typeId), resolved = v.status === 'Settled', office = recommendedOfficeForCitation(v);
    EH.modal({
      title: 'Violation details',
      size: 'lg',
      html: `<div class="row between wrap" style="margin-bottom:14px">${EH.plate(car)}<div class="row wrap">${state(v.status)}${badge(v.status)}<button type="button" class="btn btn-g sm no-print" id="owner-copy-citation">${I('copy', 'sm')} Copy #</button><button type="button" class="btn btn-g sm no-print" id="owner-print-citation">${I('printer', 'sm')} Print</button></div></div><h2 style="font-size:22px;margin-bottom:6px">${esc(type.name)}</h2><p class="mono muted" style="margin-bottom:14px">${esc(v.citation)}</p>
      ${EH.caseStepper(v.status)}
      <div class="grid g2"><div><dl class="kv"><dt>Date &amp; time</dt><dd class="mono">${esc(fmtDT(v.at))}</dd><dt>Location</dt><dd>${esc(v.location)}, ${esc(v.municipality)}</dd><dt>Issuing agency</dt><dd>${EH.agencyTag(v.agency)}</dd><dt>Vehicle</dt><dd>${esc(car.make)} ${esc(car.model)}</dd><dt>Penalty information</dt><dd class="mono">${esc(type.penalty || 'Contact the issuing agency for assessment.')}</dd><dt>Remarks</dt><dd>${esc(v.remarks || 'None')}</dd></dl><div class="divider"></div><h3 style="font-size:16px;margin-bottom:14px">Case progress</h3><div class="tl">${[...(v.history || [])].reverse().map(h => `<div class="tl-i ${h.status === 'Settled' ? 'ok' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}</small><p>${esc(h.note || '')}</p></div>`).join('') || '<p class="muted">No status history is available.</p>'}</div></div>
      <div><div class="alert ${resolved ? 'al-ok' : 'al-warn'}">${I(resolved ? 'check-circle' : 'info')}<span>${resolved ? 'This citation is marked resolved.' : 'This citation has not been marked resolved. Refer to the issuing agency for the next step.'}</span></div><h3 style="font-size:16px;margin:20px 0 12px">Antique settlement inquiry</h3><dl class="kv"><dt>Inquiry office</dt><dd><b>${esc(office.name)}</b></dd><dt>Address</dt><dd>${esc(office.address)}</dd><dt>Payment guidance</dt><dd>${esc(office.payAt)}</dd><dt>Contact &amp; hours</dt><dd>${esc(office.phone || 'Use the contact on your ticket.')} &middot; ${esc(office.hours)}</dd><dt>Directory source</dt><dd><a href="${esc(office.sourceURL)}" target="_blank" rel="noopener noreferrer">${esc(office.sourceTitle)} (${esc(office.sourceDate)})</a></dd></dl><h3 style="font-size:16px;margin:20px 0 12px">Documents &amp; instructions</h3>${(type.docs || []).length ? `<ul class="checklist">${type.docs.map(doc => `<li>${I('check-circle', 'sm')}<span>${esc(doc)}</span></li>`).join('')}</ul>` : '<p class="muted">Confirm the required documents with the issuing agency.</p>'}<p class="hint" style="margin-top:16px">${esc(type.note || 'Use the contact information or office listed on your citation. Keep your official receipts and supporting documents.')}</p><button type="button" class="btn btn-s block no-print" id="modal-locate-office" style="margin-top:16px">${I('pin')} Open in Settlement Guide (${esc(v.municipality)})</button><div class="alert al-info" style="margin-top:18px">${I('lock')}<span>Official case records can only be updated by authorized personnel.</span></div></div></div>`,
      buttons: [{ label: 'Close', cls: 'btn-p' }],
      onMount(ov, close) {
        const copyBtn = $('#owner-copy-citation', ov);
        if (copyBtn) copyBtn.onclick = () => EH.copy(v.citation, 'Citation number');
        const printBtn = $('#owner-print-citation', ov);
        if (printBtn) printBtn.onclick = () => window.print();
        const locateBtn = $('#modal-locate-office', ov);
        if (locateBtn) locateBtn.onclick = () => {
          selectedGuideFilter = { municipality: v.municipality, agency: v.agency, citationId: Number(v.id) };
          close();
          location.hash = '#/guide';
        };
      }
    });
  }

  const overview = {
    title: 'Overview',
    render(root, ctx) {
      const cars = vehicles(), all = records(), unresolved = all.filter(v => v.status !== 'Settled').length;
      const expiringCars = cars.map(c => ({ car: c, alert: regNotice(c) })).filter(item => item.alert);
      const featured = all.find(v => v.status !== 'Settled') || all[0] || null;
      const linkedCardsHtml = cars.length
        ? `<div class="col" style="gap:12px">${cars.slice(0, 3).map(car => {
            const history = all.filter(v => Number(v.vehicleId) === Number(car.id));
            const open = history.filter(v => v.status !== 'Settled');
            const notice = regNotice(car);
            return `<div class="card-sub card-b owner-veh-mini"><div class="owner-veh-top">${EH.plate(car)}<div class="owner-veh-meta"><b>${esc(car.make)} ${esc(car.model)}</b><small>${esc(car.type || 'Vehicle')}${car.color ? ' · ' + esc(car.color) : ''}</small><div class="row wrap" style="margin-top:6px;gap:6px">${notice ? badge(notice.text, notice.tone) : badge(car.reg || 'Active')}${open.length ? `<span class="badge b-warn">${open.length} Unsettled</span>` : `<span class="badge b-ok">0 Unsettled</span>`}</div></div></div><div class="row wrap" style="margin-top:12px"><button type="button" class="btn btn-g sm grow" data-ov-history="${Number(car.id)}">${I('list', 'sm')} View History</button>${open.length ? `<button type="button" class="btn btn-p sm" data-ov-settle="${Number(open[0].id)}">${I('pin', 'sm')} Settle</button>` : ''}</div></div>`;
          }).join('')}</div>`
        : empty('No vehicles linked yet', 'Your verified linked vehicles will appear here once linked by an administrator.');
      const featuredHtml = featured
        ? (() => {
            const fCar = vehicle(featured.vehicleId), fType = category(featured.typeId);
            const timeline = [...(featured.history || [])].reverse().slice(0, 3);
            return `<div class="featured-citation"><div class="row between wrap" style="margin-bottom:12px"><div class="row wrap" style="gap:8px"><b class="mono featured-cit-no">${esc(featured.citation)}</b>${EH.agencyTag(featured.agency)}</div>${state(featured.status)}</div><p class="featured-cit-title">${esc(fType.name)}</p><p class="muted" style="font-size:13px;margin-bottom:14px">${fCar ? esc(label(fCar)) + ' · ' : ''}${esc(featured.municipality)} · ${esc(fmtDT(featured.at))}</p>${EH.caseStepper(featured.status)}<div class="tl" style="margin-bottom:14px">${timeline.length ? timeline.map(h => `<div class="tl-i ${h.status === 'Settled' ? 'ok' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}</small>${h.note ? `<p>${esc(h.note)}</p>` : ''}</div>`).join('') : `<div class="tl-i warn"><b>${esc(featured.status)}</b><small>${esc(fmtDT(featured.at))}</small><p>${esc(featured.location || featured.municipality)}</p></div>`}</div><div class="readonly-strip">${I('lock', 'sm')}<span>Read-only official enforcement record</span></div><div class="row wrap" style="margin-top:14px"><button type="button" class="btn btn-p grow" data-ov-guide="${Number(featured.id)}">${I('pin', 'sm')} Open Settlement Guide</button><button type="button" class="btn btn-g" data-violation="${Number(featured.id)}">Full details</button></div></div>`;
          })()
        : `<div class="alert al-ok" style="margin:0">${I('check-circle')}<span><b>Clean record.</b> No recorded violations are linked to your vehicles.</span></div>`;
      root.innerHTML = `<div class="hero hero-split"><div class="hero-copy"><h1>Welcome, ${esc(me().name)}</h1><div class="row wrap" style="margin-top:8px;gap:8px">${badge(me().verification === 'Verified' ? 'Verified Owner' : (me().verification || 'Pending'), me().verification === 'Verified' ? 'ok' : 'warn')}<span class="hero-sub-inline">Province of Antique Vehicle Owner Portal</span></div></div><div class="row wrap hero-actions"><a class="btn btn-p" href="#/vehicles">${I('car')} My vehicles</a><a class="btn btn-g" href="#/guide">${I('pin')} Settlement Guide</a></div></div>
        ${unresolved ? `<div class="alert al-warn sect">${I('info')}<span>You have <b>${unresolved} unsettled citation${unresolved === 1 ? '' : 's'}</b>. Review the citation details for the issuing agency and case status, or check the <a href="#/guide"><b>Settlement Guide</b></a> to find nearby payment offices in Antique.</span></div>` : ''}
        ${expiringCars.length ? `<div class="alert al-bad sect">${I('alert')}<span><b>Vehicle registration reminder:</b> ${expiringCars.map(({ car, alert }) => `${esc(label(car))} (${esc(alert.text.toLowerCase())})`).join(', ')}. Review under <a href="#/vehicles"><b>My Vehicles</b></a>.</span></div>` : ''}
        <div class="grid g4 sect">${[
          { label: 'Linked vehicles', value: cars.length, icon: 'car', tone: 'acc', href: '#/vehicles' },
          { label: 'Recorded violations', value: all.length, icon: 'file', tone: 'info', href: '#/violations' },
          { label: 'Unsettled', value: unresolved, icon: 'clock', tone: 'warn', href: '#/violations' },
          { label: 'Resolved', value: all.length - unresolved, icon: 'check-circle', tone: 'ok', href: '#/violations' }
        ].map(statCard).join('')}</div>
        <div class="grid g2 sect"><div class="card"><div class="card-h"><h3>My Linked Vehicles</h3><a class="btn btn-s sm" href="#/vehicles">All vehicles ${I('arrow-right', 'sm')}</a></div><div class="card-b">${linkedCardsHtml}</div></div>
        <div class="card"><div class="card-h"><h3>Citation Details &amp; Progress</h3><a class="btn btn-s sm" href="#/violations">All violations ${I('arrow-right', 'sm')}</a></div><div class="card-b">${featuredHtml}</div></div></div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><h3>Latest violations</h3><a class="btn btn-s sm" href="#/violations">View all ${I('arrow-right', 'sm')}</a></div>${all.slice(0, 5).map(v => `<div class="list-i">${EH.plate(vehicle(v.vehicleId), true)}<div class="t"><b>${esc(category(v.typeId).name)}</b><small><span class="mono">${esc(v.citation)}</span> &middot; <span class="mono">${esc(fmtDate(v.at))}</span></small></div>${state(v.status)}<button class="btn btn-g sm" type="button" data-violation="${Number(v.id)}">Details</button></div>`).join('') || empty('No violations recorded', cars.length ? 'No recorded citations are linked to your vehicles.' : 'Your verified linked vehicles and their records will appear here.')}</div>
        <div class="card"><div class="card-h"><h3>My account</h3>${badge(me().verification || 'Pending')}</div><div class="card-b"><div class="ucell" style="margin-bottom:20px"><div class="avatar">${esc(EH.initials(me().name))}</div><div><b>${esc(me().name)}</b><small>${esc(me().username)}</small></div></div><dl class="kv"><dt>Email</dt><dd>${esc(me().email || 'Not provided')}</dd><dt>Contact</dt><dd>${esc(me().phone || 'Not provided')}</dd><dt>License</dt><dd class="mono">${esc(me().license || 'Not provided')}</dd></dl><a class="btn btn-g block" href="#/profile" style="margin-top:20px">${I('user')} Profile &amp; security</a></div></div></div>`;
      root.onclick = event => {
        const button = event.target.closest('[data-violation]');
        if (button) { detail(button.dataset.violation); return; }
        const histBtn = event.target.closest('[data-ov-history]');
        if (histBtn) { selectedVehicle = histBtn.dataset.ovHistory; ctx.go('violations'); return; }
        const settleBtn = event.target.closest('[data-ov-settle], [data-ov-guide]');
        if (settleBtn) {
          const cid = Number(settleBtn.dataset.ovSettle || settleBtn.dataset.ovGuide);
          const v = all.find(r => Number(r.id) === cid);
          if (v) selectedGuideFilter = { municipality: v.municipality, agency: v.agency, citationId: Number(v.id) };
          ctx.go('guide');
        }
      };
    }
  };

  const vehicleView = {
    title: 'My Vehicles',
    render(root, ctx) {
      const cars = vehicles();
      root.innerHTML = pageHead('My Vehicles', 'Only vehicles verified and linked to your ownership account are shown.') + (cars.length ? `<div class="grid g2">${cars.map(car => {
        const history = records().filter(v => Number(v.vehicleId) === Number(car.id)), open = history.filter(v => v.status !== 'Settled');
        const notice = regNotice(car);
        return `<article class="card card-b"><div class="row between wrap">${EH.plate(car)}<div class="row wrap">${notice ? badge(notice.text, notice.tone) : ''}${badge(car.reg || 'Registration not specified')}</div></div><h2 style="font-size:22px;margin-top:20px">${esc(car.make)} ${esc(car.model)}</h2><p class="muted">${esc(car.type)} &middot; ${esc(car.color)}</p><div class="divider"></div><dl class="kv"><dt>MV file number</dt><dd class="mono">${esc(car.mv || 'Not provided')}</dd><dt>Registration expiry</dt><dd>${esc(fmtDate(car.regExpiry))}</dd><dt>Recorded violations</dt><dd>${history.length}</dd><dt>Unsettled citations</dt><dd>${open.length ? `<b style="color:var(--warn)">${open.length}</b>` : '0'}</dd></dl><div class="row wrap" style="margin-top:20px"><button class="btn btn-s grow" type="button" data-history="${Number(car.id)}">${I('list')} View violation history</button>${open.length ? `<button class="btn btn-g" type="button" data-car-guide="${Number(open[0].id)}">${I('pin', 'sm')} Settle</button>` : ''}</div></article>`;
      }).join('')}</div>` : `<div class="card card-b">${empty('No vehicles linked yet', 'Contact the administrator to verify your ownership documents and link your vehicle.')}</div>`) + `<div class="alert al-info sect">${I('lock')}<span>Your account can view its linked vehicles only. Contact the administrator if an ownership record needs correction.</span></div>`;
      root.onclick = event => {
        const button = event.target.closest('[data-history]');
        if (button) { selectedVehicle = button.dataset.history; ctx.go('violations'); return; }
        const guideBtn = event.target.closest('[data-car-guide]');
        if (guideBtn) {
          const v = records().find(r => Number(r.id) === Number(guideBtn.dataset.carGuide));
          if (v) selectedGuideFilter = { municipality: v.municipality, agency: v.agency, citationId: Number(v.id) };
          ctx.go('guide');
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
      root.innerHTML = pageHead('Violation & Case Status', 'Review recorded citations and their current status. Open a citation for its full details and Antique settlement office.', all.length ? `<button type="button" class="btn btn-g" id="export-owner-violations">${I('download')} Export CSV</button>` : '') +
        `<div class="owner-filter-bar" style="margin-bottom:18px"><div class="tabs" role="group" aria-label="Violation status"><button type="button" class="${status === 'all' ? 'on' : ''}" data-status="all" aria-pressed="${status === 'all'}">All (${all.length})</button><button type="button" class="${status === 'unsettled' ? 'on' : ''}" data-status="unsettled" aria-pressed="${status === 'unsettled'}">Unsettled (${all.filter(v => v.status !== 'Settled').length})</button><button type="button" class="${status === 'resolved' ? 'on' : ''}" data-status="resolved" aria-pressed="${status === 'resolved'}">Resolved (${all.filter(v => v.status === 'Settled').length})</button></div><div class="row wrap owner-filter-inputs"><div class="iwrap owner-vsearch">${I('search')}<input class="input" type="search" id="owner-violation-search" placeholder="Search citation, violation or town" aria-label="Search citations"></div><button type="button" class="filter-sheet-trigger" id="owner-filter-open" aria-expanded="false">${I('filter', 'sm')}<span>Filters</span><span class="filter-count-pill" id="owner-filter-count" hidden>0</span></button><div class="filter-sheet-scrim" id="owner-filter-scrim"></div><div class="filter-sheet-panel" id="owner-filter-panel" aria-label="Violation filters"><div class="filter-sheet-head"><h3>Filter citations</h3><button type="button" class="btn btn-g icon" id="owner-filter-close" aria-label="Close filters">${I('x')}</button></div><div class="filter-sheet-body"><select class="select" id="owner-agency-filter" aria-label="Filter by agency" style="width:auto"><option value="">All agencies</option><option value="LTO">LTO</option><option value="PNP">PNP</option></select><select class="select" id="owner-vehicle-filter" aria-label="Filter by vehicle" style="width:auto"><option value="">All vehicles</option>${cars.map(car => `<option value="${Number(car.id)}" ${Number(carId) === Number(car.id) ? 'selected' : ''}>${esc(label(car))}</option>`).join('')}</select></div><div class="filter-sheet-foot"><button type="button" class="btn btn-g" id="owner-filter-reset">Reset</button><button type="button" class="btn btn-p" id="owner-filter-apply">Apply filters</button></div></div></div></div><div id="owner-violations"></div>`;
      const filtered = () => {
        const q = searchQuery.trim().toLowerCase();
        return all.filter(v => {
          if (carId && Number(v.vehicleId) !== Number(carId)) return false;
          if (agency && v.agency !== agency) return false;
          if (status === 'resolved' && v.status !== 'Settled') return false;
          if (status === 'unsettled' && v.status === 'Settled') return false;
          if (q) {
            const hay = `${v.citation} ${category(v.typeId).name} ${v.municipality} ${v.location} ${v.agency} ${label(vehicle(v.vehicleId))}`.toLowerCase();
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
        onReset: () => {
          agency = ''; carId = '';
          $('#owner-agency-filter', root).value = '';
          $('#owner-vehicle-filter', root).value = '';
          draw();
        }
      });
      const draw = () => {
        ownerFilterSheet.syncCount();
        const list = filtered();
        $('#owner-violations', root).innerHTML = list.length ? `<div class="col" style="gap:14px">${list.map(v => {
          const office = recommendedOfficeForCitation(v);
          return `<article class="card card-b"><div class="row between wrap">${EH.plate(vehicle(v.vehicleId), true)}<div class="row wrap">${EH.agencyTag(v.agency)}${state(v.status)}</div></div><h2 style="font-size:18px;margin-top:16px">${esc(category(v.typeId).name)}</h2><p class="muted" style="margin-top:5px"><span class="mono">${esc(v.citation)}</span> &middot; ${esc(v.municipality)} &middot; <span class="mono">${esc(fmtDT(v.at))}</span></p><p class="hint" style="margin-top:8px">${I('pin', 'sm')} <b>Settlement inquiry:</b> ${esc(office.name)} (${esc(office.payAt)})</p><div class="row wrap" style="margin-top:16px"><button type="button" class="btn btn-s" data-violation="${Number(v.id)}">View citation ${I('arrow-right', 'sm')}</button><button type="button" class="btn btn-g sm" data-guide-citation="${Number(v.id)}">${I('pin', 'sm')} Settlement Guide (${esc(v.municipality)})</button></div></article>`;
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
        EH.csv('ehuli-my-violations.csv', [['Citation', 'Vehicle', 'Violation', 'Agency', 'Municipality', 'Location', 'Date', 'Status']].concat(list.map(v => [v.citation, label(vehicle(v.vehicleId)), category(v.typeId).name, v.agency, v.municipality, v.location, v.at, v.status])));
        EH.toast(`Exported ${list.length} citation${list.length === 1 ? '' : 's'} to CSV.`, 'ok');
      };
      $('#owner-violations', root).onclick = event => {
        const button = event.target.closest('[data-violation]');
        if (button) { detail(button.dataset.violation); return; }
        const guideBtn = event.target.closest('[data-guide-citation]');
        if (guideBtn) {
          const v = records().find(record => Number(record.id) === Number(guideBtn.dataset.guideCitation));
          if (v) selectedGuideFilter = { municipality: v.municipality, agency: v.agency, citationId: Number(v.id) };
          ctx.go('guide');
        }
      };
      draw();
    }
  };

  const guide = {
    title: 'Settlement Guide',
    render(root) {
      const all = records(), unsettled = all.filter(v => v.status !== 'Settled');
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
        ['What if I want to contest the citation?', 'Contact the issuing adjudication office promptly about its contest procedure and deadline before paying. Keep your ticket and supporting evidence. Forwarded or impounded cases may require a separate hearing or release process.'],
        ['What if a record needs correction?', 'Contact the agency shown on your citation. Vehicle owners cannot edit enforcement records.'],
        ['Why is my vehicle not shown?', 'The administrator must verify and link the vehicle to your account. Contact the administrator with your ownership documents.'],
        ['When will a settled citation show as resolved?', 'The status changes after authorized personnel update the official case record. Keep your receipt or supporting reference if you need to inquire.']
      ];

      const ltoCount = ANTIQUE_OFFICES.filter(o => o.agency === 'LTO').length;
      const pnpCount = ANTIQUE_OFFICES.filter(o => o.agency === 'PNP').length;

      root.innerHTML = pageHead('Settlement Guide', 'Find nearby offices in Antique and follow the settlement process for your ticket.') +
        `<div class="steps">${[
          ['Check your ticket', 'Read the ticket type, issuing unit, settlement venue, deadline, and case status.'],
          ['Confirm the office', 'Search below, then contact the office to confirm it can process your ticket and assess the amount.'],
          ['Settle officially', 'Bring your ticket and identification. Follow the assessment and authorized payment instructions.'],
          ['Keep the proof', 'Keep your official receipt and confirm any release or case-record update with the handling agency.']
        ].map(([title, copy]) => `<div class="card step"><h3>${title}</h3><p>${copy}</p></div>`).join('')}</div>` +

        `<div class="grid g2 sect">
          <div class="card card-b agency-settle-card">
            <div class="row between wrap" style="margin-bottom:10px">${EH.agencyTag('LTO')}<div class="row wrap" style="gap:6px">${badge('TOP / e-TOP', 'warn')}${badge('15 Working Days', 'info')}</div></div>
            <h2 style="font-size:18px;margin-bottom:6px">LTO apprehension cases</h2>
            <p class="muted" style="font-size:13.5px;margin-bottom:12px">Follow this process for an LTO TOP/e-TOP, including one issued by a deputized police officer.</p>
            <ul class="checklist">
              <li>${I('check-circle', 'sm')}<span><b>Confirm the handling office.</b> Contact LTO Antique District Office in Barangay 6, San Jose, or ask Pandan Extension Office in Jinalinan for guidance. Settlement requires an office with LETAS functions; confirm availability for your case.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Present the ticket for assessment.</b> The handling office evaluates the case and determines the fine or adjudication requirements.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Pay the authorized collecting officer or cashier.</b> Receive the official receipt and complete any required release or record-clearing steps.</span></li>
            </ul>
            <p class="hint" style="margin-top:14px"><a href="https://lto.gov.ph/wp-content/uploads/2023/09/1-CC2024-SETTLEMENT.pdf" target="_blank" rel="noopener noreferrer">LTO settlement service charter</a></p>
          </div>
          <div class="card card-b agency-settle-card">
            <div class="row between wrap" style="margin-bottom:10px">${EH.agencyTag('PNP')}${badge('Follow the ticket deadline', 'info')}</div>
            <h2 style="font-size:18px;margin-bottom:6px">Municipal ordinance citations</h2>
            <p class="muted" style="font-size:13.5px;margin-bottom:12px">For a local traffic citation, use the issuing municipality and instructions printed on the ticket.</p>
            <ul class="checklist">
              <li>${I('check-circle', 'sm')}<span><b>Ask the issuing traffic office or police station</b> to confirm the violation, amount, deadline, and payment counter.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Pay at the designated municipal cashier or authorized channel.</b> If directed to the Municipal Treasurer, bring the ticket and assessment there. A police station listing does not identify a cashier.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Keep the receipt</b> and ask the issuing unit whether proof must be returned to complete the case.</span></li>
            </ul>
            <p class="hint" style="margin-top:14px">A PNP-issued TOP can still require LTO settlement. Check the ticket type before choosing a venue.</p>
          </div>
        </div>` +

        `<section class="card card-b sect guide-requirements" aria-labelledby="guide-requirements-heading">
          <h2 id="guide-requirements-heading" style="font-size:18px">Documents &amp; deadlines</h2>
          <p>Bring your original ticket / TOP / e-TOP and identification. For impounded vehicles, bring the impounding receipt and confirm vehicle documents such as OR/CR. A representative may need authorization or a Special Power of Attorney and a copy of the ticket holder's government ID. Ask the office for case-specific requirements.</p>
          <p><b>LTO timing:</b> The January 2026 directive uses <b>15 working days</b> for covered traffic fine settlements. Confirm the deadline for your ticket, especially older cases. Municipal citations follow their own ticket and ordinance deadlines.</p>
          <p class="hint"><a href="https://lto.gov.ph/news/lto-issues-implementing-guidelines-on-15-day-settlement-period-for-traffic-violation-fines/" target="_blank" rel="noopener noreferrer">LTO 2026 settlement-period guidelines</a>. For a disputed case, ask about contesting promptly before paying.</p>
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
                ${unsettled.map(c => `<button type="button" class="chip ${Number(activeCitationId) === Number(c.id) ? 'on' : ''}" data-match-citation="${Number(c.id)}" aria-pressed="${Number(activeCitationId) === Number(c.id)}"><span class="mono">${esc(c.citation)}</span> &middot; ${esc(c.agency)} &middot; ${esc(c.municipality)}</button>`).join('')}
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
                    <defs>
                      <linearGradient id="antiqueLand" x1="210" y1="70" x2="380" y2="440" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#17284B"/>
                        <stop offset="100%" stop-color="#0F1C37"/>
                      </linearGradient>
                      <linearGradient id="antiqueCoast" x1="230" y1="80" x2="270" y2="440" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stop-color="#38BDF8"/>
                        <stop offset="50%" stop-color="#2A9D8F"/>
                        <stop offset="100%" stop-color="#60A5FA"/>
                      </linearGradient>
                    </defs>
                    <g class="map-grid-lines" stroke="currentColor" stroke-opacity="0.09" stroke-width="1">
                      <line x1="0" y1="96" x2="420" y2="96"/><line x1="0" y1="192" x2="420" y2="192"/>
                      <line x1="0" y1="288" x2="420" y2="288"/><line x1="0" y1="384" x2="420" y2="384"/>
                      <line x1="105" y1="0" x2="105" y2="480"/><line x1="210" y1="0" x2="210" y2="480"/>
                      <line x1="315" y1="0" x2="315" y2="480"/>
                    </g>
                    <!-- Caluya Islands (Northern Antique) -->
                    <path class="map-land" d="M46 46 C62 36, 86 42, 90 56 C94 70, 74 78, 56 72 C42 66, 38 54, 46 46 Z" fill="url(#antiqueLand)" stroke="#38BDF8" stroke-opacity="0.4" stroke-width="1.4"/>
                    <circle cx="96" cy="40" r="6" class="map-land" fill="url(#antiqueLand)" stroke="#38BDF8" stroke-opacity="0.35" stroke-width="1"/>
                    <!-- Mainland Antique / Western Panay Silhouette -->
                    <path class="map-land" d="M222 86 C236 74, 274 72, 314 88 C338 98, 360 110, 382 128 L398 190 L404 298 L390 398 L334 442 C292 452, 246 446, 232 428 C222 414, 244 396, 246 376 C248 358, 224 352, 232 332 C240 314, 260 304, 268 286 C276 266, 294 252, 292 226 C290 202, 276 184, 286 164 C296 144, 316 132, 312 114 C308 98, 266 104, 238 106 C220 107, 214 94, 222 86 Z" fill="url(#antiqueLand)" stroke="#38BDF8" stroke-opacity="0.38" stroke-width="1.6"/>
                    <!-- Glowing Antique Coastal Highway Corridor -->
                    <path class="map-highway" d="M237 96 C262 102, 294 102, 319 108 C326 122, 322 142, 301 181 C291 206, 294 246, 305 276 C288 296, 274 309, 250 351 C264 368, 256 392, 241 425" stroke="url(#antiqueCoast)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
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
        onReset: () => {
          nearMunicipality = defaultMunicipality;
          muniSelect.value = defaultMunicipality;
          radiusFilter = 'all';
          radiusSelect.value = 'all';
          EH.setFeedback(gpsStatusEl, '');
          drawOffices();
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
          if (activeCitation.agency === 'LTO') {
            recommendedIds.add(nearestLto.id);
          } else {
            const citePnp = withDist.find(o => o.agency === 'PNP' && o.kind === 'Municipal police inquiry' && o.municipality === activeCitation.municipality);
            if (citePnp) recommendedIds.add(citePnp.id);
            if (activeCitation.status === 'Forwarded') recommendedIds.add('pnp-appo');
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
          summaryEl.innerHTML = `<div class="alert al-info" style="margin:0">${I('pin')}<div><b>Inquiry for ${esc(activeCitation.citation)} (${esc(activeCitation.agency)} &middot; ${esc(activeCitation.municipality)}):</b> Contact <b>${esc(targetOffice.name)}</b> to confirm the handling office and payment venue. ${activeCitation.status === 'Forwarded' ? 'This case is forwarded; follow the referral recorded on the ticket or case history. ' : ''}If the ticket is an LTO TOP/e-TOP, follow the LTO process above regardless of the officer's agency.</div></div>`;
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
          EH.toast(`Sorted offices nearest to ${nearMunicipality}, Antique`);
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
          if (activeCitationId === cid) {
            activeCitationId = 0;
            agencyFilter = 'all';
          } else {
            const c = unsettled.find(item => Number(item.id) === cid);
            if (!c) return;
            activeCitationId = cid;
            nearMunicipality = c.municipality;
            muniSelect.value = c.municipality;
            agencyFilter = c.agency;
            radiusFilter = 'all';
            radiusSelect.value = 'all';
          }
          syncAgencyTabs();
          syncCitationChips();
          drawOffices();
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
    all.filter(v => v.status !== 'Settled').forEach(v => {
      const car = vehicle(v.vehicleId);
      items.push({
        id: `owner-unsettled-${v.id}-${v.status}`,
        title: `Unsettled citation: ${v.citation}`,
        desc: `${category(v.typeId).name} · ${v.agency} (${v.municipality})${car ? ' · ' + label(car) : ''} · Status: ${v.status}`,
        time: EH.relTime(v.at),
        icon: 'clock',
        tone: 'warn',
        category: 'Action needed',
        cta: 'View citation',
        onClick() { detail(v.id); }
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
    all.filter(v => v.status === 'Settled').slice(0, 5).forEach(v => {
      items.push({
        id: `owner-settled-${v.id}`,
        title: `Resolved citation: ${v.citation}`,
        desc: `${category(v.typeId).name} · ${v.agency} (${v.municipality}) marked Settled`,
        time: EH.relTime(v.at),
        icon: 'check-circle',
        tone: 'ok',
        category: 'Updates',
        cta: 'View citation',
        onClick() { detail(v.id); }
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
        { key: 'violations', label: 'My Violations', icon: 'file', hot: true, pill: () => records().filter(v => v.status !== 'Settled').length }
      ] },
      { section: 'Help', items: [{ key: 'guide', label: 'Settlement Guide', icon: 'book' }, { key: 'profile', label: 'Profile & Security', icon: 'user' }] }
    ],
    views: { overview, vehicles: vehicleView, violations, guide }
  }));
})();
