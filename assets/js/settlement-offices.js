/* eHuli - sourced Antique office references for the Settlement Guide. */
(function () {
  const EH = (window.EH = window.EH || {});
  const municipalities = {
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
  const ltoDirectory = 'https://lto.gov.ph/wp-content/uploads/2025/02/LTO-R6-Directory-2025-1.pdf';
  const pnpDirectory = 'https://itms.pnp.gov.ph/wp-content/uploads/2025/04/PRO-6.pdf';
  const phptCharter = 'https://sdnppo.pro13.pnp.gov.ph/wp-content/uploads/2022/07/UPDATED-PNP-CITIZENS-CHARTER-B-1.pdf';
  const locationNote = 'Approximate municipality center; use Directions to locate the office.';
  const office = details => {
    const [lat, lng] = municipalities[details.municipality];
    return { altPhone: '', lat, lng, locationNote, ...details };
  };
  const offices = [
    office({
      id: 'lto-sanjose',
      name: 'LTO Antique District Office - San Jose de Buenavista',
      agency: 'LTO',
      kind: 'District office inquiry',
      municipality: 'San Jose de Buenavista',
      address: 'DPWH Compound, Barangay 6, San Jose de Buenavista, Antique. Confirm the current entrance before visiting.',
      payAt: 'Confirm the handling office and authorized LTO collecting officer or cashier for your case.',
      services: 'Ask about your TOP/e-TOP, adjudication, LETAS processing, assessed fines, and release requirements.',
      hours: 'Confirm settlement-desk and cashier hours before visiting.',
      phone: '0975-714-1392',
      altPhone: 'antiqueoffice6@gmail.com',
      mapQuery: 'LTO Antique District Office DPWH Compound Barangay 6 San Jose de Buenavista Antique',
      sourceURL: ltoDirectory,
      sourceTitle: 'LTO Region VI official directory',
      sourceDate: 'February 2025'
    }),
    office({
      id: 'lto-pandan',
      name: 'LTO Pandan Extension Office - Northern Antique',
      agency: 'LTO',
      kind: 'Extension office inquiry',
      municipality: 'Pandan',
      address: 'Jinalinan, Pandan, Antique. Confirm the current entrance before visiting.',
      payAt: 'Ask whether this office can process your case through LETAS and confirm the authorized payment channel.',
      services: 'LTO inquiry and referral for northern Antique. Confirm citation processing and payment availability before travel.',
      hours: 'Confirm settlement-desk and cashier hours before visiting.',
      phone: '0992-992-9654',
      mapQuery: 'LTO Pandan Extension Office Jinalinan Pandan Antique',
      sourceURL: ltoDirectory,
      sourceTitle: 'LTO Region VI official directory',
      sourceDate: 'February 2025'
    }),
    office({
      id: 'pnp-appo',
      name: 'Antique Provincial Highway Patrol Team (PHPT)',
      agency: 'PNP',
      kind: 'Highway Patrol inquiry',
      municipality: 'San Jose de Buenavista',
      address: 'Bugante Point, APPO, Barangay 4, San Jose de Buenavista, Antique.',
      payAt: 'Inquiry and referral office. Confirm the responsible adjudication office or authorized cashier named for your ticket.',
      services: 'Highway Patrol case inquiries and referral. This listing does not identify a fine-payment cashier.',
      hours: 'Confirm settlement-desk hours before visiting.',
      phone: '0945-847-6354',
      altPhone: 'phptantique@gmail.com',
      mapQuery: 'Antique Provincial Highway Patrol Team Bugante Point Barangay 4 San Jose de Buenavista Antique',
      sourceURL: phptCharter,
      sourceTitle: "PNP Citizen's Charter - Provincial Highway Patrol Teams",
      sourceDate: '2022'
    })
  ];
  const municipalStations = [
    ['pnp-sanjose', 'San Jose de Buenavista'],
    ['pnp-sibalom', 'Sibalom'],
    ['pnp-hamtic', 'Hamtic'],
    ['pnp-belison', 'Belison'],
    ['pnp-sanremigio', 'San Remigio'],
    ['pnp-patnongon', 'Patnongon'],
    ['pnp-valderrama', 'Valderrama'],
    ['pnp-bugasong', 'Bugasong'],
    ['pnp-lauaan', 'Laua-an'],
    ['pnp-barbaza', 'Barbaza'],
    ['pnp-tibiao', 'Tibiao'],
    ['pnp-culasi', 'Culasi'],
    ['pnp-sebaste', 'Sebaste'],
    ['pnp-pandan', 'Pandan'],
    ['pnp-libertad', 'Libertad'],
    ['pnp-caluya', 'Caluya'],
    ['pnp-tobiasfornier', 'Tobias Fornier'],
    ['pnp-aniniy', 'Anini-y']
  ];
  municipalStations.forEach(([id, municipality]) => offices.push(office({
    id,
    name: municipality + ' MPS - Municipal Police Station',
    agency: 'PNP',
    kind: 'Municipal police inquiry',
    municipality,
    address: municipality + ', Antique. Confirm the station address with the issuing office.',
    payAt: 'Ask the issuing station which cashier is authorized for your ticket.',
    services: 'Inquiry about the issuing unit, ticket instructions, case status, and referral to the authorized settlement office.',
    hours: 'Confirm settlement-desk hours before visiting.',
    phone: '',
    mapQuery: municipality + ' Municipal Police Station Antique',
    sourceURL: pnpDirectory,
    sourceTitle: 'PNP official PRO 6 police station list',
    sourceDate: 'April 2025'
  })));

  EH.settlement = {
    checkedOn: '14 November 2026',
    municipalities,
    sources: [
      { title: 'LTO Region VI official office directory (February 2025)', url: ltoDirectory },
      { title: "LTO Citizen's Charter: settlement of apprehension cases (2024)", url: 'https://lto.gov.ph/wp-content/uploads/2023/09/1-CC2024-SETTLEMENT.pdf' },
      { title: "LTO Citizen's Charter: traffic adjudication (2025)", url: 'https://lto.gov.ph/wp-content/uploads/2025/11/LETAS-CC-2025.pdf' },
      { title: 'LTO implementing guidelines on the settlement period (January 2026)', url: 'https://lto.gov.ph/news/lto-issues-implementing-guidelines-on-15-day-settlement-period-for-traffic-violation-fines/' },
      { title: 'PNP official PRO 6 police station list (April 2025)', url: pnpDirectory },
      { title: "PNP Citizen's Charter: Provincial Highway Patrol Teams (2022)", url: phptCharter }
    ],
    offices
  };
})();
