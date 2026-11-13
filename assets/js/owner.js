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

  const MUNICIPALITY_COORDS = {
    'Anini-y': [10.4453, 121.9261],
    'Tobias Fornier': [10.5158, 121.9461],
    'Hamtic': [10.7031, 121.9814],
    'San Jose de Buenavista': [10.7450, 121.9414],
    'Sibalom': [10.7886, 122.0175],
    'San Remigio': [10.8331, 122.0867],
    'Belison': [10.8378, 121.9619],
    'Patnongon': [10.9136, 121.9936],
    'Valderrama': [11.0006, 122.1292],
    'Bugasong': [11.0442, 122.0650],
    'Laua-an': [11.1444, 122.0419],
    'Barbaza': [11.1969, 122.0378],
    'Tibiao': [11.2903, 122.0353],
    'Culasi': [11.4275, 122.0558],
    'Sebaste': [11.5861, 122.0947],
    'Pandan': [11.7208, 122.0944],
    'Libertad': [11.7689, 121.9183],
    'Caluya': [11.9317, 121.5478]
  };

  const ANTIQUE_OFFICES = [
    {
      id: 'lto-sanjose',
      name: 'LTO Antique District Office — San Jose de Buenavista',
      agency: 'LTO',
      kind: 'District Office & Cashier',
      municipality: 'San Jose de Buenavista',
      address: 'Precioso St., DPWH Compound, Brgy. 6, San Jose de Buenavista, Antique 5700',
      payAt: 'LTO District Office Cashier & Adjudication Window',
      services: 'LTO Temporary Operator\'s Permits (TOP), contested traffic citations, license redemption, and motor vehicle registration renewal',
      hours: 'Mon–Fri · 8:00 AM – 5:00 PM',
      phone: '0975-714-1392',
      altPhone: '0926-461-3025 · antiqueoffice6@gmail.com',
      lat: 10.7458,
      lng: 121.9422,
      mapQuery: 'LTO Antique District Office Precioso Street San Jose de Buenavista Antique'
    },
    {
      id: 'lto-pandan',
      name: 'LTO Pandan Extension Office — Northern Antique',
      agency: 'LTO',
      kind: 'Extension Office & Cashier',
      municipality: 'Pandan',
      address: 'National Highway, Brgy. Jinalinan, Pandan, Antique 5712',
      payAt: 'LTO Extension Office Cashier & Registration Counter',
      services: 'LTO traffic violation verification, fine settlement for northern Antique motorists, and motor vehicle registration renewal',
      hours: 'Mon–Fri · 8:00 AM – 5:00 PM',
      phone: '0992-992-9654',
      altPhone: '0998-922-6320 · ltopandan@gmail.com',
      lat: 11.7164,
      lng: 122.0968,
      mapQuery: 'LTO Pandan Extension Office Jinalinan Pandan Antique'
    },
    {
      id: 'pnp-appo',
      name: 'Antique Police Provincial Office (APPO) & PHPT',
      agency: 'PNP',
      kind: 'Provincial HQ & Traffic Investigation',
      municipality: 'San Jose de Buenavista',
      address: 'Bugante Point, Brgy. 4, San Jose de Buenavista, Antique 5700',
      payAt: 'Provincial Traffic Investigation Section (fines paid at Municipal/Provincial Treasurer\'s Office)',
      services: 'Forwarded PNP traffic cases, Provincial Highway Patrol Team (PHPT) clearances, and provincial blotter verification',
      hours: '24/7 Operations · Mon–Fri 8:00 AM – 5:00 PM Records',
      phone: '0998-598-6132',
      altPhone: '0908-377-0188',
      lat: 10.7412,
      lng: 121.9365,
      mapQuery: 'Antique Police Provincial Office Bugante Point San Jose de Buenavista Antique'
    },
    {
      id: 'pnp-sanjose',
      name: 'San Jose de Buenavista MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'San Jose de Buenavista',
      address: 'T. Fornier St., Municipal Hall & Town Plaza Compound, Brgy. 4, San Jose de Buenavista, Antique',
      payAt: 'PNP Traffic Enforcement Desk (clearance) & Municipal Treasurer\'s Office Cashier (fine payment)',
      services: 'PNP Traffic Citation Tickets (TCT), municipal traffic ordinance settlements, and Official Receipt issuance',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0998-598-6144',
      altPhone: '0965-815-1205',
      lat: 10.7450,
      lng: 121.9414,
      mapQuery: 'San Jose Municipal Police Station Municipal Hall San Jose de Buenavista Antique'
    },
    {
      id: 'pnp-sibalom',
      name: 'Sibalom MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Sibalom',
      address: 'Venegas St. corner Rizal St., Municipal Hall Compound, Brgy. District II (Poblacion), Sibalom, Antique',
      payAt: 'Sibalom PNP Traffic Desk (clearance) & Sibalom Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Sibalom, municipal traffic fines, and release clearances',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0998-967-3689',
      altPhone: '',
      lat: 10.7886,
      lng: 122.0175,
      mapQuery: 'Sibalom Municipal Police Station Municipal Hall Sibalom Antique'
    },
    {
      id: 'pnp-hamtic',
      name: 'Hamtic MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Hamtic',
      address: 'Iloilo–Antique National Road fronting Hamtic Town Plaza, Brgy. Poblacion 1, Hamtic, Antique',
      payAt: 'Hamtic PNP Traffic Desk (clearance) & Hamtic Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Hamtic, municipal ordinance penalties, and official receipts',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0939-344-6939',
      altPhone: '0998-967-3681',
      lat: 10.7031,
      lng: 121.9814,
      mapQuery: 'Hamtic Municipal Police Station Municipal Hall Hamtic Antique'
    },
    {
      id: 'pnp-belison',
      name: 'Belison MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Belison',
      address: 'Western Nautical Highway, Municipal Hall Compound, Brgy. Poblacion, Belison, Antique',
      payAt: 'Belison PNP Traffic Desk (clearance) & Belison Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Belison and municipal traffic ordinance settlements',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0927-849-3625',
      altPhone: '0998-967-3677',
      lat: 10.8378,
      lng: 121.9619,
      mapQuery: 'Belison Municipal Police Station Municipal Hall Belison Antique'
    },
    {
      id: 'pnp-sanremigio',
      name: 'San Remigio MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'San Remigio',
      address: 'Municipal Hall Compound, Brgy. Poblacion, San Remigio, Antique',
      payAt: 'San Remigio PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in San Remigio and municipal ordinance fine payments',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0930-241-0726',
      altPhone: '',
      lat: 10.8331,
      lng: 122.0867,
      mapQuery: 'San Remigio Municipal Police Station Municipal Hall San Remigio Antique'
    },
    {
      id: 'pnp-patnongon',
      name: 'Patnongon MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Patnongon',
      address: 'Real St., Municipal Hall Compound, Brgy. Poblacion, Patnongon, Antique',
      payAt: 'Patnongon PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Patnongon and municipal traffic fine payments',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0917-717-9529',
      altPhone: '',
      lat: 10.9136,
      lng: 121.9936,
      mapQuery: 'Patnongon Municipal Police Station Municipal Hall Patnongon Antique'
    },
    {
      id: 'pnp-valderrama',
      name: 'Valderrama MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Valderrama',
      address: 'Municipal Hall Compound, Brgy. Ubos (Poblacion), Valderrama, Antique',
      payAt: 'Valderrama PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Valderrama and municipal ordinance fine payments',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0927-936-6327',
      altPhone: '',
      lat: 11.0006,
      lng: 122.1292,
      mapQuery: 'Valderrama Municipal Police Station Municipal Hall Valderrama Antique'
    },
    {
      id: 'pnp-bugasong',
      name: 'Bugasong MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Bugasong',
      address: 'Ilaya St., Municipal Hall Compound near Public Market, Brgy. Centro Ilaya, Bugasong, Antique',
      payAt: 'Bugasong PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Bugasong and municipal traffic ordinance settlements',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0975-025-2285',
      altPhone: '0998-967-3678',
      lat: 11.0442,
      lng: 122.0650,
      mapQuery: 'Bugasong Municipal Police Station Municipal Hall Bugasong Antique'
    },
    {
      id: 'pnp-lauaan',
      name: 'Laua-an MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Laua-an',
      address: 'Western Nautical Highway, Municipal Hall Compound, Brgy. Poblacion, Laua-an, Antique',
      payAt: 'Laua-an PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Laua-an and municipal traffic fine payments',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0926-116-0449',
      altPhone: '',
      lat: 11.1444,
      lng: 122.0419,
      mapQuery: 'Laua-an Municipal Police Station Municipal Hall Laua-an Antique'
    },
    {
      id: 'pnp-barbaza',
      name: 'Barbaza MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Barbaza',
      address: 'National Highway, Municipal Hall Compound, Brgy. Poblacion, Barbaza, Antique',
      payAt: 'Barbaza PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Barbaza and municipal ordinance fine payments',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0917-386-4411',
      altPhone: '',
      lat: 11.1969,
      lng: 122.0378,
      mapQuery: 'Barbaza Municipal Police Station Municipal Hall Barbaza Antique'
    },
    {
      id: 'pnp-tibiao',
      name: 'Tibiao MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Tibiao',
      address: 'National Highway, Municipal Hall Compound, Brgy. Poblacion, Tibiao, Antique',
      payAt: 'Tibiao PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Tibiao and municipal traffic ordinance settlements',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0998-598-6148',
      altPhone: '0998-967-3690',
      lat: 11.2903,
      lng: 122.0353,
      mapQuery: 'Tibiao Municipal Police Station Municipal Hall Tibiao Antique'
    },
    {
      id: 'pnp-culasi',
      name: 'Culasi MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Culasi',
      address: 'National Highway corner Centro Poblacion, Municipal Hall Compound, Culasi, Antique',
      payAt: 'Culasi PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Culasi and municipal traffic fine payments',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '036-277-8066',
      altPhone: '',
      lat: 11.4275,
      lng: 122.0558,
      mapQuery: 'Culasi Municipal Police Station Municipal Hall Culasi Antique'
    },
    {
      id: 'pnp-sebaste',
      name: 'Sebaste MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Sebaste',
      address: 'National Highway, Municipal Hall Compound, Brgy. Poblacion, Sebaste, Antique',
      payAt: 'Sebaste PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Sebaste and municipal traffic ordinance settlements',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0998-598-6146',
      altPhone: '0998-967-3688',
      lat: 11.5861,
      lng: 122.0947,
      mapQuery: 'Sebaste Municipal Police Station Municipal Hall Sebaste Antique'
    },
    {
      id: 'pnp-pandan',
      name: 'Pandan MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Pandan',
      address: 'Pandan–Libertad National Road, Municipal Hall Compound, Brgy. Centro Norte, Pandan, Antique',
      payAt: 'Pandan PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Pandan and municipal traffic fine payments',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '036-278-9066',
      altPhone: '',
      lat: 11.7208,
      lng: 122.0944,
      mapQuery: 'Pandan Municipal Police Station Municipal Hall Pandan Antique'
    },
    {
      id: 'pnp-libertad',
      name: 'Libertad MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Libertad',
      address: 'Municipal Hall Compound, Brgy. Centro Poblacion, Libertad, Antique',
      payAt: 'Libertad PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Libertad and municipal traffic ordinance settlements',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '036-278-1506',
      altPhone: '',
      lat: 11.7689,
      lng: 121.9183,
      mapQuery: 'Libertad Municipal Police Station Municipal Hall Libertad Antique'
    },
    {
      id: 'pnp-caluya',
      name: 'Caluya MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Caluya',
      address: 'Municipal Hall Compound, Brgy. Poblacion, Caluya Island, Antique',
      payAt: 'Caluya PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Caluya and island municipal traffic ordinance settlements',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0919-931-1460',
      altPhone: '',
      lat: 11.9317,
      lng: 121.5478,
      mapQuery: 'Caluya Municipal Police Station Municipal Hall Caluya Antique'
    },
    {
      id: 'pnp-tobiasfornier',
      name: 'Tobias Fornier (Dao) MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Tobias Fornier',
      address: 'Iloilo–Antique National Road, Municipal Hall Compound, Brgy. Poblacion Norte, Tobias Fornier, Antique',
      payAt: 'Tobias Fornier PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Tobias Fornier and municipal traffic fine payments',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0910-641-3330',
      altPhone: '',
      lat: 10.5158,
      lng: 121.9461,
      mapQuery: 'Tobias Fornier Municipal Police Station Municipal Hall Tobias Fornier Antique'
    },
    {
      id: 'pnp-aniniy',
      name: 'Anini-y MPS & Municipal Treasurer\'s Office',
      agency: 'PNP',
      kind: 'MPS & Municipal Treasurer',
      municipality: 'Anini-y',
      address: 'National Coastal Road, Municipal Hall Compound, Brgy. Poblacion, Anini-y, Antique',
      payAt: 'Anini-y PNP Traffic Desk (clearance) & Municipal Treasurer\'s Office Cashier (payment)',
      services: 'PNP Traffic Citation Tickets (TCT) issued in Anini-y and municipal traffic ordinance settlements',
      hours: '24/7 PNP Desk · Mon–Fri 8:00 AM – 5:00 PM MTO Cashier',
      phone: '0921-290-4820',
      altPhone: '0956-182-8306',
      lat: 10.4453,
      lng: 121.9261,
      mapQuery: 'Anini-y Municipal Police Station Municipal Hall Anini-y Antique'
    }
  ];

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
    return ANTIQUE_OFFICES.find(o => o.agency === 'PNP' && o.kind === 'MPS & Municipal Treasurer' && o.municipality === mun)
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
      <div><div class="alert ${resolved ? 'al-ok' : 'al-warn'}">${I(resolved ? 'check-circle' : 'info')}<span>${resolved ? 'This citation is marked resolved.' : 'This citation has not been marked resolved. Refer to the issuing agency for the next step.'}</span></div><h3 style="font-size:16px;margin:20px 0 12px">Where to settle &amp; pay in Antique</h3><dl class="kv"><dt>Nearest office</dt><dd><b>${esc(office.name)}</b></dd><dt>Address</dt><dd>${esc(office.address)}</dd><dt>Where to pay</dt><dd>${esc(office.payAt)}</dd><dt>Contact &amp; hours</dt><dd>${esc(office.phone)} &middot; ${esc(office.hours)}</dd></dl><h3 style="font-size:16px;margin:20px 0 12px">Documents &amp; instructions</h3>${(type.docs || []).length ? `<ul class="checklist">${type.docs.map(doc => `<li>${I('check-circle', 'sm')}<span>${esc(doc)}</span></li>`).join('')}</ul>` : '<p class="muted">Confirm the required documents with the issuing agency.</p>'}<p class="hint" style="margin-top:16px">${esc(type.note || 'Use the contact information or office listed on your citation. Keep your official receipts and supporting documents.')}</p><button type="button" class="btn btn-s block" id="modal-locate-office" style="margin-top:16px">${I('pin')} Open in Settlement Guide (${esc(v.municipality)})</button><div class="alert al-info" style="margin-top:18px">${I('lock')}<span>Official case records can only be updated by authorized personnel.</span></div></div></div>`,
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
          return `<article class="card card-b"><div class="row between wrap">${EH.plate(vehicle(v.vehicleId), true)}<div class="row wrap">${EH.agencyTag(v.agency)}${state(v.status)}</div></div><h2 style="font-size:18px;margin-top:16px">${esc(category(v.typeId).name)}</h2><p class="muted" style="margin-top:5px">${esc(v.citation)} &middot; ${esc(v.municipality)} &middot; ${esc(fmtDT(v.at))}</p><p class="hint" style="margin-top:8px">${I('pin', 'sm')} <b>Settle &amp; pay:</b> ${esc(office.name)} (${esc(office.payAt)})</p><div class="row wrap" style="margin-top:16px"><button type="button" class="btn btn-s" data-violation="${Number(v.id)}">View citation ${I('arrow-right', 'sm')}</button><button type="button" class="btn btn-g sm" data-guide-citation="${Number(v.id)}">${I('pin', 'sm')} Settlement Guide (${esc(v.municipality)})</button></div></article>`;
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
      const defaultMunicipality = (preset && preset.municipality)
        || (unsettled[0] && unsettled[0].municipality)
        || (me().municipality && MUNICIPALITY_COORDS[me().municipality] ? me().municipality : 'San Jose de Buenavista');

      let nearMunicipality = defaultMunicipality;
      let agencyFilter = (preset && preset.agency) || 'all';
      let radiusFilter = 'all';
      let query = '';
      let activeCitationId = preset && preset.citationId ? Number(preset.citationId) : 0;
      let gpsPoint = null;

      const questions = [
        ['Can I pay through eHuli?', 'Online payments are not available through eHuli. Settle and pay in person at the official LTO Cashier or Municipal Treasurer\'s Office (MTO) listed in the nearby directory above.'],
        ['Where do I pay an LTO vs. PNP citation in Antique?', 'LTO Temporary Operator\'s Permits (TOP) are settled and paid at the LTO Antique District Office Cashier in San Jose de Buenavista (Precioso St., DPWH Compound, Brgy. 6) or at the LTO Pandan Extension Office in Brgy. Jinalinan, Pandan. PNP Traffic Citation Tickets (TCT) are verified at the issuing PNP Municipal Police Station Traffic Desk and paid at the Municipal Treasurer\'s Office (MTO) in that municipality\'s Municipal Hall Compound.'],
        ['What if a record needs correction?', 'Contact the agency shown on your citation. Vehicle owners cannot edit enforcement records.'],
        ['Why is my vehicle not shown?', 'The administrator must verify and link the vehicle to your account. Contact the administrator with your ownership documents.'],
        ['When will a settled citation show as resolved?', 'The status changes after authorized personnel update the official case record. Keep your receipt or supporting reference if you need to inquire.']
      ];

      const ltoCount = ANTIQUE_OFFICES.filter(o => o.agency === 'LTO').length;
      const pnpCount = ANTIQUE_OFFICES.filter(o => o.agency === 'PNP').length;

      root.innerHTML = pageHead('Settlement Guide', 'Use your citation and issuing agency as your reference, and search nearby offices in Antique to know where to settle or pay your traffic violations.') +
        `<div class="steps">${[
          ['Review the citation', 'Open the citation details and check its issuing agency (LTO or PNP), municipality, and current status.'],
          ['Check the requirements', 'Bring your original Citation Ticket / TOP, valid Driver\'s License, and current Vehicle OR/CR.'],
          ['Visit the settlement office', 'Use the nearby Antique directory below to locate the right LTO Cashier or PNP & Municipal Treasurer\'s Office.'],
          ['Keep your receipt', 'Retain your Official Receipt (OR) and release clearance while authorized personnel update your case status.']
        ].map(([title, copy]) => `<div class="card step"><h3>${title}</h3><p>${copy}</p></div>`).join('')}</div>` +

        `<div class="grid g2 sect">
          <div class="card card-b agency-settle-card">
            <div class="row between wrap" style="margin-bottom:10px">${EH.agencyTag('LTO')}${badge('Within 15 days of apprehension', 'warn')}</div>
            <h2 style="font-size:18px;margin-bottom:6px">Where to Settle LTO Citations (TOP)</h2>
            <p class="muted" style="font-size:13.5px;margin-bottom:12px">Citations issued by LTO personnel under a Temporary Operator's Permit (TOP) or national traffic laws (RA 4136, RA 8750, RA 10054, JAO 2014-01):</p>
            <ul class="checklist">
              <li>${I('check-circle', 'sm')}<span><b>South &amp; Central Antique:</b> Pay at the <b>LTO Antique District Office Cashier</b> (Precioso St., DPWH Compound, Brgy. 6, San Jose de Buenavista).</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Northern Antique:</b> Verify and settle at the <b>LTO Pandan Extension Office Cashier</b> (National Highway, Brgy. Jinalinan, Pandan).</span></li>
            </ul>
          </div>
          <div class="card card-b agency-settle-card">
            <div class="row between wrap" style="margin-bottom:10px">${EH.agencyTag('PNP')}${badge('Within 72 hours / ticket period', 'info')}</div>
            <h2 style="font-size:18px;margin-bottom:6px">Where to Settle PNP Citations (TCT)</h2>
            <p class="muted" style="font-size:13.5px;margin-bottom:12px">Citations issued by PNP Municipal Traffic Enforcement Units under municipal ordinances or Traffic Citation Tickets (TCT):</p>
            <ul class="checklist">
              <li>${I('check-circle', 'sm')}<span><b>Step 1 — Clearance:</b> Present your citation at the issuing <b>PNP Municipal Police Station (Traffic Desk)</b> in the municipality where apprehended.</span></li>
              <li>${I('check-circle', 'sm')}<span><b>Step 2 — Payment:</b> Pay the prescribed fine at the <b>Municipal Treasurer's Office (MTO) Cashier</b> inside the Municipal Hall Compound and return the Official Receipt.</span></li>
            </ul>
          </div>
        </div>` +

        `<section class="card sect" id="nearby-settlement-card" aria-labelledby="nearby-heading">
          <div class="card-h">
            <div>
              <h2 id="nearby-heading" style="font-size:18px">Search nearby settlement &amp; payment offices in Antique</h2>
              <p>Locate the nearest LTO Cashier, PNP Municipal Police Station, and Municipal Treasurer's Office across all 18 municipalities of Antique.</p>
            </div>
            <div class="row wrap">
              <button type="button" class="btn btn-s sm" id="nearby-gps-btn">${I('pin', 'sm')} Use my location</button>
              <button type="button" class="btn btn-g sm" id="nearby-reset-btn">Reset filters</button>
            </div>
          </div>
          <div class="card-b">
            ${unsettled.length ? `<div class="nearby-citation-bar" id="nearby-citation-bar">
              <div class="nearby-citation-label">${I('info', 'sm')}<span><b>Your unsettled citations (${unsettled.length}):</b> Select a citation to match its exact settlement &amp; payment office in Antique:</span></div>
              <div class="chips">
                ${unsettled.map(c => `<button type="button" class="chip ${Number(activeCitationId) === Number(c.id) ? 'on' : ''}" data-match-citation="${Number(c.id)}" aria-pressed="${Number(activeCitationId) === Number(c.id)}">${esc(c.citation)} &middot; ${esc(c.agency)} &middot; ${esc(c.municipality)}</button>`).join('')}
              </div>
            </div>` : ''}

            <div class="nearby-controls">
              <div class="field">
                <label for="nearby-search">Search office, municipality, street, or service</label>
                <div class="iwrap">${I('search')}<input class="input" type="search" id="nearby-search" placeholder="e.g. San Jose, Sibalom, Pandan, LTO Cashier, MTO, TOP…"></div>
              </div>
              <div class="field">
                <label for="nearby-municipality">Near municipality in Antique</label>
                <select class="select" id="nearby-municipality">
                  <option value="">All of Antique (A–Z)</option>
                  ${municipalities.map(m => `<option value="${esc(m)}" ${m === nearMunicipality ? 'selected' : ''}>Near ${esc(m)}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="nearby-radius">Distance / proximity</label>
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
                <button type="button" class="${agencyFilter === 'LTO' ? 'on' : ''}" data-office-agency="LTO" aria-pressed="${agencyFilter === 'LTO'}">LTO Cashier &amp; Offices (${ltoCount})</button>
                <button type="button" class="${agencyFilter === 'PNP' ? 'on' : ''}" data-office-agency="PNP" aria-pressed="${agencyFilter === 'PNP'}">PNP &amp; Municipal Treasurer (${pnpCount})</button>
              </div>
              <span class="hint" id="nearby-count" aria-live="polite"></span>
            </div>

            <div id="nearby-summary" class="nearby-summary-bar" role="status" aria-live="polite"></div>
            <div id="nearby-results" class="office-grid"></div>
          </div>
        </section>` +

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

        const withDist = ANTIQUE_OFFICES.map(office => ({
          ...office,
          distance: refCoords ? kmBetween(refCoords.lat, refCoords.lng, office.lat, office.lng) : null
        }));

        const ltoOffices = withDist.filter(o => o.agency === 'LTO').sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));
        const nearestLto = ltoOffices[0] || withDist[0];
        const localPnp = refCoords
          ? withDist.find(o => o.agency === 'PNP' && o.kind === 'MPS & Municipal Treasurer' && o.municipality === refCoords.municipality)
          : null;

        const activeCitation = unsettled.find(c => Number(c.id) === Number(activeCitationId)) || null;
        const recommendedIds = new Set();
        if (activeCitation) {
          if (activeCitation.agency === 'LTO') {
            recommendedIds.add(nearestLto.id);
          } else {
            const citePnp = withDist.find(o => o.agency === 'PNP' && o.kind === 'MPS & Municipal Treasurer' && o.municipality === activeCitation.municipality);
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
              if (office.distance > maxKm && !(agencyFilter === 'LTO' && isRecommendedLto)) return false;
            }
          }
          if (q) {
            const haystack = `${office.name} ${office.municipality} ${office.agency} ${office.kind} ${office.address} ${office.payAt} ${office.services} ${office.phone} ${office.altPhone}`.toLowerCase();
            if (!haystack.includes(q)) return false;
          }
          return true;
        });

        filtered.sort((a, b) => {
          const aRec = recommendedIds.has(a.id) ? 1 : 0;
          const bRec = recommendedIds.has(b.id) ? 1 : 0;
          if (aRec !== bRec) return bRec - aRec;
          if (refCoords) return (a.distance ?? 999) - (b.distance ?? 999);
          if (a.agency !== b.agency) return a.agency === 'LTO' ? -1 : 1;
          return a.municipality.localeCompare(b.municipality);
        });

        countEl.textContent = `Showing ${filtered.length} of ${ANTIQUE_OFFICES.length} settlement offices in Antique`;

        if (activeCitation) {
          const targetOffice = activeCitation.agency === 'LTO'
            ? nearestLto
            : (withDist.find(o => o.agency === 'PNP' && o.kind === 'MPS & Municipal Treasurer' && o.municipality === activeCitation.municipality) || localPnp || nearestLto);
          const distText = targetOffice && targetOffice.distance != null
            ? (targetOffice.municipality === activeCitation.municipality ? `located in ${activeCitation.municipality}` : `approx. ${targetOffice.distance.toFixed(1)} km from ${activeCitation.municipality}`)
            : '';
          summaryEl.innerHTML = `<div class="alert al-ok" style="margin:0">${I('pin')}<div><b>Where to settle citation ${esc(activeCitation.citation)} (${esc(activeCitation.agency)} &middot; ${esc(activeCitation.municipality)}):</b> Proceed to <b>${esc(targetOffice.name)}</b> (${esc(distText)}) — <span>${esc(targetOffice.payAt)}</span> at <span>${esc(targetOffice.address)}</span>.</div></div>`;
        } else if (refCoords) {
          const ltoDist = nearestLto.municipality === refCoords.municipality
            ? `in ${refCoords.municipality}`
            : `${nearestLto.distance.toFixed(1)} km away in ${nearestLto.municipality}`;
          const pnpNote = localPnp
            ? `For PNP/municipal citations in <b>${esc(refCoords.municipality)}</b>, visit <b>${esc(localPnp.name)}</b>.`
            : '';
          summaryEl.innerHTML = `<div class="alert al-info" style="margin:0">${I('pin')}<div>Showing offices sorted by distance from <b>${esc(refCoords.label)}</b>. Nearest LTO payment office: <b>${esc(nearestLto.name)}</b> (${esc(ltoDist)}). ${pnpNote}</div></div>`;
        } else {
          summaryEl.innerHTML = `<div class="alert al-info" style="margin:0">${I('info')}<div>Showing all <b>${ANTIQUE_OFFICES.length} official settlement &amp; payment offices</b> across the 18 municipalities of Antique. Select a municipality above or click <b>Use my location</b> to sort by nearest distance.</div></div>`;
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
              : badge(`${office.distance.toFixed(1)} km from ${refCoords.municipality}`, office.distance <= 15 ? 'info' : 'mute'))
            : badge(office.municipality, 'mute');
          const recBadge = isRec
            ? badge(office.agency === 'LTO' ? 'Nearest LTO Cashier' : 'Recommended Office', 'ok')
            : '';
          const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(office.mapQuery || (office.name + ' ' + office.address))}`;
          const dialPhone = office.phone ? office.phone.replace(/[^0-9+]/g, '') : '';

          return `<article class="card card-b office-card ${isRec ? 'recommended' : ''}" data-office-id="${esc(office.id)}">
            <div class="office-head">
              <div class="row wrap" style="gap:6px">${EH.agencyTag(office.agency)}${badge(office.kind, office.agency === 'LTO' ? 'warn' : 'info')}</div>
              <div class="row wrap" style="gap:6px">${recBadge}${distBadge}</div>
            </div>
            <h3 class="office-title">${esc(office.name)}</h3>
            <p class="office-sub">${I('pin', 'sm')}<span><b>${esc(office.municipality)}</b>, Province of Antique</span></p>
            <dl class="kv office-kv">
              <dt>Address</dt><dd>${esc(office.address)}</dd>
              <dt>Where to pay</dt><dd><b>${esc(office.payAt)}</b></dd>
              <dt>Services</dt><dd>${esc(office.services)}</dd>
              <dt>Office hours</dt><dd>${esc(office.hours)}</dd>
              <dt>Contact</dt><dd class="mono">${esc(office.phone || 'Walk-in inquiry')}${office.altPhone ? ` &middot; <span class="muted">${esc(office.altPhone)}</span>` : ''}</dd>
            </dl>
            <div class="office-actions">
              <a class="btn btn-p sm" href="${esc(mapsUrl)}" target="_blank" rel="noopener noreferrer">${I('pin', 'sm')} Directions / Map</a>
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
            EH.toast('Unable to read GPS location. Showing offices near ' + (nearMunicipality || 'San Jose de Buenavista') + '.', 'warn');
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
