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
  let selectedGuideFilter = null;

  const { municipalities: MUNICIPALITY_COORDS, offices: ANTIQUE_OFFICES } = EH.settlement;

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
      html: `<div class="row between wrap" style="margin-bottom:18px">${EH.plate(car)}<div class="row wrap">${state(v.status)}${badge(v.status)}</div></div><h2 style="font-size:22px;margin-bottom:6px">${esc(type.name)}</h2><p class="mono muted" style="margin-bottom:20px">${esc(v.citation)}</p>
      <div class="grid g2"><div><dl class="kv"><dt>Date &amp; time</dt><dd>${esc(fmtDT(v.at))}</dd><dt>Location</dt><dd>${esc(v.location)}, ${esc(v.municipality)}</dd><dt>Issuing agency</dt><dd>${EH.agencyTag(v.agency)}</dd><dt>Vehicle</dt><dd>${esc(car.make)} ${esc(car.model)}</dd><dt>Penalty information</dt><dd>${esc(type.penalty || 'Contact the issuing agency for assessment.')}</dd><dt>Remarks</dt><dd>${esc(v.remarks || 'None')}</dd></dl><div class="divider"></div><h3 style="font-size:16px;margin-bottom:14px">Case progress</h3><div class="tl">${[...(v.history || [])].reverse().map(h => `<div class="tl-i ${h.status === 'Settled' ? 'ok' : 'warn'}"><b>${esc(h.status)}</b><small>${esc(fmtDT(h.at))}</small><p>${esc(h.note || '')}</p></div>`).join('') || '<p class="muted">No status history is available.</p>'}</div></div>
      <div><div class="alert ${resolved ? 'al-ok' : 'al-warn'}">${I(resolved ? 'check-circle' : 'info')}<span>${resolved ? 'This citation is marked resolved.' : 'This citation has not been marked resolved. Refer to the issuing agency for the next step.'}</span></div><h3 style="font-size:16px;margin:20px 0 12px">Antique settlement inquiry</h3><dl class="kv"><dt>Inquiry office</dt><dd><b>${esc(office.name)}</b></dd><dt>Address</dt><dd>${esc(office.address)}</dd><dt>Payment guidance</dt><dd>${esc(office.payAt)}</dd><dt>Contact &amp; hours</dt><dd>${esc(office.phone || 'Use the contact on your ticket.')} &middot; ${esc(office.hours)}</dd><dt>Directory source</dt><dd><a href="${esc(office.sourceURL)}" target="_blank" rel="noopener noreferrer">${esc(office.sourceTitle)} (${esc(office.sourceDate)})</a></dd></dl><h3 style="font-size:16px;margin:20px 0 12px">Documents &amp; instructions</h3>${(type.docs || []).length ? `<ul class="checklist">${type.docs.map(doc => `<li>${I('check-circle', 'sm')}<span>${esc(doc)}</span></li>`).join('')}</ul>` : '<p class="muted">Confirm the required documents with the issuing agency.</p>'}<p class="hint" style="margin-top:16px">${esc(type.note || 'Use the contact information or office listed on your citation. Keep your official receipts and supporting documents.')}</p><button type="button" class="btn btn-s block" id="modal-locate-office" style="margin-top:16px">${I('pin')} Open in Settlement Guide (${esc(v.municipality)})</button><div class="alert al-info" style="margin-top:18px">${I('lock')}<span>Official case records can only be updated by authorized personnel.</span></div></div></div>`,
      buttons: [{ label: 'Close', cls: 'btn-p' }],
      onMount(ov, close) {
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
    render(root) {
      const cars = vehicles(), all = records(), unresolved = all.filter(v => v.status !== 'Settled').length;
      root.innerHTML = `<div class="hero"><h1>Welcome, ${esc(me().name)}</h1><p>Review your linked vehicles, recorded violations, and case statuses in one place.</p><div class="row wrap" style="margin-top:18px"><a class="btn btn-p" href="#/vehicles">${I('car')} My vehicles</a><a class="btn btn-g" href="#/violations">${I('list')} My violations</a><a class="btn btn-g" href="#/guide">${I('pin')} Settlement Guide</a></div></div>
        ${unresolved ? `<div class="alert al-warn sect">${I('info')}<span>You have <b>${unresolved} unsettled citation${unresolved === 1 ? '' : 's'}</b>. Review the citation details for the issuing agency and case status, or check the <a href="#/guide"><b>Settlement Guide</b></a> to find nearby payment offices in Antique.</span></div>` : ''}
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
    render(root, ctx) {
      const cars = vehicles(), all = records();
      let status = 'all', carId = selectedVehicle; selectedVehicle = '';
      root.innerHTML = pageHead('Violation & Case Status', 'Review recorded citations and their current status. Open a citation for its full details and Antique settlement office.') + `<div class="row between wrap" style="margin-bottom:18px"><div class="tabs" role="group" aria-label="Violation status"><button type="button" class="on" data-status="all" aria-pressed="true">All (${all.length})</button><button type="button" data-status="unsettled" aria-pressed="false">Unsettled (${all.filter(v => v.status !== 'Settled').length})</button><button type="button" data-status="resolved" aria-pressed="false">Resolved (${all.filter(v => v.status === 'Settled').length})</button></div><div class="field"><label class="sr" for="owner-vehicle-filter">Filter by vehicle</label><select class="select" id="owner-vehicle-filter" style="width:auto"><option value="">All vehicles</option>${cars.map(car => `<option value="${Number(car.id)}" ${Number(carId) === Number(car.id) ? 'selected' : ''}>${esc(label(car))}</option>`).join('')}</select></div></div><div id="owner-violations"></div>`;
      const draw = () => {
        const list = all.filter(v => (!carId || Number(v.vehicleId) === Number(carId)) && (status === 'all' || (status === 'resolved' ? v.status === 'Settled' : v.status !== 'Settled')));
        $('#owner-violations', root).innerHTML = list.length ? `<div class="col" style="gap:14px">${list.map(v => {
          const office = recommendedOfficeForCitation(v);
          return `<article class="card card-b"><div class="row between wrap">${EH.plate(vehicle(v.vehicleId), true)}<div class="row wrap">${EH.agencyTag(v.agency)}${state(v.status)}</div></div><h2 style="font-size:18px;margin-top:16px">${esc(category(v.typeId).name)}</h2><p class="muted" style="margin-top:5px">${esc(v.citation)} &middot; ${esc(v.municipality)} &middot; ${esc(fmtDT(v.at))}</p><p class="hint" style="margin-top:8px">${I('pin', 'sm')} <b>Settlement inquiry:</b> ${esc(office.name)} (${esc(office.payAt)})</p><div class="row wrap" style="margin-top:16px"><button type="button" class="btn btn-s" data-violation="${Number(v.id)}">View citation ${I('arrow-right', 'sm')}</button><button type="button" class="btn btn-g sm" data-guide-citation="${Number(v.id)}">${I('pin', 'sm')} Settlement Guide (${esc(v.municipality)})</button></div></article>`;
        }).join('')}</div>` : `<div class="card card-b">${empty('No violations found', all.length ? 'No citations match the selected filters.' : 'There are no recorded citations for your linked vehicles.')}</div>`;
      };
      $$('[data-status]', root).forEach(button => button.onclick = () => { status = button.dataset.status; $$('[data-status]', root).forEach(b => { b.classList.toggle('on', b === button); b.setAttribute('aria-pressed', String(b === button)); }); draw(); });
      $('#owner-vehicle-filter', root).onchange = event => { carId = event.target.value; draw(); };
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
            <div class="row between wrap" style="margin-bottom:10px">${EH.agencyTag('LTO')}${badge('TOP / e-TOP', 'warn')}</div>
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
              <button type="button" class="btn btn-s sm" id="nearby-gps-btn">${I('pin', 'sm')} Use my location</button>
              <button type="button" class="btn btn-g sm" id="nearby-reset-btn">Reset filters</button>
            </div>
          </div>
          <div class="card-b">
            ${unsettled.length ? `<div class="nearby-citation-bar" id="nearby-citation-bar">
              <div class="nearby-citation-label">${I('info', 'sm')}<span><b>Your unsettled citations (${unsettled.length}):</b> Select one to find a relevant inquiry office. The ticket's designated settlement venue takes priority.</span></div>
              <div class="chips">
                ${unsettled.map(c => `<button type="button" class="chip ${Number(activeCitationId) === Number(c.id) ? 'on' : ''}" data-match-citation="${Number(c.id)}" aria-pressed="${Number(activeCitationId) === Number(c.id)}">${esc(c.citation)} &middot; ${esc(c.agency)} &middot; ${esc(c.municipality)}</button>`).join('')}
              </div>
            </div>` : ''}

            <div class="nearby-controls">
              <div class="field">
                <label for="nearby-search">Search office, municipality, or service</label>
                <div class="iwrap">${I('search')}<input class="input" type="search" id="nearby-search" placeholder="e.g. San Jose, Sibalom, Pandan, TOP"></div>
              </div>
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

            <div class="row between wrap" style="margin-top:16px;gap:12px">
              <div class="tabs" role="group" aria-label="Filter offices by issuing agency">
                <button type="button" class="${agencyFilter === 'all' ? 'on' : ''}" data-office-agency="all" aria-pressed="${agencyFilter === 'all'}">All Offices (${ANTIQUE_OFFICES.length})</button>
                <button type="button" class="${agencyFilter === 'LTO' ? 'on' : ''}" data-office-agency="LTO" aria-pressed="${agencyFilter === 'LTO'}">LTO offices (${ltoCount})</button>
                <button type="button" class="${agencyFilter === 'PNP' ? 'on' : ''}" data-office-agency="PNP" aria-pressed="${agencyFilter === 'PNP'}">Police inquiries (${pnpCount})</button>
              </div>
              <span class="hint" id="nearby-count" aria-live="polite"></span>
            </div>

            <div id="nearby-summary" class="nearby-summary-bar" role="status" aria-live="polite"></div>
            <p class="hint nearby-distance-note">Distances estimate a straight line to municipality centers, not exact office locations or travel time. Road and ferry routes can differ, especially for Caluya. Directions opens Google Maps for the named office. Your location is used on this page to sort results and is not saved.</p>
            <div id="nearby-results" class="office-grid"></div>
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
      const resultsEl = $('#nearby-results', root);
      const countEl = $('#nearby-count', root);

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
            </div>
          </article>`;
        }).join('');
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
        if (!navigator.geolocation) {
          EH.toast('Geolocation is not supported by this browser. Select your municipality in Antique instead.', 'warn');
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
              EH.toast('Your location is outside the Antique search area. Select a municipality instead.', 'warn');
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
            EH.toast(`Sorted offices nearest to ${nearest.name}, Antique`);
          },
          () => {
            gpsBtn.disabled = false;
            gpsBtn.removeAttribute('aria-busy');
            EH.toast('Unable to read your location. Select a municipality in Antique to find nearby offices.', 'warn');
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
        syncAgencyTabs();
        syncCitationChips();
        drawOffices();
      };

      drawOffices();
      EH.accordion(root);
    }
  };

  EH.ready('owner', () => EH.mount({ role: 'owner', default: 'overview', nav: [
    { section: 'My Portal', items: [{ key: 'overview', label: 'Overview', icon: 'home' }, { key: 'vehicles', label: 'My Vehicles', icon: 'car' }, { key: 'violations', label: 'My Violations', icon: 'file' }] },
    { section: 'Help', items: [{ key: 'guide', label: 'Settlement Guide', icon: 'book' }, { key: 'profile', label: 'Profile & Security', icon: 'user' }] }
  ], views: { overview, vehicles: vehicleView, violations, guide } }));
})();
