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
    moon:'<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'
  };
  EH.icon = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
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
  EH.monthKey = s => s.slice(0, 7);
  EH.initials = n => String(n).replace(/^(PO\d|PCpl|PSSg)\s/, '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  EH.debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  EH.root = '../';
  let memoryTheme = 'dark';
  EH.getTheme = () => { try { return localStorage.getItem('ehuli.theme') === 'light' ? 'light' : memoryTheme; } catch (_) { return memoryTheme; } };
  EH.syncThemeUI = () => {
    const theme = EH.getTheme();
    document.documentElement.dataset.theme = theme;
    if (document.body) document.body.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', theme === 'light' ? '#F4F7FB' : '#0B132B');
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
  EH.toggleTheme = () => EH.setTheme(EH.getTheme() === 'light' ? 'dark' : 'light');
  EH.syncThemeUI();

  EH.agencyImg = a => a === 'LTO' ? `${EH.root}assets/images/Land_Transportation_Office.svg.webp` : a === 'PNP' ? `${EH.root}assets/images/pnp.webp` : '';
  EH.agencyLogo = (a, cls = '') => {
    const src = EH.agencyImg(a);
    return src ? `<img src="${src}" alt="${esc(a)}" class="agency-seal ${cls}">` : '';
  };

  const TONE = { Pending:'warn', 'Under Review':'info', Settled:'ok', Forwarded:'violet', Unsettled:'warn', Resolved:'ok', Active:'ok', Inactive:'mute', Suspended:'bad', Verified:'ok', Expired:'bad', Conduction:'info' };
  EH.badge = (t, tone) => `<span class="badge b-${tone || TONE[t] || 'mute'}">${esc(t)}</span>`;
  EH.agencyTag = a => a === 'LTO'
    ? `<span class="tag tag-lto"><img src="${EH.agencyImg('LTO')}" alt="" class="tag-logo">LTO</span>`
    : a === 'PNP'
    ? `<span class="tag tag-pnp"><img src="${EH.agencyImg('PNP')}" alt="" class="tag-logo">PNP</span>`
    : `<span class="tag tag-adm">${esc(a)}</span>`;
  EH.plate = (v, sm) => `<span class="plate ${sm ? 'sm' : ''}"><b>${esc(v.plate || v.conduction)}</b><small>${v.plate ? 'Antique' : 'Conduction'}</small></span>`;
  EH.pageHead = (t, s, actions = '') => `<div class="page-head"><div><h1>${esc(t)}</h1>${s ? `<p>${esc(s)}</p>` : ''}</div><div class="row wrap no-print">${actions}</div></div>`;
  EH.statCard = ({ label, value, icon, tone = 'acc', delta }) => `<div class="card stat tone-${tone}"><div class="ico tone-${tone}">${I(icon)}</div>${delta ? `<span class="d tone-${tone}">${delta}</span>` : ''}<div class="v" data-count="${value}">${value}</div><div class="l">${label}</div></div>`;
  EH.countUp = root => EH.$$('[data-count]', root).forEach(el => {
    const end = +el.dataset.count; if (isNaN(end) || end === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t0 = performance.now();
    const step = t => { const p = Math.min(1, (t - t0) / 700); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
  EH.empty = (t = 'Nothing to show', s = '') => `<div class="empty">${I('search')}<div><b>${esc(t)}</b></div><div>${esc(s)}</div></div>`;

  /* ---------- toast ---------- */
  EH.toast = (msg, type = 'ok') => {
    let box = EH.$('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = EH.el(`<div class="toast ${type === 'ok' ? '' : type}">${I(type === 'ok' ? 'check-circle' : type === 'warn' ? 'alert' : 'x')}<span>${esc(msg)}</span></div>`);
    box.appendChild(t); setTimeout(() => { t.style.transition = '.3s'; t.style.opacity = 0; t.style.transform = 'translateY(8px)'; setTimeout(() => t.remove(), 300); }, 3200);
  };

  /* ---------- modal ---------- */
  let modalId = 0;
  EH.modal = ({ title, html = '', size = '', buttons = [], onMount }) => {
    const previousFocus = document.activeElement, titleId = 'modal-title-' + ++modalId;
    const ov = EH.el(`<div class="ov"><div class="modal ${size}" role="dialog" aria-modal="true" aria-labelledby="${titleId}" tabindex="-1"><div class="modal-h"><h3 id="${titleId}">${esc(title)}</h3><button class="btn btn-g icon" data-x aria-label="Close">${I('x')}</button></div><div class="modal-b" tabindex="0" role="region" aria-labelledby="${titleId}">${html}</div>${buttons.length ? '<div class="modal-f"></div>' : ''}</div></div>`);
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
        } catch (error) { EH.toast(error.message || 'The action could not be completed.', 'err'); }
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
  EH.confirm = (title, msg, onOk, label = 'Confirm', cls = 'btn-p') => EH.modal({ title, size: 'sm', html: `<p class="muted">${msg}</p>`, buttons: [{ label: 'Cancel' }, { label, cls, onClick: () => onOk() }] });

  /* ---------- charts ---------- */
  EH.bars = items => { if (!items.some(i => i.value > 0)) return EH.empty('No activity to display', 'Monthly totals will appear when records are available.'); const max = Math.max(1, ...items.map(i => i.value)); return `<div class="bars">${items.map((i, k) => `<div class="bc"><div class="bar" style="height:${Math.max(3, i.value / max * 100)}%;animation-delay:${k * 70}ms"><em>${i.value}</em></div><span>${esc(i.label)}</span></div>`).join('')}</div>`; };
  EH.hbars = items => { const max = Math.max(1, ...items.map(i => i.value)); return items.map((i, k) => `<div class="hbar"><span>${esc(i.label)}</span><b>${esc(i.value)}</b><div class="t" aria-hidden="true"><i style="width:${i.value / max * 100}%;animation-delay:${k * 60}ms"></i></div></div>`).join(''); };
  EH.donut = (items, centerLabel = 'Total') => {
    const total = items.reduce((a, i) => a + i.value, 0); const divisor = total || 1; const R = 56, C = 2 * Math.PI * R; let off = 0;
    const segs = items.map(i => { const len = i.value / divisor * C; const s = `<circle cx="75" cy="75" r="${R}" fill="none" stroke="${i.color}" stroke-width="20" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-off}" />`; off += len; return s; }).join('');
    return `<div class="donut-wrap"><div class="donut"><svg width="150" height="150" viewBox="0 0 150 150"><circle cx="75" cy="75" r="${R}" fill="none" stroke="var(--line)" stroke-width="20"/>${segs}</svg><div class="c"><b>${total}</b><small>${centerLabel}</small></div></div>
      <div class="legend">${items.map(i => `<div><i style="background:${i.color}"></i>${esc(i.label)}<b>${i.value}</b></div>`).join('')}</div></div>`;
  };

  /* ---------- data table ---------- */
  EH.table = (host, cfg) => {
    const st = { q:'', page:1, sort:null, dir:1, f:{} }; const size = cfg.pageSize || 8;
    host.innerHTML = `<div class="tbl-card"><div class="tbl-bar">${cfg.search === false ? '' : `<div class="iwrap">${I('search')}<input class="input" type="search" placeholder="${cfg.placeholder || 'Search…'}" aria-label="Search"></div>`}
      ${(cfg.filters || []).map((f, i) => `<select class="select" data-f="${i}" aria-label="${f.label}"><option value="">${f.label}: All</option>${f.options.map(o => `<option>${esc(o)}</option>`).join('')}</select>`).join('')}
      <span class="grow"></span>${cfg.toolbar || ''}</div><div class="tbl-wrap"><table class="tbl"><thead><tr>${cfg.columns.map((c, i) => `<th class="${c.sort ? 'sortable' : ''}" data-s="${i}" ${c.sort ? 'tabindex="0" aria-sort="none"' : ''} style="${c.w ? 'width:' + c.w : ''}">${c.label}</th>`).join('')}</tr></thead><tbody></tbody></table></div><div class="tbl-foot"><span></span><div class="pager"></div></div></div>`;
    const body = EH.$('tbody', host), info = EH.$('.tbl-foot span', host), pager = EH.$('.pager', host);
    const data = () => {
      let r = (typeof cfg.rows === 'function' ? cfg.rows() : cfg.rows).slice();
      if (st.q) r = r.filter(x => cfg.text(x).toLowerCase().includes(st.q));
      (cfg.filters || []).forEach((f, i) => { if (st.f[i]) r = r.filter(x => f.match(x, st.f[i])); });
      if (st.sort != null) { const g = cfg.columns[st.sort].sort; r.sort((a, b) => { const x = g(a), y = g(b); return (x > y ? 1 : x < y ? -1 : 0) * st.dir; }); }
      return r;
    };
    const draw = () => {
      const r = data(), pages = Math.max(1, Math.ceil(r.length / size)); st.page = Math.min(st.page, pages);
      const slice = r.slice((st.page - 1) * size, st.page * size);
      body.innerHTML = slice.length ? slice.map(row => `<tr class="${cfg.rowClass ? cfg.rowClass(row) : ''}" ${cfg.rowAttr ? cfg.rowAttr(row) : ''}>${cfg.columns.map(c => `<td class="${c.cls || ''}" data-label="${esc(c.label)}">${c.render(row)}</td>`).join('')}</tr>`).join('') : `<tr class="empty-row"><td colspan="${cfg.columns.length}">${EH.empty(cfg.empty || 'No records found', st.q || Object.values(st.f).some(Boolean) ? 'Try adjusting your search or filters.' : (cfg.emptyHint || 'Records will appear here when they are available.'))}</td></tr>`;
      info.textContent = r.length ? `Showing ${(st.page - 1) * size + 1}–${(st.page - 1) * size + slice.length} of ${r.length}` : '0 results';
      let b = `<button ${st.page === 1 ? 'disabled' : ''} data-p="${st.page - 1}" aria-label="Previous">${I('chevron-left', 'sm')}</button>`;
      for (let p = 1; p <= pages; p++) if (pages <= 6 || Math.abs(p - st.page) <= 1 || p === 1 || p === pages) b += `<button class="${p === st.page ? 'on' : ''}" data-p="${p}">${p}</button>`; else if (Math.abs(p - st.page) === 2) b += '<button disabled>…</button>';
      pager.innerHTML = b + `<button ${st.page === pages ? 'disabled' : ''} data-p="${st.page + 1}" aria-label="Next">${I('chevron-right', 'sm')}</button>`;
      if (cfg.onDraw) cfg.onDraw(host);
    };
    const q = EH.$('input[type=search]', host); if (q) q.oninput = EH.debounce(e => { st.q = e.target.value.trim().toLowerCase(); st.page = 1; draw(); }, 120);
    EH.$$('select[data-f]', host).forEach(s => s.onchange = e => { st.f[s.dataset.f] = e.target.value; st.page = 1; draw(); });
    pager.onclick = e => { const b = e.target.closest('button[data-p]'); if (b && !b.disabled) { st.page = +b.dataset.p; draw(); } };
    EH.$('thead', host).onclick = e => { const th = e.target.closest('th.sortable'); if (!th) return; const i = +th.dataset.s; st.dir = st.sort === i ? -st.dir : 1; st.sort = i; EH.$$('th.sortable', host).forEach(h => h.setAttribute('aria-sort', h === th ? (st.dir === 1 ? 'ascending' : 'descending') : 'none')); draw(); };
    EH.$('thead', host).onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('th.sortable')) { e.preventDefault(); e.target.click(); } };
    draw(); return { refresh: draw, rows: data };
  };

  /* ---------- account profile ---------- */
  EH.defaultProfileView = () => ({
    title: 'Profile & Security',
    render(root, ctx) {
      const u = EH.user, minimum = EH.data.settings.minPassword || 10;
      root.innerHTML = EH.pageHead('Profile & Security', 'Manage your contact details and account password.') + `
        <div class="grid g-main"><div class="col" style="gap:18px">
          <div class="card"><div class="card-h"><h2 class="form-section-title">Contact details</h2></div><form class="card-b form-grid" id="contact-form">
            <div class="field"><label for="profile-email">Email address *</label><input class="input" type="email" id="profile-email" autocomplete="email" value="${esc(u.email)}" required maxlength="190"></div>
            <div class="field"><label for="profile-phone">Contact number</label><input class="input" type="tel" id="profile-phone" autocomplete="tel" value="${esc(u.phone)}" maxlength="30"></div>
            <div class="full field-error" id="contact-error" role="alert"></div><div class="full"><button class="btn btn-p" type="submit">Save contact details</button></div></form></div>
          <div class="card"><div class="card-h"><h2 class="form-section-title">Change password</h2></div><form class="card-b form-grid" id="password-form">
            <p class="hint full">Use at least ${minimum} characters, including uppercase and lowercase letters, a number, and a symbol. Changing your password signs out other sessions.</p>
            <div class="field full"><label for="current-password">Current password *</label><input class="input" type="password" id="current-password" autocomplete="current-password" required></div>
            <div class="field"><label for="new-password">New password *</label><input class="input" type="password" id="new-password" autocomplete="new-password" minlength="${minimum}" maxlength="72" required></div>
            <div class="field"><label for="confirm-password">Confirm new password *</label><input class="input" type="password" id="confirm-password" autocomplete="new-password" minlength="${minimum}" maxlength="72" required></div>
            <div class="full field-error" id="password-error" role="alert"></div><div class="full"><button class="btn btn-p" type="submit">Update password</button></div></form></div>
        </div><div class="card card-b account-summary"><div class="ucell"><div class="avatar lg">${esc(EH.initials(u.name))}</div><div><h2 class="form-section-title">${esc(u.name)}</h2><p class="muted">${esc(u.username)}</p></div></div><div class="divider"></div>
          <dl class="kv"><dt>Account type</dt><dd>${esc(EH.GROUP_LABEL[u.group] || u.role)}</dd><dt>Status</dt><dd>${EH.badge(u.status)}</dd>${u.role === 'owner' ? `<dt>Verification</dt><dd>${EH.badge(u.verification)}</dd><dt>License number</dt><dd>${esc(u.license || 'Not provided')}</dd>` : ''}<dt>Member since</dt><dd>${EH.fmtDate(u.created)}</dd><dt>Last sign-in</dt><dd>${EH.fmtDT(u.lastLogin)}</dd></dl>
          <p class="hint" style="margin-top:18px">Contact an administrator to correct verified identity or role details.</p></div></div>`;
      EH.$('#contact-form', root).onsubmit = async e => {
        e.preventDefault(); const button = EH.$('button[type=submit]', e.target), error = EH.$('#contact-error', root);
        error.textContent = ''; button.disabled = true;
        try {
          await EH.api('profile', { method: 'POST', body: { email: EH.$('#profile-email', root).value.trim(), phone: EH.$('#profile-phone', root).value.trim() } });
          await EH.reload(); EH.toast('Contact details updated'); await ctx.rerender();
        } catch (err) { error.textContent = err.message; } finally { button.disabled = false; }
      };
      EH.$('#password-form', root).onsubmit = async e => {
        e.preventDefault(); const button = EH.$('button[type=submit]', e.target), error = EH.$('#password-error', root);
        error.textContent = '';
        const newPassword = EH.$('#new-password', root).value, confirmPassword = EH.$('#confirm-password', root).value;
        if (newPassword !== confirmPassword) { error.textContent = 'The new passwords do not match.'; EH.$('#confirm-password', root).focus(); return; }
        button.disabled = true;
        try {
          await EH.api('password', { method: 'POST', body: { currentPassword: EH.$('#current-password', root).value, newPassword, confirmPassword } });
          await EH.loadSession(); EH.toast('Password updated'); e.target.reset();
        } catch (err) { error.textContent = err.message; } finally { button.disabled = false; }
      };
    }
  });

  /* ---------- app shell ---------- */
  EH.mount = cfg => {
    if (!EH.user || EH.user.role !== cfg.role) { location.replace(new URL('index.html', EH.baseURL)); return; }
    const agency = EH.user.agency;
    document.body.dataset.role = cfg.role;
    if (!cfg.views.profile) cfg.views.profile = EH.defaultProfileView(cfg.role);
    const label = { admin:'Administrator', personnel:agency + ' Personnel', owner:'Vehicle Owner' }[cfg.role];
    const brandIcon = (cfg.role === 'personnel' && (agency === 'LTO' || agency === 'PNP'))
      ? `<div class="logo" title="${esc(agency)} Antique"><img src="${EH.agencyImg(agency)}" alt="${esc(agency)}"></div>`
      : '';
    const nav = cfg.nav.map(s => `<div class="sb-sec">${s.section}</div>` + s.items.map(i => `<a class="sb-link" href="#/${i.key}" data-k="${i.key}">${I(i.icon)}<span>${i.label}</span>${i.pill ? `<em class="pill ${i.hot ? 'hot' : ''}" style="font-style:normal">${typeof i.pill === 'function' ? i.pill() : i.pill}</em>` : ''}</a>`).join('')).join('');
    const allItems = cfg.nav.flatMap(s => s.items);
    const shortLbl = { dashboard:'Home', overview:'Home', users:'Users', roles:'Roles', owners:'Owners', audit:'Audit', settings:'Settings', record:'Record', search:'Search', cases:'Cases', mine:'My Log', reports:'Reports', vehicles:'Vehicles', violations:'Violations', guide:'Settle', profile:'Profile' };
    const mobileKeys = cfg.role === 'personnel'
      ? ['dashboard', 'search', 'record', 'cases']
      : cfg.role === 'admin'
      ? ['dashboard', 'users', 'owners', 'audit']
      : allItems.map(i => i.key).slice(0, 5);
    const mobileTabs = mobileKeys.map(k => allItems.find(i => i.key === k)).filter(Boolean);
    const hasMoreTab = allItems.length > mobileTabs.length;
    const bottomNavHtml = `<nav class="m-bottom-nav no-print" id="m-bottom-nav" aria-label="Mobile primary navigation">` +
      mobileTabs.map(i => {
        const pillVal = i.pill ? (typeof i.pill === 'function' ? i.pill() : i.pill) : '';
        const isCta = i.key === 'record';
        return `<a class="m-tab ${isCta ? 'm-tab-cta' : ''}" href="#/${i.key}" data-k="${i.key}">
          <span class="m-tab-ico">${I(i.icon)}${pillVal ? `<em class="m-badge ${i.hot ? 'hot' : ''}">${pillVal}</em>` : ''}</span>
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
      <aside class="sidebar" id="sidebar" aria-label="Main navigation"><div class="sb-brand">${brandIcon}<div class="grow"><div class="brand-name"><img src="${EH.root}assets/images/${logoFile}" alt="eHuli" class="sb-ehuli-logo"></div><small>${label}</small></div><button class="tb-btn sb-close" id="sb-close" aria-label="Close menu">${I('x', 'sm')}</button></div>
      <nav class="sb-nav">${nav}</nav>
      <div class="sb-theme-wrap"><button type="button" class="sb-theme-btn" id="theme-toggle-sb" data-theme-toggle="sb"></button></div>
      <div class="sb-foot"><div class="signed-in-user"><b>${esc(EH.user.name)}</b><small>${esc(EH.user.username)}</small></div><button type="button" class="sb-logout-btn" id="logout" title="Sign out" aria-label="Sign out">${I('log-out')}<span>Sign out</span></button></div></aside>
      <div class="sb-scrim" id="scrim"></div>
      <div class="main"><header class="topbar"><button class="tb-btn menu-btn" id="menu" aria-label="Open menu" aria-controls="sidebar" aria-expanded="false">${I('menu')}</button>
        <div class="crumb"><span class="crumb-role">${label}</span>${I('chevron-right', 'sm')}<b id="crumb">Dashboard</b></div><span class="grow"></span>
        <div class="sys-chip"><span class="sys-text">Signed in</span></div>
        <button type="button" class="tb-btn theme-btn-web" id="theme-toggle-web" data-theme-toggle="web"></button>
        <div style="position:relative"><button class="tb-btn" id="bell" aria-label="Notifications" aria-controls="bell-dd" aria-expanded="false">${I('bell')}</button>
          <div class="dd" id="bell-dd"><div class="dd-h">Notifications</div>${EH.empty('No notifications', 'New updates will appear here.')}</div></div>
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
        EH.$('#sb-close').focus();
      } else {
        sb.removeAttribute('role'); sb.removeAttribute('aria-modal');
        if (wasOpen && menuTrigger && menuTrigger.isConnected) menuTrigger.focus();
      }
    };
    const moreBtn = EH.$('#m-more-btn');
    EH.$('#menu').onclick = () => tog(true); sc.onclick = () => tog(false); EH.$('#sb-close').onclick = () => tog(false);
    if (moreBtn) moreBtn.onclick = () => tog(!sb.classList.contains('open'));
    const tbAv = EH.$('#tb-avatar'); if (tbAv) tbAv.onclick = () => { location.hash = '#/profile'; };
    EH.$('#logout').onclick = () => EH.confirm('Sign out', 'End your current session?', EH.logout, 'Sign out');
    const dd = EH.$('#bell-dd'), bell = EH.$('#bell');
    const closeNotifications = () => { dd.classList.remove('open'); bell.setAttribute('aria-expanded', 'false'); };
    bell.onclick = e => { e.stopPropagation(); bell.setAttribute('aria-expanded', String(dd.classList.toggle('open'))); };
    document.addEventListener('click', e => { if (!dd.contains(e.target)) closeNotifications(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !EH.$('.ov')) { closeNotifications(); tog(false); }
      if (e.key === 'Tab' && sb.classList.contains('open')) {
        const focusable = EH.$$('button:not(:disabled), a[href]', sb).filter(el => el.getClientRects().length);
        if (e.shiftKey && document.activeElement === focusable[0]) { e.preventDefault(); focusable.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === focusable.at(-1)) { e.preventDefault(); focusable[0].focus(); }
      }
    });
    window.addEventListener('resize', () => { if (innerWidth > 980) tog(false); });
    const host = EH.$('#view-content');
    const ctx = { agency, go: k => { location.hash = '#/' + k; }, rerender: () => route() };
    let renderSequence = 0;
    async function route() {
      const sequence = ++renderSequence;
      const key = location.hash.replace(/^#\//, '').split('?')[0] || cfg.default;
      const activeKey = Object.prototype.hasOwnProperty.call(cfg.views, key) ? key : cfg.default;
      const view = cfg.views[activeKey];
      EH.$$('.sb-link', sb).forEach(a => { a.classList.toggle('on', a.dataset.k === activeKey); if (a.dataset.k === activeKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (tbAv) tbAv.classList.toggle('on', activeKey === 'profile');
      if (bnav) {
        EH.$$('.m-tab[data-k]', bnav).forEach(a => { a.classList.toggle('on', a.dataset.k === activeKey); if (a.dataset.k === activeKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
        if (moreBtn) moreBtn.classList.toggle('on', !mobileKeys.includes(activeKey));
      }
      EH.$('#crumb').textContent = view.title; document.title = `${view.title} · eHuli ${label}`;
      host.onclick = null; host.onchange = null; host.innerHTML = ''; const root = document.createElement('div'); host.appendChild(root);
      closeNotifications(); tog(false); window.scrollTo({ top: 0 });
      try { await view.render(root, ctx); }
      catch (error) {
        if (sequence !== renderSequence) return;
        root.innerHTML = EH.pageHead(view.title, '') + `<div class="card card-b">${EH.empty('Unable to load this page', error.message)}<button class="btn btn-p" id="retry-view">Try again</button></div>`;
        EH.$('#retry-view', root).onclick = route;
      }
      if (sequence !== renderSequence) return;
      EH.countUp(root);
      if (location.hash) { const heading = EH.$('h1', root); if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); } }
      cfg.nav.forEach(s => s.items.forEach(i => {
        if (typeof i.pill === 'function') {
          const val = i.pill();
          const a = EH.$(`.sb-link[data-k="${i.key}"] .pill`); if (a) a.textContent = val;
          const mb = bnav && EH.$(`.m-tab[data-k="${i.key}"] .m-badge`, bnav);
          if (mb) { mb.textContent = val; mb.style.display = val ? '' : 'none'; }
        }
      }));
    }
    window.addEventListener('hashchange', route); route();
  };

  /* ---------- shared form bits ---------- */
  EH.pwToggle = root => EH.$$('.eye', root).forEach(b => b.onclick = () => { const i = b.parentElement.querySelector('input'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; b.innerHTML = I(show ? 'eye-off' : 'eye'); });
  EH.strength = pw => { let s = 0; if (pw.length >= 10) s++; if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++; return s; };
  EH.accordion = root => EH.$$('.acc', root).forEach((a, i) => { const b = EH.$('button', a), panel = EH.$('.ab', a); panel.id = 'answer-' + i; b.setAttribute('aria-controls', panel.id); panel.hidden = true; b.onclick = () => { const open = a.classList.toggle('open'); b.setAttribute('aria-expanded', String(open)); panel.hidden = !open; }; });
})();
