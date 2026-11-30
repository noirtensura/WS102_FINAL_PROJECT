/* eHuli - same-origin PHP API client. Records stay on the server. */
(function () {
  const EH = (window.EH = window.EH || {});
  const script = document.currentScript;
  const scriptURL = new URL(script.src);
  // Apache collapses repeated slashes before setting the session cookie path.
  // Use the same path so the browser sends that cookie with every API request.
  scriptURL.pathname = scriptURL.pathname.replace(/\/{2,}/g, '/');
  EH.baseURL = new URL('../../', scriptURL).href;
  const apiURL = new URL('api/index.php', EH.baseURL);
  EH.MUNICIPALITIES = ['Anini-y', 'Barbaza', 'Belison', 'Bugasong', 'Caluya', 'Culasi', 'Hamtic', 'Laua-an', 'Libertad', 'Pandan', 'Patnongon', 'San Jose de Buenavista', 'San Remigio', 'Sebaste', 'Sibalom', 'Tibiao', 'Tobias Fornier', 'Valderrama'];
  EH.GROUP_LABEL = { admin: 'Administrator', lto: 'LTO Personnel', lto_sup: 'LTO Supervisor', pnp: 'PNP Personnel', owner: 'Vehicle Owner' };
  EH.STATUSES = ['Pending', 'Under Review', 'Contested', 'Settled', 'Dismissed', 'Forwarded'];
  EH.data = { users: [], vehicles: [], violations: [], audit: [], types: [], permissions: [], municipalities: [], settings: {}, ownershipRequests: [], myVehicleRequests: [], holidays: [], demeritSummary: null };
  EH.fmtPHP = amount => amount == null || amount === '' ? '' : 'PHP ' + Number(amount).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  EH.user = null;
  EH.csrfToken = '';
  EH.backendAvailable = false;
  class ApiError extends Error {
    constructor(message, status = 0, fields = {}) { super(message); this.name = 'ApiError'; this.status = status; this.fields = fields; }
  }
  EH.api = async (action, options = {}) => {
    const method = options.method || 'GET';
    const requestUserId = EH.user?.id ?? null;
    const ensureSameUser = () => {
      if (requestUserId === null || EH.user?.id === requestUserId) return;
      const message = EH.user ? 'Your account changed in another tab. Reload the page and try again.' : 'Your session has ended. Please sign in again.';
      location.replace(EH.user ? EH.workspaceURL(EH.user) : EH.landingURL('expired=1'));
      throw new ApiError(message, 419);
    };
    if (method !== 'GET' && !EH.csrfToken) {
      await EH.loadSession();
      ensureSameUser();
    }
    const url = new URL(apiURL);
    url.searchParams.set('action', action);
    Object.entries(options.query || {}).forEach(([key, value]) => { if (value !== undefined && value !== null) url.searchParams.set(key, String(value)); });
    const multipart = options.body instanceof FormData;
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), options.timeout || 30000);
    try {
      const response = await fetch(url, {
        method, credentials: 'same-origin', cache: 'no-store', signal: controller.signal,
        headers: { Accept: 'application/json', ...(method !== 'GET' ? { ...(!multipart ? { 'Content-Type': 'application/json' } : {}), 'X-CSRF-Token': EH.csrfToken } : {}) },
        ...(method !== 'GET' ? { body: multipart ? options.body : JSON.stringify(options.body || {}) } : {})
      });
      let result;
      try { result = await response.json(); } catch (_) { throw new ApiError('The server returned an invalid response. Please try again.', response.status); }
      if (!response.ok || result.error) {
        if (response.status === 419 && action !== 'session' && !options._csrfRetried) {
          // The CSRF token went stale (session regenerated in another tab, expired, or
          // garbage-collected). The server rejected the request before doing anything,
          // so fetch a fresh token and transparently retry once.
          let refreshed = false;
          try {
            await EH.loadSession();
            refreshed = !!EH.csrfToken;
          } catch (_) {}
          ensureSameUser();
          if (refreshed) {
            clearTimeout(timer);
            return EH.api(action, { ...options, _csrfRetried: true });
          }
        }
        const fields = result.error && result.error.fields || {};
        let message = result.error && result.error.message || 'The request could not be completed.';
        if (Object.keys(fields).length) {
          const details = Object.entries(fields).map(([key, text]) => key.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()) + ': ' + String(text)).join(' ');
          message = (message === 'Check the highlighted fields.' ? 'Please check your entries.' : message) + ' ' + details;
        }
        if (response.status === 401 && EH.user && !['login', 'session', 'register'].includes(action)) {
          EH.user = null;
          location.replace(EH.landingURL('expired=1'));
        }
        throw new ApiError(message, response.status, result.error && result.error.fields || {});
      }
      const data = result.data;
      if (data && data.csrfToken) EH.csrfToken = data.csrfToken;
      EH.backendAvailable = true;
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(error.name === 'AbortError' ? 'The request timed out. Please try again.' : 'Unable to reach the server. Check your connection and try again.');
    } finally { clearTimeout(timer); }
  };
  EH.loadSession = async () => {
    const session = await EH.api('session');
    EH.user = session.user || null;
    if (session.csrfToken) EH.csrfToken = session.csrfToken;
    return session;
  };
  EH.reload = async () => {
    const result = await EH.api('bootstrap');
    EH.user = result.user;
    // Preserve the object identity used by mounted views.
    Object.assign(EH.data, result);
    if (Array.isArray(result.municipalities) && result.municipalities.length) EH.MUNICIPALITIES = result.municipalities;
    return result;
  };
  EH.landingURL = (query = '') => new URL('php/ehuli.php' + (query ? '?' + query : ''), EH.baseURL).href;
  EH.workspaceURL = user => new URL('php/' + user.role + '.php', EH.baseURL).href;
  EH.can = key => !!(EH.user && EH.data.permissions.some(p => p.key === key && p[EH.user.group]));
  EH.ready = async (role, callback) => {
    document.body.innerHTML = '<main class="boot-state"><p role="status">Loading your workspace...</p></main>';
    try {
      await EH.loadSession();
      if (!EH.user) { location.replace(EH.landingURL('denied=' + role)); return; }
      if (EH.user.role !== role) { location.replace(EH.workspaceURL(EH.user)); return; }
      await EH.reload();
      await callback();
    } catch (error) {
      if (error.status === 401) { location.replace(EH.landingURL('expired=1')); return; }
      if (typeof EH.toast === 'function') EH.toast(error.message || 'Unable to open workspace.', 'err');
      document.body.innerHTML = `<main class="boot-state"><div class="card card-b"><h1>Unable to open workspace</h1><p class="muted">${EH.esc(error.message)}</p><div class="row wrap"><button class="btn btn-p" id="retry-workspace">Try again</button><a class="btn btn-g" href="${EH.landingURL()}">Back to sign in</a></div></div></main>`;
      document.querySelector('#retry-workspace').onclick = () => location.reload();
    }
  };
  EH.logout = async () => {
    await EH.api('logout', { method: 'POST' });
    EH.user = null; EH.csrfToken = '';
    location.replace(EH.landingURL('out=1'));
  };
  EH.csv = (filename, rows) => {
    const safeCell = value => {
      let text = String(value == null ? '' : value);
      if (typeof value === 'string' && /^[\s]*[=+\-@]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const blob = new Blob(['\uFEFF' + rows.map(row => row.map(safeCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  // Discard the retired local account store, never real server sessions.
  try {
    ['ehuli.db.v1', 'ehuli.remembered_role', 'ehuli.remembered_agency'].forEach(key => localStorage.removeItem(key));
    ['ehuli.session', 'ehuli.vfilter', 'ehuli.prefill'].forEach(key => sessionStorage.removeItem(key));
  } catch (_) {}
})();
