/* ==========================================================
   eHuli — Core UI toolkit: icons, helpers, shell, table,
   modal, toast, charts, and authenticated account forms.
   ========================================================== */
(function () {
  const EH = (window.EH = window.EH || {});

  /* ---------- icons (feather-style) ---------- */
  const P = {
    home:'<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    users:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    user:'<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    'user-check':'<path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/>',
    shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    lock:'<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    key:'<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    search:'<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    alert:'<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    clock:'<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    'check-circle':'<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
    check:'<polyline points="20 6 9 17 4 12"/>',
    x:'<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus:'<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    edit:'<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
    eye:'<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off':'<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/>',
    'log-out':'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
    menu:'<line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/>',
    bell:'<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    settings:'<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    chart:'<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
    pin:'<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    calendar:'<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    printer:'<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    activity:'<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    'chevron-right':'<polyline points="9 18 15 12 9 6"/>',
    'chevron-left':'<polyline points="15 18 9 12 15 6"/>',
    'chevron-down':'<polyline points="6 9 12 15 18 9"/>',
    info:'<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    phone:'<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
    mail:'<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
    book:'<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    flag:'<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    repeat:'<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    car:'<path d="M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11"/><rect x="3" y="11" width="18" height="6" rx="2"/><circle cx="7.5" cy="14" r=".6"/><circle cx="16.5" cy="14" r=".6"/><path d="M6 17v2M18 17v2"/>',
    trash:'<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    list:'<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    building:'<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M12 6h.01M16 6h.01M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01"/>',
    'arrow-right':'<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    'arrow-left':'<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    trend:'<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
    link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    id:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M13 10h5M13 14h4"/>',
    'card-badge':'<rect x="2" y="4" width="20" height="16" rx="3"/><circle cx="7.5" cy="10" r="2"/><line x1="12" y1="9" x2="18" y2="9"/><line x1="12" y1="13" x2="18" y2="13"/><line x1="6" y1="16" x2="18" y2="16"/>',
    upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    scan:'<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="4" y1="12" x2="20" y2="12"/>',
    sun:'<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>',
    moon:'<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    copy:'<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    'external-link':'<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    refresh:'<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
    filter:'<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
    'x-circle':'<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>'
  };
  EH.icon = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
  const I = EH.icon;

  /* ---------- helpers ---------- */
  EH.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const esc = EH.esc;
  EH.$ = (s, r = document) => r.querySelector(s);
  EH.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  EH.el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const toDate = s => new Date(String(s).replace(' ', 'T'));
  EH.toDate = toDate;
  EH.fmtDate = s => { if (!s || s === '—') return '—'; const d = toDate(s); return isNaN(d) ? s : `${MON[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
  EH.fmtTime = s => { const d = toDate(s); if (isNaN(d)) return ''; let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0'); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return `${h}:${m} ${ap}`; };
  EH.fmtDT = s => (!s || s === '—') ? '—' : `${EH.fmtDate(s)} · ${EH.fmtTime(s)}`;
  EH.relTime = s => {
    if (!s || s === '—') return '—';
    const d = toDate(s); if (isNaN(d)) return s;
    const diff = Math.round((Date.now() - d.getTime()) / 1000);
    if (diff < 60 && diff >= -60) return 'Just now';
    if (diff > 0 && diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff > 0 && diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff > 0 && diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return EH.fmtDate(s);
  };
  EH.copy = async (text, label = 'Text') => {
    const value = String(text ?? '');
    if (!value) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(value);
      else throw new Error('fallback');
      EH.toast(`${label} copied`, 'ok');
    } catch (_) {
      const area = document.createElement('textarea');
      area.value = value; area.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(area); area.select();
      try { document.execCommand('copy'); EH.toast(`${label} copied`, 'ok'); }
      catch (__) { EH.toast('Unable to copy automatically.', 'err'); }
      finally { area.remove(); }
    }
  };
  EH.daysUntil = s => {
    if (!s) return null;
    const d = toDate(String(s).length <= 10 ? s + 'T23:59:59' : s);
    if (isNaN(d)) return null;
    return Math.ceil((d.getTime() - Date.now()) / 86400000);
  };
  EH.caseStepper = status => {
    const resolved = status === 'Settled' || status === 'Dismissed';
    const steps = [
      { key: 'Pending', label: 'Recorded' },
      { key: 'Review', label: status === 'Contested' ? 'Contested' : status === 'Forwarded' ? 'Forwarded' : 'Under Review' },
      { key: 'Resolved', label: status === 'Dismissed' ? 'Dismissed' : 'Settled' }
    ];
    const activeIdx = resolved ? 2 : (status === 'Under Review' || status === 'Contested' || status === 'Forwarded') ? 1 : 0;
    return `<ol class="case-stepper" aria-label="Case progress">${steps.map((step, i) => {
      const state = i < activeIdx || (resolved && i === 2) ? 'done' : i === activeIdx ? 'current' : 'todo';
      return `<li class="cs-step cs-${state}"><span class="cs-dot">${state === 'done' ? I('check', 'sm') : i + 1}</span><span class="cs-lbl">${esc(step.label)}</span></li>`;
    }).join('')}</ol>`;
  };
  EH.deadlineBadge = v => {
    if (!v || v.status === 'Settled' || v.status === 'Dismissed' || !v.settlementDueDate) return '';
    if (v.isOverdue) {
      const over = Math.abs(Number(v.workingDaysLeft) || 1);
      return EH.badge(`Overdue · ${over} working day${over === 1 ? '' : 's'}`, 'bad');
    }
    if (v.workingDaysLeft === 0) return EH.badge('Due today', 'warn');
    if (typeof v.workingDaysLeft === 'number') {
      return EH.badge(`${v.workingDaysLeft} working day${v.workingDaysLeft === 1 ? '' : 's'} left`, v.workingDaysLeft <= 3 ? 'warn' : 'info');
    }
    return '';
  };
  EH.monthKey = s => s.slice(0, 7);
  EH.initials = n => String(n).replace(/^(PO\d|PCpl|PSSg)\s/, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  EH.debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  EH.root = '../';
  let memoryTheme = 'dark';
  EH.getTheme = () => {
    try {
      const saved = localStorage.getItem('ehuli.theme');
      if (saved === 'light' || saved === 'dark') return saved;
      return memoryTheme;
    } catch (_) { return memoryTheme; }
  };
  EH.syncThemeUI = () => {
    const theme = EH.getTheme();
    document.documentElement.dataset.theme = theme;
    if (document.body) document.body.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'light' ? '#f7f7f8' : '#141518');
    EH.$$('.brand-logo-img, .sb-ehuli-logo').forEach(img => {
      const cur = img.getAttribute('src') || '';
      const next = theme === 'light'
        ? cur.replace('ehuli-logo.webp', 'ehuli-logo-light.webp')
        : cur.replace('ehuli-logo-light.webp', 'ehuli-logo.webp');
      if (next !== cur) img.setAttribute('src', next);
    });
    const switchTrack = `<span class="theme-switch-track" data-mode="${theme}"><span class="ts-ico ts-sun">${I('sun', 'sm')}</span><span class="ts-ico ts-moon">${I('moon', 'sm')}</span><span class="ts-thumb"></span></span>`;
    EH.$$('[data-theme-toggle="web"]').forEach(btn => {
      btn.innerHTML = switchTrack;
      btn.title = `Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`;
      btn.setAttribute('aria-label', `Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`);
    });
    EH.$$('[data-theme-toggle="sb"]').forEach(btn => {
      btn.innerHTML = `<div class="grow"><b>Appearance</b><small>${theme === 'light' ? 'Light Mode active' : 'Dark Mode active'}</small></div>${switchTrack}`;
      btn.setAttribute('aria-label', `Switch to ${theme === 'light' ? 'Dark' : 'Light'} Mode`);
    });
  };
  EH.setTheme = t => {
    memoryTheme = t === 'light' ? 'light' : 'dark';
    try { localStorage.setItem('ehuli.theme', memoryTheme); } catch (_) {}
    EH.syncThemeUI();
  };
  EH.toggleTheme = () => {
    const next = EH.getTheme() === 'light' ? 'dark' : 'light';
    EH.setTheme(next);
    if (EH.toast) EH.toast(`Switched to ${next === 'light' ? 'Light' : 'Dark'} mode`, 'info');
  };
  EH.syncThemeUI();

  EH.agencyImg = a => a === 'LTO' ? `${EH.root}assets/images/Land_Transportation_Office.svg.webp` : a === 'PNP' ? `${EH.root}assets/images/pnp.webp` : '';
  EH.agencyLogo = (a, cls = '') => {
    const src = EH.agencyImg(a);
    return src ? `<img src="${src}" alt="${esc(a)}" class="agency-seal ${cls}">` : '';
  };

  const TONE = { Pending:'warn', 'Under Review':'info', Contested:'warn', Settled:'ok', Dismissed:'ok', Forwarded:'violet', Unsettled:'warn', Resolved:'ok', Active:'ok', Inactive:'mute', Suspended:'bad', Verified:'ok', Expired:'bad', Conduction:'info', Light:'info', 'Less Grave':'warn', Grave:'bad', Deputized:'ok', Cleared:'ok', Granted:'ok', Denied:'bad', Submitted:'warn', 'Under Hearing':'info', Approved:'ok', Rejected:'bad', Reviewed:'info', TOP:'warn', 'e-TOP':'warn', TCT:'info', OVR:'info', National:'info', Provincial:'violet' };
  EH.badge = (t, tone) => `<span class="badge b-${tone || TONE[t] || 'mute'}">${esc(t)}</span>`;
  EH.agencyTag = a => a === 'LTO'
    ? `<span class="tag tag-lto"><img src="${EH.agencyImg('LTO')}" alt="" class="tag-logo">LTO</span>`
    : a === 'PNP'
    ? `<span class="tag tag-pnp"><img src="${EH.agencyImg('PNP')}" alt="" class="tag-logo">PNP</span>`
    : `<span class="tag tag-adm">${esc(a)}</span>`;
  EH.plate = (v, sm) => {
    const code = v.plate || v.conduction || v.mv || 'N/A';
    const sub = v.plate ? 'Antique' : 'Conduction';
    if (sm) return `<span class="plate sm"><b>${esc(code)}</b><small>${sub}</small></span>`;
    return `<span class="plate"><span class="plate-head" aria-hidden="true"><span>PHILIPPINES</span><span>${v.plate ? 'REGION VI' : 'TEMP'}</span></span><b>${esc(code)}</b><small>${sub}</small></span>`;
  };
  EH.pageHead = (t, s, actions = '') => `<div class="page-head"><div><h1>${esc(t)}</h1>${s ? `<p>${esc(s)}</p>` : ''}</div><div class="row wrap no-print">${actions}</div></div>`;
  EH.statCard = ({ label, value, tone = 'acc', delta, href, sub }) => {
    const body = `<div class="stat-top"><div class="l">${label}</div>${delta ? `<span class="d tone-${tone}">${esc(delta)}</span>` : href ? `<span class="stat-arrow" aria-hidden="true">${I('arrow-right', 'sm')}</span>` : ''}</div><div class="v" data-count="${value}">${value}</div>${sub ? `<div class="stat-sub">${esc(sub)}</div>` : ''}`;
    return href ? `<a class="card stat stat-link stat-anim tone-${tone}" href="${esc(href)}">${body}</a>` : `<div class="card stat stat-anim tone-${tone}">${body}</div>`;
  };
  EH.countUp = root => {
    if (!root) return;

    EH.$$('.grid', root).forEach(grid => {
      const cards = EH.$$(':scope > .stat', grid);
      cards.forEach((card, idx) => { card.style.setProperty('--stat-i', idx); });
    });

    // Interactive Donut cross-highlighting (hover + keyboard focus)
    EH.$$('.donut-wrap', root).forEach(wrap => {
      if (wrap.dataset.interactiveBound) return;
      wrap.dataset.interactiveBound = '1';
      const centerNum = EH.$('.donut .c b', wrap);
      const centerLbl = EH.$('.donut .c small', wrap);
      const totalVal = centerNum ? centerNum.dataset.total || centerNum.textContent : '';
      const baseLbl = centerLbl ? centerLbl.dataset.centerLbl || centerLbl.textContent : '';
      const segs = EH.$$('.donut-seg', wrap);
      const rows = EH.$$('.legend-row', wrap);
      let popTimer = null;
      const popCenter = () => {
        if (!centerNum) return;
        centerNum.classList.add('is-popping');
        clearTimeout(popTimer);
        popTimer = setTimeout(() => centerNum.classList.remove('is-popping'), 150);
      };
      const activate = idx => {
        wrap.classList.add('has-focus');
        segs.forEach(s => s.classList.toggle('is-active', Number(s.dataset.segIdx) === idx));
        rows.forEach(r => r.classList.toggle('is-active', Number(r.dataset.segIdx) === idx));
        const activeRow = rows.find(r => Number(r.dataset.segIdx) === idx);
        if (activeRow && centerNum && centerLbl) {
          centerNum.textContent = activeRow.dataset.segVal;
          centerLbl.textContent = `${activeRow.dataset.segLabel} (${activeRow.dataset.segPct}%)`;
          popCenter();
        }
      };
      const reset = () => {
        wrap.classList.remove('has-focus');
        segs.forEach(s => s.classList.remove('is-active'));
        rows.forEach(r => r.classList.remove('is-active'));
        if (centerNum && centerLbl) {
          centerNum.textContent = totalVal;
          centerLbl.textContent = baseLbl;
          popCenter();
        }
      };
      rows.forEach(row => {
        const idx = Number(row.dataset.segIdx);
        row.addEventListener('mouseenter', () => activate(idx));
        row.addEventListener('focus', () => activate(idx));
        row.addEventListener('mouseleave', reset);
        row.addEventListener('blur', reset);
      });
      segs.forEach(seg => {
        const idx = Number(seg.dataset.segIdx);
        seg.addEventListener('mouseenter', () => activate(idx));
        seg.addEventListener('mouseleave', reset);
      });
    });

    const animTargets = EH.$$('.stat, .bars, .hbar, .donut-wrap', root);
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fmt = n => (n >= 1000 ? n.toLocaleString() : String(n));

    if (reduced) {
      animTargets.forEach(el => el.classList.add('is-animated'));
      EH.$$('[data-count]', root).forEach(el => {
        const end = Number(el.dataset.count);
        if (!isNaN(end)) el.textContent = fmt(end);
      });
      return;
    }

    const runCounter = (el, idx = 0) => {
      if (!el || el.dataset.counted === '1') return;
      el.dataset.counted = '1';
      const end = Number(el.dataset.count);
      if (isNaN(end)) return;
      if (end === 0) { el.textContent = '0'; return; }
      const delay = Math.min(idx * 55, 320);
      const duration = el.closest('.bars, .hbar, .donut-wrap') ? 760 : 520;
      el.textContent = '0';
      const startAt = performance.now() + delay;
      const tick = now => {
        if (!el.isConnected) return;
        if (now < startAt) { requestAnimationFrame(tick); return; }
        const p = Math.min(1, (now - startAt) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = fmt(Math.round(end * eased));
        if (p < 1) requestAnimationFrame(tick);
        else el.textContent = fmt(end);
      };
      requestAnimationFrame(tick);
    };

    const revealTarget = el => {
      if (!el || el.classList.contains('is-animated')) return;
      void el.offsetHeight;
      el.classList.add('is-animated');
      EH.$$('[data-count]', el).forEach((c, idx) => runCounter(c, idx));
    };

    // Prime counters inside chart/stat containers to 0 before reveal
    EH.$$('[data-count]', root).forEach(el => {
      const end = Number(el.dataset.count);
      if (!isNaN(end) && end > 0) el.textContent = '0';
    });

    const chartTargets = EH.$$('.bars, .hbar, .donut-wrap', root);
    const statTargets = EH.$$('.stat', root);

    requestAnimationFrame(() => requestAnimationFrame(() => {
      statTargets.forEach(revealTarget);
      EH.$$('[data-count]', root).forEach((el, idx) => {
        if (!el.closest('.bars, .hbar, .donut-wrap, .stat')) runCounter(el, idx);
      });

      if (typeof IntersectionObserver === 'function' && chartTargets.length) {
        const io = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              revealTarget(entry.target);
              io.unobserve(entry.target);
            }
          });
        }, { threshold: 0.12 });
        chartTargets.forEach(el => {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight && rect.bottom > 0) {
            revealTarget(el);
          } else {
            io.observe(el);
          }
        });
      } else {
        chartTargets.forEach(revealTarget);
      }
    }));
  };
  EH.animateStats = EH.countUp;
  EH.empty = (t = 'Nothing to show', s = '') => `<div class="empty">${I('search')}<div><b>${esc(t)}</b></div><div>${esc(s)}</div></div>`;

  /* ---------- action feedback & toast ---------- */
  EH.setFeedback = (host, type = '', message = '') => {
    if (!host) return;
    const text = String(message || '').trim();
    if (!text) {
      host.innerHTML = '';
      if (host.dataset.autoHide !== 'false') host.hidden = true;
      return;
    }
    const tone = ['ok', 'err', 'warn', 'info'].includes(type) ? type : 'info';
    const ic = tone === 'ok' ? 'check-circle' : tone === 'err' ? 'x-circle' : tone === 'warn' ? 'alert' : 'info';
    host.hidden = false;
    host.innerHTML = `<div class="action-feedback is-${tone}" role="${tone === 'err' ? 'alert' : 'status'}">${I(ic, 'sm')}<span>${esc(text)}</span></div>`;
  };
  EH.btnState = (btn, state = 'idle', label = '') => {
    if (!btn) return;
    clearTimeout(btn._stateTimer);
    if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
    btn.classList.remove('is-btn-ok', 'is-btn-err');
    if (state === 'idle') {
      if (btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
      btn.removeAttribute('aria-busy');
      return;
    }
    if (state === 'ok' || state === 'err') {
      btn.classList.add(state === 'ok' ? 'is-btn-ok' : 'is-btn-err');
      if (label) btn.innerHTML = `${I(state === 'ok' ? 'check' : 'alert', 'sm')} ${esc(label)}`;
      btn._stateTimer = setTimeout(() => {
        if (!btn.isConnected) return;
        btn.classList.remove('is-btn-ok', 'is-btn-err');
        if (label && btn.dataset.origHtml) btn.innerHTML = btn.dataset.origHtml;
      }, 1800);
    }
  };
  const FLASH_TOAST_KEY = 'ehuli.flash_toast';
  let lastToast = { key: '', at: 0, el: null, reset: null };
  EH.toast = (msg, type = 'ok', opts = {}) => {
    const text = String(msg || '').trim();
    if (!text) return;
    const tone = ['ok', 'err', 'warn', 'info'].includes(type) ? type : 'ok';
    const meta = {
      ok: { icon: 'check-circle', label: 'Success', ms: 3500, role: 'status' },
      err: { icon: 'x-circle', label: 'Failed', ms: 5000, role: 'alert' },
      warn: { icon: 'alert', label: 'Notice', ms: 4200, role: 'status' },
      info: { icon: 'info', label: 'Info', ms: 3200, role: 'status' }
    }[tone];
    const duration = Number(opts.ms) > 0 ? Number(opts.ms) : meta.ms;
    const key = `${tone}|${text}`;
    const now = Date.now();
    if (lastToast.key === key && now - lastToast.at < 700 && lastToast.el && lastToast.el.isConnected && !lastToast.el._gone) {
      lastToast.at = now;
      if (lastToast.reset) lastToast.reset();
      return;
    }
    let box = EH.$('.toasts');
    if (!box) {
      box = document.createElement('div');
      box.className = 'toasts';
      box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    EH.$$('.toast', box).forEach(el => {
      if (typeof el._dismiss === 'function') el._dismiss(true);
      else el.remove();
    });
    const label = opts.title || meta.label;
    const t = EH.el(`<div class="toast ${tone}" role="${meta.role}" aria-live="${tone === 'err' ? 'assertive' : 'polite'}">${I(meta.icon)}<div class="toast-body"><span class="toast-tag">${esc(label)}</span><span class="toast-msg">${esc(text)}</span></div></div>`);
    let timer = null;
    let removeTimer = null;
    const dismiss = (immediate = false) => {
      clearTimeout(timer);
      clearTimeout(removeTimer);
      if (t._gone) {
        if (immediate) t.remove();
        return;
      }
      t._gone = true;
      if (immediate) {
        t.remove();
        return;
      }
      t.classList.add('is-leaving');
      removeTimer = setTimeout(() => t.remove(), 200);
    };
    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(() => dismiss(false), duration);
    };
    t._dismiss = dismiss;
    t.addEventListener('mouseenter', () => clearTimeout(timer));
    t.addEventListener('mouseleave', () => { if (!t._gone) schedule(); });
    box.appendChild(t);
    schedule();
    lastToast = { key, at: now, el: t, reset: schedule };
  };
  EH.queueToast = (msg, type = 'ok') => {
    const text = String(msg || '').trim();
    if (!text) return;
    try { sessionStorage.setItem(FLASH_TOAST_KEY, JSON.stringify({ msg: text, type, at: Date.now() })); } catch (_) {}
  };
  EH.flushQueuedToast = () => {
    try {
      const raw = sessionStorage.getItem(FLASH_TOAST_KEY);
      if (!raw) return false;
      sessionStorage.removeItem(FLASH_TOAST_KEY);
      const item = JSON.parse(raw);
      if (item && item.msg && Date.now() - Number(item.at || 0) < 15000) {
        EH.toast(item.msg, item.type || 'ok');
        return true;
      }
    } catch (_) {}
    return false;
  };
  EH.checkForm = (form, fallback = 'Please complete all required fields.') => {
    if (!form || form.checkValidity()) return true;
    const first = form.querySelector(':invalid');
    let msg = fallback;
    if (first) {
      const lbl = first.id ? form.querySelector(`label[for="${CSS.escape(first.id)}"]`) : first.closest('label');
      const name = lbl ? lbl.textContent.replace(/\s*\*\s*$/, '').trim() : '';
      const detail = first.validationMessage || '';
      if (name && detail) msg = `${name}: ${detail}`;
      else if (detail) msg = detail;
    }
    form.reportValidity();
    EH.toast(msg, 'warn');
    return false;
  };

  /* ---------- mobile bottom-sheet filter helper ---------- */
  EH.bindFilterSheet = ({ trigger, scrim, panel, closeBtn, applyBtn, resetBtn, countEl, getCount, onApply, onReset }) => {
    if (!trigger || !panel || !scrim) return { syncCount() {}, close() {} };
    let open = false;
    const anchor = document.createComment('filter-sheet-anchor');
    if (scrim.parentNode) scrim.parentNode.insertBefore(anchor, scrim);
    const restoreDom = () => {
      if (anchor.parentNode) {
        anchor.parentNode.insertBefore(scrim, anchor.nextSibling);
        anchor.parentNode.insertBefore(panel, scrim.nextSibling);
      } else {
        if (scrim.parentNode === document.body) scrim.remove();
        if (panel.parentNode === document.body) panel.remove();
      }
    };
    const syncCount = () => {
      if (!countEl || !getCount) return;
      const n = Number(getCount()) || 0;
      countEl.textContent = String(n);
      countEl.hidden = n <= 0;
    };
    const setOpen = next => {
      if (open === next) return;
      open = next;
      if (open) {
        document.body.appendChild(scrim);
        document.body.appendChild(panel);
        panel.classList.add('is-open');
        scrim.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        document.body.classList.add('sheet-open');
        const first = EH.$('select, input, button', panel);
        if (first) first.focus({ preventScroll: true });
      } else {
        panel.classList.remove('is-open');
        scrim.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        panel.removeAttribute('role');
        panel.removeAttribute('aria-modal');
        restoreDom();
        if (!EH.$('.filter-sheet-panel.is-open')) document.body.classList.remove('sheet-open');
        if (trigger.isConnected) trigger.focus({ preventScroll: true });
      }
    };
    const onKey = e => {
      if (!open) return;
      if (!trigger.isConnected) { setOpen(false); document.removeEventListener('keydown', onKey); return; }
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    trigger.onclick = () => setOpen(!open);
    scrim.onclick = () => setOpen(false);
    if (closeBtn) closeBtn.onclick = () => setOpen(false);
    if (applyBtn) applyBtn.onclick = () => { setOpen(false); if (onApply) onApply(); };
    if (resetBtn) resetBtn.onclick = () => { if (onReset) onReset(); syncCount(); };
    syncCount();
    return { syncCount, open: () => setOpen(true), close: () => setOpen(false) };
  };

  /* ---------- modal ---------- */
  let modalId = 0;
  EH.modal = ({ title, html = '', size = '', buttons = [], onMount, centered }) => {
    const previousFocus = document.activeElement, titleId = 'modal-title-' + ++modalId;
    const isCentered = centered ?? /\b(sm|confirm-modal)\b/.test(size);
    const ov = EH.el(`<div class="ov${isCentered ? ' ov-center' : ''}"><div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1"><div class="modal-h"><h3 id="${titleId}">${esc(title)}</h3><button class="btn btn-g icon" data-x aria-label="Close">${I('x')}</button></div><div class="modal-b" tabindex="0" role="region" aria-labelledby="${titleId}">${html}</div>${buttons.length ? '<div class="modal-f"></div>' : ''}</div></div>`);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true; ov.remove(); document.removeEventListener('keydown', keydown);
      if (!EH.$('.ov')) document.body.classList.remove('modal-open');
      if (previousFocus && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
    const keydown = e => {
      if (ov !== EH.$$('.ov').at(-1)) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        const focusable = EH.$$('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]', ov).filter(el => el.getClientRects().length);
        const first = focusable[0], last = focusable.at(-1);
        if (!first) { e.preventDefault(); EH.$('.modal', ov).focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', keydown);
    ov.addEventListener('mousedown', e => { if (e.target === ov) close(); });
    EH.$('[data-x]', ov).onclick = close;
    const footer = EH.$('.modal-f', ov);
    buttons.forEach(b => {
      const btn = EH.el(`<button type="button" class="btn ${b.cls || 'btn-g'}" ${b.disabled ? 'disabled' : ''}>${b.icon ? I(b.icon) : ''}${esc(b.label)}</button>`);
      btn.onclick = async () => {
        let waiting = false;
        try {
          let result = b.onClick ? b.onClick(close, ov) : undefined;
          if (result && typeof result.then === 'function') {
            waiting = true; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
            result = await result;
          }
          if (result !== false) close();
        } catch (error) { EH.btnState(btn, 'err'); EH.toast(error.message || 'The action could not be completed.', 'err'); }
        finally { if (waiting) { btn.disabled = !!b.disabled; btn.removeAttribute('aria-busy'); } }
      };
      footer.appendChild(btn);
    });
    document.body.appendChild(ov); document.body.classList.add('modal-open');
    if (onMount) onMount(ov, close);
    EH.$('.modal-b', ov).scrollTop = 0;
    EH.$('[data-x]', ov).focus({ preventScroll: true });
    return { close, el: ov };
  };
  EH.confirm = (title, msg, onOk, label = 'Confirm', cls = 'btn-p', cancelLabel = 'Cancel') => EH.modal({
    title, size: 'sm confirm-modal', centered: true,
    html: `<p class="confirm-copy">${msg}</p>`,
    buttons: [{ label: cancelLabel, cls: 'btn-g' }, { label, cls, onClick: () => onOk() }]
  });

  /* ---------- charts ---------- */
  EH.bars = items => {
    if (!items.some(i => i.value > 0)) return EH.empty('No activity to display', 'Monthly totals will appear when records are available.');
    const max = Math.max(1, ...items.map(i => i.value));
    const total = Math.max(1, items.reduce((a, i) => a + i.value, 0));
    let highlightIdx = items.length - 1;
    while (highlightIdx > 0 && items[highlightIdx].value === 0) highlightIdx--;
    return `<div class="bars">${items.map((i, k) => {
      const h = i.value > 0 ? Math.max(8, Math.round((i.value / max) * 100)) : 3;
      const pct = Math.round((i.value / total) * 100);
      const isHighlight = k === highlightIdx && i.value > 0;
      const delay = Math.min(k * 75, 520);
      return `<div class="bc" style="--bar-i:${k}" title="${esc(i.label)}: ${i.value} (${pct}%)"><div class="bar-track"><div class="bar ${i.value === 0 ? 'is-zero' : ''} ${isHighlight ? 'is-highlight' : ''}" style="--bar-h:${h}%;--bar-delay:${delay}ms"><em data-count="${i.value}">${i.value}</em></div></div><span>${esc(i.label)}</span></div>`;
    }).join('')}</div>`;
  };
  EH.hbars = items => {
    if (!items || !items.length) return '';
    const max = Math.max(1, ...items.map(i => i.value));
    const total = Math.max(1, items.reduce((a, i) => a + i.value, 0));
    return items.map((i, k) => {
      const w = Math.max(i.value > 0 ? 4 : 0, (i.value / max) * 100);
      const pct = Math.round((i.value / total) * 100);
      const delay = Math.min(k * 75, 480);
      return `<div class="hbar ${k === 0 && i.value > 0 ? 'is-lead' : ''}" style="--hbar-i:${k};--hbar-delay:${delay}ms"><span>${esc(i.label)}</span><b data-count="${i.value}" title="${pct}% of total">${esc(i.value)}</b><div class="t" aria-hidden="true"><i style="--hbar-w:${w.toFixed(1)}%;width:${w.toFixed(1)}%;--hbar-delay:${delay}ms"></i></div></div>`;
    }).join('');
  };
  EH.donut = (items, centerLabel = 'Total') => {
    const total = items.reduce((a, i) => a + i.value, 0);
    const divisor = total || 1;
    const R = 56, C = 2 * Math.PI * R;
    let off = 0;
    const segs = items.map((i, idx) => {
      const len = (i.value / divisor) * C;
      const delay = Math.round((off / C) * 500) + 60;
      const dur = Math.max(360, Math.round((len / C) * 760) + 240);
      const seg = `<circle class="donut-seg" data-seg-idx="${idx}" cx="75" cy="75" r="${R}" fill="none" stroke="${i.color}" stroke-width="20" stroke-linecap="butt" style="--seg-len:${len.toFixed(2)}px;--seg-circ:${C.toFixed(2)}px;--seg-off:${(-off).toFixed(2)}px;--seg-delay:${delay}ms;--seg-dur:${dur}ms" stroke-dasharray="0 ${C.toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}" />`;
      off += len;
      return seg;
    }).join('');
    return `<div class="donut-wrap"><div class="donut"><svg width="150" height="150" viewBox="0 0 150 150" aria-hidden="true"><circle cx="75" cy="75" r="${R}" fill="none" stroke="var(--line)" stroke-width="20"/>${segs}</svg><div class="c"><b data-count="${total}" data-total="${total}">${total}</b><small data-center-lbl="${esc(centerLabel)}">${esc(centerLabel)}</small></div></div>
      <div class="legend">${items.map((i, idx) => {
        const pct = total ? Math.round((i.value / total) * 100) : 0;
        const legDelay = Math.min(idx * 65, 360);
        return `<button type="button" class="legend-row" style="--leg-delay:${legDelay}ms" data-seg-idx="${idx}" data-seg-label="${esc(i.label)}" data-seg-val="${i.value}" data-seg-pct="${pct}"><i style="background:${i.color}"></i><span class="legend-lbl">${esc(i.label)}</span><b data-count="${i.value}">${i.value}</b><span class="legend-pct">${pct}%</span></button>`;
      }).join('')}</div></div>`;
  };

  /* ---------- data table ---------- */
  EH.table = (host, cfg) => {
    const st = { q: cfg.initialQuery || '', page: 1, sort: null, dir: 1, f: { ...(cfg.initialFilters || {}) } }; const size = cfg.pageSize || 8;
    const filters = cfg.filters || [];
    const hasFilterControls = filters.length > 0;
    const filterMarkup = hasFilterControls
      ? `<button type="button" class="filter-sheet-trigger" data-filter-open aria-expanded="false">${I('filter', 'sm')}<span>Filters</span><span class="filter-count-pill" data-filter-count hidden>0</span></button>
        <div class="filter-sheet-scrim" data-filter-scrim></div>
        <div class="filter-sheet-panel" data-filter-panel aria-label="Table filters">
          <div class="filter-sheet-head"><h3>Filter records</h3><button type="button" class="btn btn-g icon" data-filter-close aria-label="Close filters">${I('x')}</button></div>
          <div class="filter-sheet-body">${filters.map((f, i) => `<select class="select" data-f="${i}" aria-label="${f.label}"><option value="">${f.label}: All</option>${f.options.map(o => `<option ${st.f[i] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`).join('')}</div>
          <div class="filter-sheet-foot"><button type="button" class="btn btn-g" data-filter-reset>Reset</button><button type="button" class="btn btn-p" data-filter-apply>Apply filters</button></div>
        </div>`
      : '';
    host.innerHTML = `<div class="tbl-card"><div class="tbl-bar">${cfg.search === false ? '' : `<div class="iwrap">${I('search')}<input class="input" type="search" value="${esc(st.q)}" placeholder="${cfg.placeholder || 'Search'}" aria-label="Search"></div>`}
      ${filterMarkup}
      <button type="button" class="btn btn-g sm tbl-clear" hidden>${I('x', 'sm')} Clear</button>
      <span class="grow"></span>${cfg.toolbar || ''}</div><div class="tbl-wrap"><table class="tbl"><thead><tr>${cfg.columns.map((c, i) => `<th class="${c.sort ? 'sortable' : ''}" data-s="${i}" ${c.sort ? 'tabindex="0" aria-sort="none"' : ''} style="${c.w ? 'width:' + c.w : ''}">${c.label}</th>`).join('')}</tr></thead><tbody></tbody></table></div><div class="tbl-foot"><span></span><div class="pager"></div></div></div>`;
    const body = EH.$('tbody', host), info = EH.$('.tbl-foot span', host), pager = EH.$('.pager', host), clearBtn = EH.$('.tbl-clear', host);
    let sheet = { syncCount() {}, close() {} };
    const data = () => {
      let r = (typeof cfg.rows === 'function' ? cfg.rows() : cfg.rows).slice();
      if (st.q) r = r.filter(x => cfg.text(x).toLowerCase().includes(st.q));
      filters.forEach((f, i) => { if (st.f[i]) r = r.filter(x => f.match(x, st.f[i])); });
      if (st.sort != null) { const g = cfg.columns[st.sort].sort; r.sort((a, b) => { const x = g(a), y = g(b); return (x > y ? 1 : x < y ? -1 : 0) * st.dir; }); }
      return r;
    };
    const draw = () => {
      const hasActiveFilters = !!(st.q || Object.values(st.f).some(Boolean));
      if (clearBtn) clearBtn.hidden = !hasActiveFilters;
      sheet.syncCount();
      const r = data(), pages = Math.max(1, Math.ceil(r.length / size)); st.page = Math.min(st.page, pages);
      const slice = r.slice((st.page - 1) * size, st.page * size);
      body.innerHTML = slice.length ? slice.map(row => `<tr class="${cfg.rowClass ? cfg.rowClass(row) : ''}" ${cfg.rowAttr ? cfg.rowAttr(row) : ''}>${cfg.columns.map(c => `<td class="${c.cls || ''}" data-label="${esc(c.label)}">${c.render(row)}</td>`).join('')}</tr>`).join('') : `<tr class="empty-row"><td colspan="${cfg.columns.length}">${EH.empty(cfg.empty || 'No records found', hasActiveFilters ? 'Try adjusting your search or filters.' : (cfg.emptyHint || 'Records will appear here when they are available.'))}</td></tr>`;
      info.textContent = r.length ? `Showing ${(st.page - 1) * size + 1}–${(st.page - 1) * size + slice.length} of ${r.length}` : '0 results';
      let b = `<button ${st.page === 1 ? 'disabled' : ''} data-p="${st.page - 1}" aria-label="Previous">${I('chevron-left', 'sm')}</button>`;
      for (let p = 1; p <= pages; p++) if (pages <= 6 || Math.abs(p - st.page) <= 1 || p === 1 || p === pages) b += `<button class="${p === st.page ? 'on' : ''}" data-p="${p}">${p}</button>`; else if (Math.abs(p - st.page) === 2) b += '<button disabled>…</button>';
      pager.innerHTML = b + `<button ${st.page === pages ? 'disabled' : ''} data-p="${st.page + 1}" aria-label="Next">${I('chevron-right', 'sm')}</button>`;
      if (cfg.onDraw) cfg.onDraw(host);
    };
    const clearFilters = () => {
      st.q = ''; st.f = {}; st.page = 1;
      if (q) q.value = '';
      EH.$$('select[data-f]', host).forEach(s => { s.value = ''; });
      draw();
    };
    const setFilter = (index, value) => {
      st.f[index] = value || ''; st.page = 1;
      const sel = EH.$(`select[data-f="${index}"]`, host);
      if (sel) sel.value = value || '';
      draw();
    };
    if (hasFilterControls) {
      sheet = EH.bindFilterSheet({
        trigger: EH.$('[data-filter-open]', host),
        scrim: EH.$('[data-filter-scrim]', host),
        panel: EH.$('[data-filter-panel]', host),
        closeBtn: EH.$('[data-filter-close]', host),
        applyBtn: EH.$('[data-filter-apply]', host),
        resetBtn: EH.$('[data-filter-reset]', host),
        countEl: EH.$('[data-filter-count]', host),
        getCount: () => Object.values(st.f).filter(Boolean).length,
        onApply: () => { EH.toast('Filters applied', 'info'); },
        onReset: () => {
          st.f = {}; st.page = 1;
          EH.$$('select[data-f]', host).forEach(s => { s.value = ''; });
          draw();
          EH.toast('Filters reset', 'info');
        }
      });
    }
    const q = EH.$('input[type=search]', host);
    if (q) {
      q.oninput = EH.debounce(e => { st.q = e.target.value.trim().toLowerCase(); st.page = 1; draw(); }, 120);
      q.onkeydown = e => { if (e.key === 'Escape' && q.value) { e.stopPropagation(); q.value = ''; st.q = ''; st.page = 1; draw(); } };
    }
    EH.$$('select[data-f]', host).forEach(s => s.onchange = e => { st.f[s.dataset.f] = e.target.value; st.page = 1; draw(); });
    if (clearBtn) clearBtn.onclick = () => { clearFilters(); EH.toast('Filters cleared', 'info'); };
    pager.onclick = e => { const b = e.target.closest('button[data-p]'); if (b && !b.disabled) { st.page = +b.dataset.p; draw(); } };
    EH.$('thead', host).onclick = e => { const th = e.target.closest('th.sortable'); if (!th) return; const i = +th.dataset.s; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; EH.$$('th.sortable', host).forEach(h => h.setAttribute('aria-sort', h === th ? (st.dir === 1 ? 'ascending' : 'descending') : 'none')); draw(); };
    EH.$('thead', host).onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('th.sortable')) { e.preventDefault(); e.target.click(); } };
    draw(); return { refresh: draw, rows: data, setFilter, clearFilters };
  };

  EH.confirmLogout = () => EH.confirm('Sign out of eHuli?', 'You will be signed out of your current session and returned to the sign-in screen.', EH.logout, 'Sign out', 'btn-d', 'Stay signed in');

  /* ---------- account profile ---------- */
  EH.defaultProfileView = role => {
    let contactNotice = '';
    return {
    title: 'Profile & Security',
    render(root, ctx) {
      const u = EH.user, minimum = EH.data.settings.minPassword || 10;
      const savedContactNotice = contactNotice;
      contactNotice = '';
      const ownerControls = (role || u.role) === 'owner'
        ? `<div class="divider"></div><div class="profile-owner-actions"><a class="btn btn-g block" href="#/onboarding">${I('book', 'sm')} Getting Started checklist</a><button type="button" class="sb-theme-btn" id="profile-theme-btn" data-theme-toggle="sb"></button><button type="button" class="btn btn-d block profile-signout-btn" id="profile-logout">${I('log-out', 'sm')} Sign out</button></div>`
        : '';
      root.innerHTML = EH.pageHead('Profile & Security', 'Manage your contact details and account password') + `
        <div class="grid g-main"><div class="col" style="gap:16px">
          <div class="card"><div class="card-h"><h2 class="form-section-title">Contact details</h2></div><form class="card-b form-grid" id="contact-form">
            <div class="field"><label for="profile-email">Email address *</label><input class="input" type="email" id="profile-email" autocomplete="email" value="${esc(u.email)}" required maxlength="190"></div>
            <div class="field"><label for="profile-phone">Contact number</label><input class="input" type="tel" id="profile-phone" autocomplete="tel" value="${esc(u.phone)}" maxlength="30"></div>
            <div class="full action-status" id="contact-status" aria-live="polite" hidden></div>
            <div class="full field-error" id="contact-error" role="alert"></div><div class="full"><button class="btn btn-p" type="submit">Save contact details</button></div></form></div>
          <div class="card"><div class="card-h"><h2 class="form-section-title">Change password</h2></div><form class="card-b form-grid" id="password-form">
            <p class="hint full">Use at least ${minimum} characters, including uppercase and lowercase letters, a number, and a symbol. Changing your password signs out other sessions.</p>
            <div class="field full"><label for="current-password">Current password *</label><div class="pw-wrap"><input class="input" type="password" id="current-password" autocomplete="current-password" required><button type="button" class="eye" aria-label="Show password">${I('eye', 'sm')}</button></div></div>
            <div class="field"><label for="new-password">New password *</label><div class="pw-wrap"><input class="input" type="password" id="new-password" autocomplete="new-password" minlength="${minimum}" maxlength="72" required><button type="button" class="eye" aria-label="Show password">${I('eye', 'sm')}</button></div></div>
            <div class="field"><label for="confirm-password">Confirm new password *</label><div class="pw-wrap"><input class="input" type="password" id="confirm-password" autocomplete="new-password" minlength="${minimum}" maxlength="72" required><button type="button" class="eye" aria-label="Show password">${I('eye', 'sm')}</button></div></div>
            <div class="full" id="profile-pw-meter"></div>
            <div class="full action-status" id="password-status" aria-live="polite" hidden></div>
            <div class="full field-error" id="password-error" role="alert"></div><div class="full"><button class="btn btn-p" type="submit">Update password</button></div></form></div>
        </div><div class="card card-b account-summary"><div class="ucell"><div class="avatar lg">${esc(EH.initials(u.name))}</div><div><h2 class="form-section-title">${esc(u.name)}</h2><p class="muted">${esc(u.username)}</p></div></div><div class="divider"></div>
          <dl class="kv"><dt>Account type</dt><dd>${esc(EH.GROUP_LABEL[u.group] || u.role)}</dd><dt>Status</dt><dd>${EH.badge(u.status)}</dd>${u.role === 'owner' ? `<dt>Verification</dt><dd>${EH.badge(u.verification)}</dd><dt>License number</dt><dd class="mono">${esc(u.license || 'Not provided')}</dd>${EH.data.demeritSummary ? `<dt>RA 10930 Demerits</dt><dd class="mono">${esc(EH.data.demeritSummary.appliedPoints)} applied (${esc(EH.data.demeritSummary.standing)})</dd>` : ''}` : ''}${u.role === 'personnel' ? `<dt>Badge / ID</dt><dd class="mono">${esc(u.badgeId || 'Not provided')}</dd>${u.pnpUnit ? `<dt>Assigned unit</dt><dd>${esc(u.pnpUnit)}</dd>` : ''}<dt>Ticket authority</dt><dd>${u.agency === 'LTO' ? EH.badge('LTO TOP / e-TOP', 'ok') : u.deputized ? EH.badge('LTO-Deputized (' + u.deputationNo + ')', 'ok') : EH.badge('Municipal TCT / OVR Only', 'info')}</dd>` : ''}<dt>Member since</dt><dd class="mono">${EH.fmtDate(u.created)}</dd><dt>Last sign-in</dt><dd class="mono">${EH.fmtDT(u.lastLogin)}</dd></dl>
          ${ownerControls}
          <p class="hint" style="margin-top:16px">Contact an administrator to correct verified identity or role details.</p></div></div>`;
      EH.pwToggle(root);
      EH.syncThemeUI();
      if (savedContactNotice) EH.setFeedback(EH.$('#contact-status', root), 'ok', savedContactNotice);
      const profileThemeBtn = EH.$('#profile-theme-btn', root);
      if (profileThemeBtn) profileThemeBtn.onclick = () => EH.toggleTheme();
      const profileLogoutBtn = EH.$('#profile-logout', root);
      if (profileLogoutBtn) profileLogoutBtn.onclick = EH.confirmLogout;
      const resetMeter = EH.bindPasswordStrength(EH.$('#new-password', root), {
        host: EH.$('#profile-pw-meter', root),
        confirm: EH.$('#confirm-password', root),
        minLength: minimum
      });
      EH.$('#contact-form', root).onsubmit = async e => {
        e.preventDefault();
        if (!EH.checkForm(e.target)) return;
        const button = EH.$('button[type=submit]', e.target), error = EH.$('#contact-error', root), statusHost = EH.$('#contact-status', root);
        error.innerHTML = ''; EH.setFeedback(statusHost, '');
        button.disabled = true; button.setAttribute('aria-busy', 'true');
        try {
          await EH.api('profile', { method: 'POST', body: { email: EH.$('#profile-email', root).value.trim(), phone: EH.$('#profile-phone', root).value.trim() } });
          await EH.reload();
          contactNotice = 'Contact details saved successfully.';
          EH.toast('Contact details updated', 'ok');
          await ctx.rerender();
        } catch (err) {
          const msg = err.message || 'Unable to update contact details.';
          EH.setFeedback(error, 'err', msg);
          EH.btnState(button, 'err');
          EH.toast(msg, 'err');
        } finally {
          if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); }
        }
      };
      EH.$('#password-form', root).onsubmit = async e => {
        e.preventDefault();
        if (!EH.checkForm(e.target)) return;
        const button = EH.$('button[type=submit]', e.target), error = EH.$('#password-error', root), statusHost = EH.$('#password-status', root);
        error.innerHTML = ''; EH.setFeedback(statusHost, '');
        const newPassword = EH.$('#new-password', root).value, confirmPassword = EH.$('#confirm-password', root).value;
        if (newPassword !== confirmPassword) {
          const msg = 'The new passwords do not match.';
          EH.setFeedback(error, 'err', msg);
          EH.btnState(button, 'err');
          EH.toast(msg, 'err');
          EH.$('#confirm-password', root).focus();
          return;
        }
        button.disabled = true; button.setAttribute('aria-busy', 'true');
        try {
          await EH.api('password', { method: 'POST', body: { currentPassword: EH.$('#current-password', root).value, newPassword, confirmPassword } });
          await EH.loadSession();
          EH.setFeedback(statusHost, 'ok', 'Password updated. Other active sessions have been signed out.');
          EH.btnState(button, 'ok', 'Password updated');
          EH.toast('Password updated', 'ok');
          e.target.reset(); resetMeter();
        } catch (err) {
          const msg = err.message || 'Unable to update password.';
          EH.setFeedback(error, 'err', msg);
          EH.btnState(button, 'err');
          EH.toast(msg, 'err');
        } finally {
          if (button.isConnected) { button.disabled = false; button.removeAttribute('aria-busy'); }
        }
      };
    }
    };
  };

  /* ---------- dedicated full-screen notifications view ---------- */
  EH.defaultNotificationsView = ({ role, getNotifications, readIds, getBackRoute, syncBell, syncPills }) => {
    let activeFilter = 'all';
    const subtitles = {
      admin: 'Pending account verifications, unlinked vehicles, and security alerts',
      personnel: 'Pending citations, forwarded cases, and repeat-vehicle alerts in your agency scope',
      owner: 'Unsettled citations, registration reminders, and case resolution updates'
    };
    return {
      title: 'Notifications',
      render(root, ctx) {
        const subtitle = subtitles[role] || 'Live updates and pending actions for your account.';
        let currentItems = [];
        root.innerHTML = `<section class="notif-screen" aria-label="Notifications">
          <div class="notif-head">
            <div class="notif-head-left">
              <button type="button" class="btn btn-g sm notif-back-btn" id="notif-back" aria-label="Back to previous page">${I('arrow-left', 'sm')}<span class="notif-back-lbl">Back</span></button>
              <div class="notif-head-copy">
                <div class="notif-title-row">
                  <h1>Notifications</h1>
                  <span class="notif-count-pill" id="notif-total-pill"></span>
                </div>
                <p class="notif-sub-desktop">${esc(subtitle)}</p>
              </div>
            </div>
            <div class="notif-head-actions">
              <button type="button" class="btn btn-g sm notif-mark-desktop" id="notif-mark-all">${I('check', 'sm')}<span>Mark all read</span></button>
              <button type="button" class="btn btn-s sm notif-refresh-btn" id="notif-refresh" aria-label="Refresh notifications">${I('refresh', 'sm')}<span class="notif-refresh-lbl">Refresh</span></button>
            </div>
          </div>
          <div class="notif-body-wrap">
            <p class="notif-sub-mobile">${esc(subtitle)}</p>
            <div class="notif-toolbar">
              <div class="notif-filters" role="group" aria-label="Filter notifications">
                <button type="button" class="chip" data-nfilter="all">All <span class="notif-chip-n" data-ncount="all">0</span></button>
                <button type="button" class="chip" data-nfilter="action">Action needed <span class="notif-chip-n" data-ncount="action">0</span></button>
                <button type="button" class="chip" data-nfilter="updates">Updates <span class="notif-chip-n" data-ncount="updates">0</span></button>
              </div>
              <div class="notif-meta-bar">
                <span class="notif-unread-summary" id="notif-unread-summary"></span>
                <button type="button" class="notif-mobile-mark-all" id="notif-mark-all-mobile">Mark all read</button>
              </div>
            </div>
            <div class="notif-list" id="notif-list"></div>
          </div>
        </section>`;

        const listEl = EH.$('#notif-list', root);
        const totalPill = EH.$('#notif-total-pill', root);
        const unreadSummary = EH.$('#notif-unread-summary', root);
        const markBtnDesktop = EH.$('#notif-mark-all', root);
        const markBtnMobile = EH.$('#notif-mark-all-mobile', root);
        const refreshBtn = EH.$('#notif-refresh', root);

        const draw = () => {
          currentItems = getNotifications();
          const actionItems = currentItems.filter(i => i.category === 'Action needed');
          const updateItems = currentItems.filter(i => i.category !== 'Action needed');
          const unreadCount = currentItems.filter(i => !readIds.has(i.id)).length;
          const visible = activeFilter === 'action' ? actionItems : activeFilter === 'updates' ? updateItems : currentItems;

          if (totalPill) {
            totalPill.textContent = currentItems.length ? String(currentItems.length) : '0';
            totalPill.classList.toggle('has-unread', unreadCount > 0);
          }
          const cAll = EH.$('[data-ncount="all"]', root), cAct = EH.$('[data-ncount="action"]', root), cUpd = EH.$('[data-ncount="updates"]', root);
          if (cAll) cAll.textContent = String(currentItems.length);
          if (cAct) cAct.textContent = String(actionItems.length);
          if (cUpd) cUpd.textContent = String(updateItems.length);

          EH.$$('[data-nfilter]', root).forEach(btn => {
            const on = btn.dataset.nfilter === activeFilter;
            btn.classList.toggle('on', on);
            btn.setAttribute('aria-pressed', String(on));
          });

          if (unreadSummary) {
            unreadSummary.textContent = !currentItems.length
              ? 'No active alerts'
              : unreadCount
              ? `${unreadCount} unread of ${currentItems.length}`
              : `All ${currentItems.length} read`;
          }
          if (markBtnDesktop) markBtnDesktop.disabled = unreadCount === 0;
          if (markBtnMobile) markBtnMobile.hidden = unreadCount === 0;

          if (!visible.length) {
            listEl.innerHTML = `<div class="card notif-empty">
              <div class="notif-empty-ico tone-${currentItems.length ? 'info' : 'ok'}">${I(currentItems.length ? 'bell' : 'check-circle')}</div>
              <h2>${currentItems.length ? 'No notifications in this filter' : 'All caught up'}</h2>
              <p>${currentItems.length ? 'Switch back to All notifications to review your other updates.' : 'Pending actions, case updates, and account alerts will appear here.'}</p>
              ${currentItems.length ? '<button type="button" class="btn btn-s sm" id="notif-reset-filter">Show all notifications</button>' : ''}
            </div>`;
            const resetBtn = EH.$('#notif-reset-filter', listEl);
            if (resetBtn) resetBtn.onclick = () => { activeFilter = 'all'; draw(); EH.toast('Showing all notifications', 'info'); };
            return;
          }

          listEl.innerHTML = visible.map(item => {
            const idx = currentItems.indexOf(item);
            const unread = !readIds.has(item.id);
            const btnCls = item.tone === 'bad' || item.tone === 'warn' ? 'btn-s' : 'btn-g';
            return `<article class="notif-card tone-${esc(item.tone)} ${unread ? 'is-unread' : 'is-read'}" data-notif-card="${idx}">
              <div class="notif-card-ico ico tone-${esc(item.tone)}">${I(item.icon)}</div>
              <div class="notif-card-main">
                <div class="notif-card-meta">
                  ${EH.badge(item.category, item.tone)}
                  ${unread ? '<span class="notif-unread-tag"><span class="notif-unread-dot" aria-hidden="true"></span>New</span>' : '<span class="notif-read-tag">Read</span>'}
                  ${item.time ? `<span class="notif-time">${esc(item.time)}</span>` : ''}
                </div>
                <h2 class="notif-card-title">${esc(item.title)}</h2>
                ${item.desc ? `<p class="notif-card-desc">${esc(item.desc)}</p>` : ''}
              </div>
              <div class="notif-card-act">
                <button type="button" class="btn ${btnCls} sm notif-open-btn" data-notif-idx="${idx}">${esc(item.cta)} ${I('arrow-right', 'sm')}</button>
              </div>
            </article>`;
          }).join('');
        };

        const openItem = idx => {
          const item = currentItems[Number(idx)];
          if (!item) return;
          readIds.add(item.id);
          syncBell();
          if (typeof item.onClick === 'function') {
            item.onClick(ctx);
            if (document.body.dataset.view === 'notifications') draw();
          } else if (item.href) {
            location.hash = item.href;
          } else {
            draw();
          }
        };

        const markAllRead = () => {
          currentItems.forEach(i => readIds.add(i.id));
          syncBell();
          draw();
          EH.toast('All notifications marked as read', 'ok');
        };

        EH.$('#notif-back', root).onclick = () => ctx.go(getBackRoute());
        if (markBtnDesktop) markBtnDesktop.onclick = markAllRead;
        if (markBtnMobile) markBtnMobile.onclick = markAllRead;
        if (refreshBtn) {
          refreshBtn.onclick = async () => {
            refreshBtn.disabled = true;
            refreshBtn.setAttribute('aria-busy', 'true');
            try {
              await EH.reload();
              syncBell();
              if (syncPills) syncPills();
              draw();
              EH.btnState(refreshBtn, 'ok');
              EH.toast('Notifications refreshed', 'ok');
            } catch (err) {
              EH.btnState(refreshBtn, 'err');
              EH.toast(err.message || 'Unable to refresh notifications.', 'err');
            } finally {
              if (refreshBtn.isConnected) {
                refreshBtn.disabled = false;
                refreshBtn.removeAttribute('aria-busy');
              }
            }
          };
        }
        EH.$$('[data-nfilter]', root).forEach(btn => {
          btn.onclick = () => { activeFilter = btn.dataset.nfilter; draw(); };
        });
        listEl.onclick = e => {
          const btn = e.target.closest('[data-notif-idx]');
          if (btn) { openItem(btn.dataset.notifIdx); return; }
          if (e.target.closest('a, button')) return;
          const sel = window.getSelection && window.getSelection();
          if (sel && sel.toString()) return;
          const card = e.target.closest('[data-notif-card]');
          if (card) openItem(card.dataset.notifCard);
        };

        draw();
      }
    };
  };

  /* ---------- workspace onboarding checklist ---------- */
  const obKey = trackKey => `ehuli.onboarding.v1.${EH.user ? EH.user.id : 'guest'}.${trackKey}`;
  EH.getOnboardingState = trackKey => {
    try {
      const parsed = JSON.parse(localStorage.getItem(obKey(trackKey)) || '{}');
      return {
        checked: Array.isArray(parsed.checked) ? parsed.checked : [],
        dismissed: !!parsed.dismissed
      };
    } catch (_) {
      return { checked: [], dismissed: false };
    }
  };
  EH.saveOnboardingState = (trackKey, next) => {
    try { localStorage.setItem(obKey(trackKey), JSON.stringify(next)); } catch (_) {}
  };
  EH.onboardingProgress = (trackKey, steps) => {
    const state = EH.getOnboardingState(trackKey);
    const checkedSet = new Set(state.checked);
    const items = (steps || []).map(step => {
      const auto = typeof step.autoDone === 'function' ? !!step.autoDone() : false;
      const done = auto || checkedSet.has(step.id);
      return { ...step, auto, done };
    });
    const done = items.filter(i => i.done).length;
    const total = items.length;
    return {
      items,
      done,
      total,
      pct: total ? Math.round((done / total) * 100) : 100,
      allDone: total > 0 && done === total,
      dismissed: state.dismissed
    };
  };
  EH.onboardingBanner = cfg => {
    if (!cfg || !cfg.steps || !cfg.steps.length) return '';
    const prog = EH.onboardingProgress(cfg.trackKey, cfg.steps);
    if (prog.dismissed || prog.allDone) return '';
    const nextStep = prog.items.find(i => !i.done);
    return `<div class="card card-b sect ob-banner" data-ob-banner="${esc(cfg.trackKey)}">
      <div class="ob-banner-top">
        <div class="ob-banner-copy">
          <div class="row wrap" style="gap:8px;margin-bottom:4px">
            ${EH.badge('Getting started', 'info')}
            <span class="mono muted" style="font-size:12px">${prog.done} of ${prog.total} complete</span>
          </div>
          <h3>${esc(cfg.bannerTitle || cfg.title || 'Complete your workspace setup')}</h3>
          <p class="muted">${nextStep ? `Next step: <b>${esc(nextStep.title)}</b> — ${esc(nextStep.summary)}` : esc(cfg.subtitle || '')}</p>
        </div>
        <div class="row wrap ob-banner-act">
          ${nextStep && nextStep.href ? `<a class="btn btn-s sm" href="${esc(nextStep.href)}">${esc(nextStep.cta || 'Open')} ${I('arrow-right', 'sm')}</a>` : ''}
          <a class="btn btn-g sm" href="#/onboarding">Full checklist</a>
          <button type="button" class="btn btn-g sm" data-ob-dismiss="${esc(cfg.trackKey)}">Dismiss</button>
        </div>
      </div>
      <div class="reg-prog-bar" style="margin-top:12px"><i style="width:${prog.pct}%"></i></div>
    </div>`;
  };
  EH.bindOnboardingBanner = (root, trackKey) => {
    if (!root) return;
    const btn = EH.$(`[data-ob-dismiss="${trackKey}"]`, root);
    if (!btn) return;
    btn.onclick = () => {
      const state = EH.getOnboardingState(trackKey);
      EH.saveOnboardingState(trackKey, { ...state, dismissed: true });
      const card = EH.$(`[data-ob-banner="${trackKey}"]`, root);
      if (card) card.remove();
      EH.toast('Onboarding checklist hidden. Reopen anytime from Getting Started.', 'info');
    };
  };
  EH.createOnboardingView = getConfig => ({
    title: 'Getting Started',
    render(root, ctx) {
      const cfg = typeof getConfig === 'function' ? getConfig() : getConfig;
      const prog = EH.onboardingProgress(cfg.trackKey, cfg.steps);
      root.innerHTML = EH.pageHead(
        cfg.title || 'Getting Started',
        cfg.subtitle || 'Follow these steps to set up your workspace',
        `<a class="btn btn-g" href="${esc(cfg.publicHref || 'onboarding.php')}">${I('book', 'sm')} Public guide</a><button type="button" class="btn btn-g" id="ob-ws-reset">Reset progress</button>`
      ) + `
        <div class="card card-b ob-ws-summary">
          <div class="row between wrap" style="gap:12px;margin-bottom:12px">
            <div class="row wrap" style="gap:8px">
              ${cfg.badgesHtml || ''}
              ${EH.badge(prog.allDone ? 'Setup complete' : `${prog.done} of ${prog.total} complete`, prog.allDone ? 'ok' : 'info')}
            </div>
            ${prog.dismissed && !prog.allDone ? '<button type="button" class="btn btn-s sm" id="ob-ws-restore">Show banner on dashboard</button>' : ''}
          </div>
          <div class="reg-prog-bar"><i style="width:${prog.pct}%"></i></div>
          <p class="hint" style="margin-top:10px">${prog.allDone ? 'All onboarding steps for your account are complete. You can revisit this checklist or reset it anytime.' : 'Steps tied to your live account state check off automatically. Mark the remaining walkthrough steps as you complete them.'}</p>
        </div>

        <div class="ob-ws-grid sect">
          <div class="card">
            <div class="card-h">
              <div>
                <h3>Your setup checklist</h3>
                <p>${esc(cfg.checklistHint || 'Role-specific tasks and shortcuts')}</p>
              </div>
              <span class="mono muted" style="font-size:12px">${prog.pct}%</span>
            </div>
            <div class="ob-ws-list">
              ${prog.items.map((step, idx) => `
                <div class="ob-ws-row ${step.done ? 'is-done' : ''}">
                  <label class="ob-ws-check" title="${step.auto ? 'Completed automatically from your account state' : 'Mark step complete'}">
                    <input type="checkbox" data-ws-step="${esc(step.id)}" ${step.done ? 'checked' : ''} ${step.auto ? 'disabled' : ''} aria-label="${esc(step.title)}">
                  </label>
                  <div class="ob-ws-body">
                    <div class="row wrap" style="gap:8px">
                      <span class="mono muted" style="font-size:12px">${String(idx + 1).padStart(2, '0')}</span>
                      <b>${esc(step.title)}</b>
                      ${step.auto ? EH.badge('Auto-verified', 'ok') : step.done ? EH.badge('Done', 'ok') : ''}
                    </div>
                    <p>${esc(step.summary)}</p>
                  </div>
                  ${step.href ? `<div class="ob-ws-act"><a class="btn ${step.done ? 'btn-g' : 'btn-s'} sm" href="${esc(step.href)}">${esc(step.cta || 'Open')} ${I('arrow-right', 'sm')}</a></div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>

          ${(cfg.tips && cfg.tips.length) ? `<div class="card ob-ws-tips">
            <div class="card-h"><div><h3>Key rules &amp; reminders</h3><p>${esc(cfg.tipsHint || 'Regulatory scope for your account')}</p></div></div>
            <div class="card-b"><ul class="checklist">${cfg.tips.map(t => `<li>${I('check-circle', 'sm')}<span>${esc(t)}</span></li>`).join('')}</ul></div>
          </div>` : ''}
        </div>
      `;

      EH.$$('[data-ws-step]', root).forEach(box => {
        box.onchange = () => {
          const state = EH.getOnboardingState(cfg.trackKey);
          const set = new Set(state.checked);
          if (box.checked) set.add(box.dataset.wsStep);
          else set.delete(box.dataset.wsStep);
          EH.saveOnboardingState(cfg.trackKey, { ...state, checked: [...set] });
          const nextProg = EH.onboardingProgress(cfg.trackKey, cfg.steps);
          ctx.rerender();
          if (box.checked && nextProg.allDone) {
            EH.toast('Onboarding complete! All setup steps finished.', 'ok');
          } else {
            EH.toast(box.checked ? 'Step marked complete.' : 'Step marked incomplete.', box.checked ? 'ok' : 'info');
          }
        };
      });

      const resetBtn = EH.$('#ob-ws-reset', root);
      if (resetBtn) resetBtn.onclick = () => {
        EH.saveOnboardingState(cfg.trackKey, { checked: [], dismissed: false });
        ctx.rerender();
        EH.toast('Onboarding progress reset.', 'info');
      };

      const restoreBtn = EH.$('#ob-ws-restore', root);
      if (restoreBtn) restoreBtn.onclick = () => {
        const state = EH.getOnboardingState(cfg.trackKey);
        EH.saveOnboardingState(cfg.trackKey, { ...state, dismissed: false });
        ctx.rerender();
        EH.toast('Onboarding banner restored on dashboard.', 'info');
      };
    }
  });

  /* ---------- app shell ---------- */
  EH.mount = cfg => {
    if (!EH.user || EH.user.role !== cfg.role) { location.replace(new URL('php/ehuli.php', EH.baseURL)); return; }
    const agency = EH.user.agency;
    document.body.dataset.role = cfg.role;
    let lastRoute = cfg.default;
    const readNotificationIds = new Set();
    const getNotifications = () => (typeof cfg.notifications === 'function' ? (cfg.notifications() || []) : []).map((item, idx) => {
      const tone = item.tone || 'info';
      const category = item.category || (tone === 'warn' || tone === 'bad' ? 'Action needed' : 'Updates');
      return {
        ...item,
        id: item.id || `${idx}:${item.title || ''}:${item.href || ''}`,
        tone,
        icon: item.icon || 'info',
        category,
        cta: item.cta || 'Open'
      };
    });
    if (!cfg.views.profile) cfg.views.profile = EH.defaultProfileView(cfg.role);
    const label = { admin:'Administrator', personnel:agency + ' Personnel', owner:'Vehicle Owner' }[cfg.role];
    const brandIcon = (cfg.role === 'personnel' && (agency === 'LTO' || agency === 'PNP'))
      ? `<div class="logo" title="${esc(agency)} Antique"><img src="${EH.agencyImg(agency)}" alt="${esc(agency)}"></div>`
      : '';
    const nav = cfg.nav.map(s => `<div class="sb-sec">${s.section}</div>` + s.items.map(i => {
      const val = i.pill ? (typeof i.pill === 'function' ? i.pill() : i.pill) : '';
      return `<a class="sb-link" href="#/${i.key}" data-k="${i.key}">${I(i.icon)}<span>${i.label}</span>${i.pill ? `<em class="pill ${i.hot ? 'hot' : ''}" style="font-style:normal" ${val ? '' : 'hidden'}>${val || ''}</em>` : ''}</a>`;
    }).join('')).join('');
    const allItems = cfg.nav.flatMap(s => s.items);
    const shortLbl = { dashboard:'Home', overview:'Home', users:'Users', roles:'Roles', owners:'Owners', audit:'Audit', settings:'Settings', record:'Record', search:'Search', cases:'Cases', mine:'My Log', reports:'Reports', vehicles:'Vehicles', violations:'Violations', guide:'Settle', onboarding:'Start', profile:'Profile' };
    const mobileKeys = cfg.role === 'personnel'
      ? ['dashboard', 'search', 'record', 'cases']
      : cfg.role === 'admin'
      ? ['dashboard', 'users', 'owners', 'audit']
      : ['overview', 'vehicles', 'violations', 'guide', 'profile'];
    const mobileTabs = mobileKeys.map(k => allItems.find(i => i.key === k)).filter(Boolean);
    const hasMoreTab = cfg.role !== 'owner' && allItems.length > mobileTabs.length;
    const bottomNavHtml = `<nav class="m-bottom-nav no-print" id="m-bottom-nav" aria-label="Mobile primary navigation">` +
      mobileTabs.map(i => {
        const pillVal = i.pill ? (typeof i.pill === 'function' ? i.pill() : i.pill) : '';
        const isCta = i.key === 'record';
        return `<a class="m-tab ${isCta ? 'm-tab-cta' : ''}" href="#/${i.key}" data-k="${i.key}">
          <span class="m-tab-ico">${I(i.icon)}${i.pill ? `<em class="m-badge ${i.hot ? 'hot' : ''}" ${pillVal ? '' : 'style="display:none"'}>${pillVal || ''}</em>` : ''}</span>
          <span class="m-tab-lbl">${esc(shortLbl[i.key] || i.label)}</span>
        </a>`;
      }).join('') +
      (hasMoreTab ? `<button type="button" class="m-tab" id="m-more-btn" data-more="1" aria-label="More menu">
        <span class="m-tab-ico">${I('menu')}</span>
        <span class="m-tab-lbl">More</span>
      </button>` : '') +
      `</nav>`;
    const logoFile = EH.getTheme() === 'light' ? 'ehuli-logo-light.webp' : 'ehuli-logo.webp';
    document.body.innerHTML = `<div class="app">
      <aside class="sidebar" id="sidebar" aria-label="Main navigation"><div class="sb-brand"><button type="button" class="tb-btn sb-close" id="sb-close" aria-label="Close menu"><span class="ham-ico is-x" aria-hidden="true"><span></span><span></span><span></span></span></button>${brandIcon}<div class="grow"><div class="brand-name"><img src="${EH.root}assets/images/${logoFile}" alt="eHuli" class="sb-ehuli-logo"></div><span class="sb-prov-tag">Antique Province</span><span class="sb-role-pill role-${esc(cfg.role)}">${esc(label)}</span></div></div>
      <nav class="sb-nav">${nav}</nav>
      <div class="sb-theme-wrap"><button type="button" class="sb-theme-btn" id="theme-toggle-sb" data-theme-toggle="sb"></button></div>
      <div class="sb-foot"><div class="signed-in-user"><b>${esc(EH.user.name)}</b><small>${esc(EH.user.username)}</small></div><button type="button" class="sb-logout-btn" id="logout" title="Sign out" aria-label="Sign out">${I('log-out')}<span>Sign out</span></button></div></aside>
      <div class="sb-scrim" id="scrim"></div>
      <div class="main"><header class="topbar"><button type="button" class="tb-btn menu-btn" id="menu" aria-label="Open menu" aria-controls="sidebar" aria-expanded="false"><span class="ham-ico" aria-hidden="true"><span></span><span></span><span></span></span></button>
        <div class="crumb"><span class="crumb-role">${label}</span>${I('chevron-right', 'sm')}<b id="crumb">Dashboard</b></div><span class="grow"></span>
        <div class="sys-chip"><span class="status-dot" aria-hidden="true"></span><span class="sys-text">Connected</span></div>
        <button type="button" class="tb-btn theme-btn-web" id="theme-toggle-web" data-theme-toggle="web"></button>
        <button type="button" class="tb-btn tb-bell" id="bell" title="Notifications" aria-label="Notifications">${I('bell')}<span class="dot" id="bell-dot" hidden></span></button>
        <button type="button" class="avatar tb-avatar-btn" id="tb-avatar" title="Profile & Security" aria-label="Go to profile and security">${esc(EH.initials(EH.user.name))}</button></header>
        <main class="view" id="view" tabindex="-1"><div id="view-content"></div></main><footer class="app-foot">eHuli · Traffic Violation Monitoring &amp; Vehicle History Management System · Province of Antique</footer></div>
      ${bottomNavHtml}</div>`;
    EH.syncThemeUI();
    EH.$('#theme-toggle-web').onclick = () => EH.toggleTheme();
    EH.$('#theme-toggle-sb').onclick = () => EH.toggleTheme();
    const sb = EH.$('#sidebar'), sc = EH.$('#scrim'), bnav = EH.$('#m-bottom-nav');
    let menuTrigger = null;
    const tog = o => {
      const wasOpen = sb.classList.contains('open');
      if (o && !wasOpen) menuTrigger = document.activeElement;
      sb.classList.toggle('open', o); sc.classList.toggle('show', o);
      EH.$('#menu').setAttribute('aria-expanded', String(o));
      if (moreBtn) moreBtn.setAttribute('aria-expanded', String(o));
      document.body.classList.toggle('menu-open', o);
      EH.$('.main').inert = o;
      if (bnav) bnav.inert = o;
      if (o) {
        sb.setAttribute('role', 'dialog'); sb.setAttribute('aria-modal', 'true');
        EH.$('#sb-close').focus({ preventScroll: true });
      } else {
        sb.removeAttribute('role'); sb.removeAttribute('aria-modal');
        if (wasOpen && menuTrigger && menuTrigger.isConnected) menuTrigger.focus({ preventScroll: true });
      }
    };
    const moreBtn = EH.$('#m-more-btn');
    EH.$('#menu').onclick = () => tog(!sb.classList.contains('open')); sc.onclick = () => tog(false); EH.$('#sb-close').onclick = () => tog(false);
    if (moreBtn) moreBtn.onclick = () => tog(!sb.classList.contains('open'));
    const tbAv = EH.$('#tb-avatar'); if (tbAv) tbAv.onclick = () => { location.hash = '#/profile'; };
    EH.$('#logout').onclick = EH.confirmLogout;
    const bell = EH.$('#bell'), bellDot = EH.$('#bell-dot');
    const syncBellIndicator = () => {
      const items = getNotifications();
      const unread = items.filter(i => !readNotificationIds.has(i.id)).length;
      if (bellDot) bellDot.hidden = unread === 0;
      if (bell) bell.setAttribute('aria-label', unread ? `Notifications (${unread} unread)` : items.length ? `Notifications (${items.length})` : 'Notifications');
    };
    const syncNavPills = () => {
      cfg.nav.forEach(s => s.items.forEach(i => {
        if (typeof i.pill === 'function') {
          const val = i.pill();
          const a = EH.$(`.sb-link[data-k="${i.key}"] .pill`);
          if (a) { a.textContent = val || ''; a.hidden = !val; }
          const mb = bnav && EH.$(`.m-tab[data-k="${i.key}"] .m-badge`, bnav);
          if (mb) { mb.textContent = val || ''; mb.style.display = val ? '' : 'none'; }
        }
      }));
    };
    if (!cfg.views.notifications) {
      cfg.views.notifications = EH.defaultNotificationsView({
        role: cfg.role,
        getNotifications,
        readIds: readNotificationIds,
        getBackRoute: () => lastRoute || cfg.default,
        syncBell: syncBellIndicator,
        syncPills: syncNavPills
      });
    }
    bell.onclick = () => {
      const currentKey = location.hash.replace(/^#\//, '').split('?')[0] || cfg.default;
      location.hash = currentKey === 'notifications' ? '#/' + (lastRoute || cfg.default) : '#/notifications';
    };

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !EH.$('.ov')) {
        if (sb.classList.contains('open')) tog(false);
        else if (document.body.dataset.view === 'notifications') location.hash = '#/' + (lastRoute || cfg.default);
      }
      if (e.key === 'Tab' && sb.classList.contains('open')) {
        const focusable = EH.$$('button:not(:disabled), a[href]', sb).filter(el => el.getClientRects().length);
        if (e.shiftKey && document.activeElement === focusable[0]) { e.preventDefault(); focusable.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === focusable.at(-1)) { e.preventDefault(); focusable[0].focus(); }
      }
    });
    window.addEventListener('resize', () => { if (innerWidth > 980) tog(false); });
    const host = EH.$('#view-content');
    let renderSequence = 0, renderedHash = null;
    const ctx = {
      agency,
      go: k => {
        const nextHash = '#/' + k;
        if (location.hash !== nextHash) location.hash = nextHash;
        route();
      },
      rerender: () => route()
    };
    async function route() {
      const sequence = ++renderSequence;
      renderedHash = location.hash;
      const key = location.hash.replace(/^#\//, '').split('?')[0] || cfg.default;
      const activeKey = Object.prototype.hasOwnProperty.call(cfg.views, key) ? key : cfg.default;
      const view = cfg.views[activeKey];
      document.body.dataset.view = activeKey;
      if (activeKey !== 'notifications') lastRoute = activeKey;
      EH.$$('.sb-link', sb).forEach(a => { a.classList.toggle('on', a.dataset.k === activeKey); if (a.dataset.k === activeKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (tbAv) tbAv.classList.toggle('on', activeKey === 'profile');
      if (bell) {
        bell.classList.toggle('on', activeKey === 'notifications');
        if (activeKey === 'notifications') bell.setAttribute('aria-current', 'page');
        else bell.removeAttribute('aria-current');
      }
      if (bnav) {
        EH.$$('.m-tab[data-k]', bnav).forEach(a => { a.classList.toggle('on', a.dataset.k === activeKey); if (a.dataset.k === activeKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
        if (moreBtn) moreBtn.classList.toggle('on', !mobileKeys.includes(activeKey) && activeKey !== 'notifications');
      }
      EH.$('#crumb').textContent = view.title; document.title = `${view.title} · eHuli ${label}`;
      EH.$$('body > .filter-sheet-panel, body > .filter-sheet-scrim').forEach(el => el.remove());
      document.body.classList.remove('sheet-open');
      host.onclick = null; host.onchange = null; host.innerHTML = ''; const root = document.createElement('div'); host.appendChild(root);
      tog(false); window.scrollTo({ top: 0 });
      try { await view.render(root, ctx); }
      catch (error) {
        if (sequence !== renderSequence) return;
        EH.toast(error.message || 'Unable to load this page.', 'err');
        root.innerHTML = EH.pageHead(view.title, '') + `<div class="card card-b">${EH.empty('Unable to load this page', error.message)}<button class="btn btn-p" id="retry-view">Try again</button></div>`;
        EH.$('#retry-view', root).onclick = route;
      }
      if (sequence !== renderSequence) return;
      EH.countUp(root);
      syncBellIndicator();
      if (location.hash) { const heading = EH.$('h1', root); if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); } }
      syncNavPills();
    }
    window.addEventListener('hashchange', () => {
      if (location.hash !== renderedHash) route();
    });
    route();
    EH.flushQueuedToast();
  };

  /* ---------- shared form bits ---------- */
  EH.pwToggle = root => EH.$$('.eye', root).forEach(b => b.onclick = () => {
    const i = b.parentElement.querySelector('input');
    if (!i) return;
    const show = i.type === 'password';
    i.type = show ? 'text' : 'password';
    b.innerHTML = I(show ? 'eye-off' : 'eye', 'sm');
    b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });
  EH.strength = (pw, minLength = 10) => { let s = 0; if (pw.length >= minLength) s++; if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++; return s; };
  EH.bindPasswordStrength = (input, { host, confirm, minLength = 10 } = {}) => {
    if (!input || !host) return () => {};
    let currentMin = minLength;
    const labels = ['', 'Weak', 'Fair', 'Good', 'Strong'];
    const tones = ['', 'bad', 'warn', 'info', 'ok'];
    const update = () => {
      const pw = input.value || '', cf = confirm ? confirm.value : '';
      if (!pw && !cf) { host.innerHTML = ''; return; }
      const rules = [
        [pw.length >= currentMin, `${currentMin}+ characters`],
        [/[A-Z]/.test(pw) && /[a-z]/.test(pw), 'Upper & lowercase'],
        [/\d/.test(pw), 'Number'],
        [/[^A-Za-z0-9]/.test(pw), 'Symbol']
      ];
      const score = rules.filter(([ok]) => ok).length;
      const matchNote = confirm && cf ? (pw === cf ? `<span class="pw-rule ok">${I('check', 'sm')} Passwords match</span>` : `<span class="pw-rule bad">${I('x', 'sm')} Passwords do not match</span>`) : '';
      host.innerHTML = `<div class="pw-meter" aria-live="polite"><div class="pw-meter-head"><span>Password strength</span><b class="pw-lbl tone-${tones[score] || 'bad'}">${labels[score] || 'Too weak'}</b></div><div class="pw-bars">${[1, 2, 3, 4].map(n => `<i class="${n <= score ? 'on tone-' + (tones[score] || 'bad') : ''}"></i>`).join('')}</div><div class="pw-rules">${rules.map(([ok, text]) => `<span class="pw-rule ${ok ? 'ok' : ''}">${I(ok ? 'check' : 'clock', 'sm')} ${esc(text)}</span>`).join('')}${matchNote}</div></div>`;
    };
    input.addEventListener('input', update);
    if (confirm) confirm.addEventListener('input', update);
    const api = () => { host.innerHTML = ''; };
    api.setMin = m => { currentMin = m; update(); };
    api.update = update;
    return api;
  };
  EH.generatePassword = (length = 14) => {
    const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '!@#$%&*?'];
    const all = sets.join('');
    const pick = str => { const buf = new Uint32Array(1); crypto.getRandomValues(buf); return str[buf[0] % str.length]; };
    const chars = sets.map(pick);
    while (chars.length < Math.max(12, length)) chars.push(pick(all));
    for (let i = chars.length - 1; i > 0; i--) { const buf = new Uint32Array(1); crypto.getRandomValues(buf); const j = buf[0] % (i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
    return chars.join('');
  };
  EH.accordion = root => EH.$$('.acc', root).forEach((a, i) => { const b = EH.$('button', a), panel = EH.$('.ab', a); panel.id = 'answer-' + i; b.setAttribute('aria-controls', panel.id); panel.hidden = true; b.onclick = () => { const open = a.classList.toggle('open'); b.setAttribute('aria-expanded', String(open)); panel.hidden = !open; }; });
})();
