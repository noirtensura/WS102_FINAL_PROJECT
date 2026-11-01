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

  function detail(id) {
    const v = records().find(record => Number(record.id) === Number(id));
    if (!v) return;
    const car = vehicle(v.vehicleId), type = category(v.typeId), resolved = v.status === 'Settled';
    EH.modal({ title: 'Violation details', size: 'lg', html: `<div class="row between wrap" style="margin-bottom:18px">${EH.plate(car)}<div class="row wrap">${state(v.status)}${badge(v.status)}</div></div><h2 style="font-size:22px;margin-bottom:6px">${esc(type.name)}</h2><p class="mono muted" style="margin-bottom:20px">${esc(v.citation)}</p>
      <div class="grid g2"><div><dl class="kv"><dt>Date &amp; time</dt><dd>${esc(fmtDT(v.at))}</dd><dt>Location</dt><dd>${esc(v.location)}, ${esc(v.municipality)}</dd><dt>Issuing agency</dt><dd>${EH.agencyTag(v.agency)}</dd><dt>Vehicle</dt><dd>${esc(car.make)} ${esc(car.model)}</dd><dt>Penalty information</dt><dd>${esc(type.penalty || 'Contact the issuing agency for assessment.')}</dd><dt>Remarks</dt><dd>${esc(v.remarks || 'None')}</dd></dl><div class="divider"></div><h3 style="font-size:16px;margin-bottom:14px">Case progress</h3><div class="tl">${[...(v.history || [])].reverse().map(h => `<div class="tl-i ${h.status === 'Settled' ? 'ok' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}</small><p>${esc(h.note || '')}</p></div>`).join('') || '<p class="muted">No status history is available.</p>'}</div></div>
      <div><div class="alert ${resolved ? 'al-ok' : 'al-warn'}">${I(resolved ? 'check-circle' : 'info')}<span>${resolved ? 'This citation is marked resolved.' : 'This citation has not been marked resolved. Refer to the issuing agency for the next step.'}</span></div><h3 style="font-size:16px;margin:22px 0 12px">Documents &amp; instructions</h3>${(type.docs || []).length ? `<ul class="checklist">${type.docs.map(doc => `<li>${I('check-circle', 'sm')}<span>${esc(doc)}</span></li>`).join('')}</ul>` : '<p class="muted">Confirm the required documents with the issuing agency.</p>'}<p class="hint" style="margin-top:18px">${esc(type.note || 'Use the contact information or office listed on your citation. Keep your official receipts and supporting documents.')}</p><div class="alert al-info" style="margin-top:20px">${I('lock')}<span>Official case records can only be updated by authorized personnel.</span></div></div></div>`, buttons: [{ label: 'Close', cls: 'btn-p' }] });
  }

  const overview = {
    title: 'Overview',
    render(root) {
      const cars = vehicles(), all = records(), unresolved = all.filter(v => v.status !== 'Settled').length;
      root.innerHTML = `<div class="hero"><h1>Welcome, ${esc(me().name)}</h1><p>Review your linked vehicles, recorded violations, and case statuses in one place.</p><div class="row wrap" style="margin-top:18px"><a class="btn btn-p" href="#/vehicles">${I('car')} My vehicles</a><a class="btn btn-g" href="#/violations">${I('list')} My violations</a></div></div>
        ${unresolved ? `<div class="alert al-warn sect">${I('info')}<span>You have <b>${unresolved} unsettled citation${unresolved === 1 ? '' : 's'}</b>. Review the citation details for the issuing agency and case status.</span></div>` : ''}
        <div class="grid g4 sect">${[['Linked vehicles', cars.length, 'car', 'acc'], ['Recorded violations', all.length, 'file', 'info'], ['Unsettled', unresolved, 'clock', 'warn'], ['Resolved', all.length - unresolved, 'check-circle', 'ok']].map(([title, value, icon, tone]) => statCard({ label: title, value, icon, tone })).join('')}</div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><h3>Latest violations</h3><a class="btn btn-s sm" href="#/violations">View all ${I('arrow-right', 'sm')}</a></div>${all.slice(0, 5).map(v => `<div class="list-i">${EH.plate(vehicle(v.vehicleId), true)}<div class="t"><b>${esc(category(v.typeId).name)}</b><small>${esc(v.citation)} &middot; ${esc(fmtDate(v.at))}</small></div><button class="btn btn-g sm" type="button" data-violation="${Number(v.id)}">Details</button></div>`).join('') || empty('No violations recorded', cars.length ? 'No recorded citations are linked to your vehicles.' : 'Your verified linked vehicles and their records will appear here.')}</div>
        <div class="card"><div class="card-h"><h3>My account</h3>${badge(me().verification || 'Pending')}</div><div class="card-b"><div class="ucell" style="margin-bottom:20px"><div class="avatar">${esc(EH.initials(me().name))}</div><div><b>${esc(me().name)}</b><small>${esc(me().username)}</small></div></div><dl class="kv"><dt>Email</dt><dd>${esc(me().email || 'Not provided')}</dd><dt>Contact</dt><dd>${esc(me().phone || 'Not provided')}</dd><dt>License</dt><dd class="mono">${esc(me().license || 'Not provided')}</dd></dl><a class="btn btn-g block" href="#/profile" style="margin-top:20px">${I('user')} Profile &amp; security</a></div></div></div>`;
      root.onclick = event => { const button = event.target.closest('[data-violation]'); if (button) detail(button.dataset.violation); };
    }
  };

  const vehicleView = {
    title: 'My Vehicles',
    render(root, ctx) {
      const cars = vehicles();
      root.innerHTML = pageHead('My Vehicles', 'Only vehicles verified and linked to your ownership account are shown.') + (cars.length ? `<div class="grid g2">${cars.map(car => {
        const history = records().filter(v => Number(v.vehicleId) === Number(car.id)), open = history.filter(v => v.status !== 'Settled').length;
        return `<article class="card card-b"><div class="row between wrap">${EH.plate(car)}${badge(car.reg || 'Registration not specified')}</div><h2 style="font-size:22px;margin-top:20px">${esc(car.make)} ${esc(car.model)}</h2><p class="muted">${esc(car.type)} &middot; ${esc(car.color)}</p><div class="divider"></div><dl class="kv"><dt>MV file number</dt><dd class="mono">${esc(car.mv || 'Not provided')}</dd><dt>Registration expiry</dt><dd>${esc(fmtDate(car.regExpiry))}</dd><dt>Recorded violations</dt><dd>${history.length}</dd><dt>Unsettled citations</dt><dd>${open}</dd></dl><button class="btn btn-s block" type="button" data-history="${Number(car.id)}" style="margin-top:20px">${I('list')} View violation history</button></article>`;
      }).join('')}</div>` : `<div class="card card-b">${empty('No vehicles linked yet', 'Contact the administrator to verify your ownership documents and link your vehicle.')}</div>`) + `<div class="alert al-info sect">${I('lock')}<span>Your account can view its linked vehicles only. Contact the administrator if an ownership record needs correction.</span></div>`;
      root.onclick = event => { const button = event.target.closest('[data-history]'); if (button) { selectedVehicle = button.dataset.history; ctx.go('violations'); } };
    }
  };

  const violations = {
    title: 'My Violations',
    render(root) {
      const cars = vehicles(), all = records();
      let status = 'all', carId = selectedVehicle; selectedVehicle = '';
      root.innerHTML = pageHead('Violation & Case Status', 'Review recorded citations and their current status. Open a citation for its full details.') + `<div class="row between wrap" style="margin-bottom:18px"><div class="tabs" role="group" aria-label="Violation status"><button type="button" class="on" data-status="all" aria-pressed="true">All (${all.length})</button><button type="button" data-status="unsettled" aria-pressed="false">Unsettled (${all.filter(v => v.status !== 'Settled').length})</button><button type="button" data-status="resolved" aria-pressed="false">Resolved (${all.filter(v => v.status === 'Settled').length})</button></div><div class="field"><label class="sr" for="owner-vehicle-filter">Filter by vehicle</label><select class="select" id="owner-vehicle-filter" style="width:auto"><option value="">All vehicles</option>${cars.map(car => `<option value="${Number(car.id)}" ${Number(carId) === Number(car.id) ? 'selected' : ''}>${esc(label(car))}</option>`).join('')}</select></div></div><div id="owner-violations"></div>`;
      const draw = () => {
        const list = all.filter(v => (!carId || Number(v.vehicleId) === Number(carId)) && (status === 'all' || (status === 'resolved' ? v.status === 'Settled' : v.status !== 'Settled')));
        $('#owner-violations', root).innerHTML = list.length ? `<div class="col" style="gap:14px">${list.map(v => `<article class="card card-b"><div class="row between wrap">${EH.plate(vehicle(v.vehicleId), true)}<div class="row wrap">${EH.agencyTag(v.agency)}${state(v.status)}</div></div><h2 style="font-size:18px;margin-top:16px">${esc(category(v.typeId).name)}</h2><p class="muted" style="margin-top:5px">${esc(v.citation)} &middot; ${esc(v.municipality)} &middot; ${esc(fmtDT(v.at))}</p><button type="button" class="btn btn-s" data-violation="${Number(v.id)}" style="margin-top:16px">View citation ${I('arrow-right', 'sm')}</button></article>`).join('')}</div>` : `<div class="card card-b">${empty('No violations found', all.length ? 'No citations match the selected filters.' : 'There are no recorded citations for your linked vehicles.')}</div>`;
      };
      $$('[data-status]', root).forEach(button => button.onclick = () => { status = button.dataset.status; $$('[data-status]', root).forEach(b => { b.classList.toggle('on', b === button); b.setAttribute('aria-pressed', String(b === button)); }); draw(); });
      $('#owner-vehicle-filter', root).onchange = event => { carId = event.target.value; draw(); };
      $('#owner-violations', root).onclick = event => { const button = event.target.closest('[data-violation]'); if (button) detail(button.dataset.violation); };
      draw();
    }
  };

  const guide = {
    title: 'Settlement Guide',
    render(root) {
      const questions = [
        ['Can I pay through eHuli?', 'Online payments are not available through eHuli. Refer to the issuing agency for payment options.'],
        ['What if a record needs correction?', 'Contact the agency shown on your citation. Vehicle owners cannot edit enforcement records.'],
        ['Why is my vehicle not shown?', 'The administrator must verify and link the vehicle to your account. Contact the administrator with your ownership documents.'],
        ['When will a settled citation show as resolved?', 'The status changes after authorized personnel update the official case record. Keep your receipt or supporting reference if you need to inquire.']
      ];
      root.innerHTML = pageHead('Settlement Guide', 'Use your citation and the issuing agency as your reference.') + `<div class="steps">${[['Review the citation', 'Open the citation details and check its issuing agency and current status.'], ['Check the requirements', 'Review the configured document list and confirm the process with the issuing agency.'], ['Contact the agency', 'Use the contact details or office listed on your citation.'], ['Keep your receipt', 'Retain official documents and check the updated case status here.']].map(([title, copy]) => `<div class="card step"><h3>${title}</h3><p>${copy}</p></div>`).join('')}</div><div class="card sect"><div class="card-h"><h3>Frequently asked questions</h3></div><div class="card-b">${questions.map(([question, answer]) => `<div class="acc"><button type="button" aria-expanded="false">${question}${I('chevron-down')}</button><div class="ab">${answer}</div></div>`).join('')}</div></div>`;
      EH.accordion(root);
    }
  };

  EH.ready('owner', () => EH.mount({ role: 'owner', default: 'overview', nav: [
    { section: 'My Portal', items: [{ key: 'overview', label: 'Overview', icon: 'home' }, { key: 'vehicles', label: 'My Vehicles', icon: 'car' }, { key: 'violations', label: 'My Violations', icon: 'file' }] },
    { section: 'Help', items: [{ key: 'guide', label: 'Settlement Guide', icon: 'book' }, { key: 'profile', label: 'Profile & Security', icon: 'user' }] }
  ], views: { overview, vehicles: vehicleView, violations, guide } }));
})();
