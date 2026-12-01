/* eHuli - role-based onboarding walkthrough for Vehicle Owners, LTO Personnel, and PNP Personnel. */
(function () {
  const { $, $$, esc, icon: I } = EH;
  EH.root = '../';

  const TRACKS = {
    owner: {
      title: 'Vehicle owner',
      scope: 'RA 10173 Privacy · DOTr MC 2026-001 (15 working days) · Admin-verified access',
      registerHref: 'owner-register.php',
      registerLabel: 'Create owner account',
      signinHref: 'ehuli.php?role=owner',
      capabilities: [
        'Inspect official case timelines for your linked vehicles only',
        'Track 15-working-day LTO deadlines, alarms & RA 10930 demerits',
        'File written contests before paying & report sales (RA 12209)',
        'Locate LTO offices & inquiry points across all 18 Antique towns'
      ],
      steps: [
        {
          short: 'Register & verify ID',
          title: 'Register and verify your identity',
          detail: 'Complete owner registration with your vehicle claim and optional ID check. Accounts start pending while reviewed, and uploaded IDs are never saved publicly.'
        },
        {
          short: 'Admin approval',
          title: 'Get your account and vehicle linked',
          detail: 'A province administrator verifies your identity and links your vehicle record against LTO OR/CR documents. Until verified, vehicle data stays private.'
        },
        {
          short: 'Track records',
          title: 'Track deadlines and demerits',
          detail: 'Review unsettled citations, 15-working-day LTO settlement deadlines, and RA 10930 demerits. Paying admits the offense — file a written contest first if disputing.'
        },
        {
          short: 'Settle or contest',
          title: 'Find where to settle or contest',
          detail: 'Use Settlement Guide to match citations to LTO Antique, Pandan Extension, PHPT, or municipal treasurers, and keep your Official Receipt (OR) to verify closure.'
        }
      ],
      checklist: [
        { id: 'id_photo', label: 'Valid Government ID', detail: 'Driver\'s License or Passport (JPEG/PNG, max 2 MB)' },
        { id: 'license', label: 'Driver\'s License #', detail: 'Active LTO license number matching your ID' },
        { id: 'orcr', label: 'Vehicle OR / CR Details', detail: 'Plate or conduction #, MV file #, make and model' },
        { id: 'contact', label: 'Active Email & Rules', detail: 'Email for notices & reviewed 15-working-day contest rules' }
      ]
    },
    lto: {
      title: 'LTO personnel',
      scope: 'DOTr MC 2026-001 · JAO 2014-01 · LETAS · Role-scoped agency access',
      registerHref: 'personnel-register.php?agency=LTO',
      registerLabel: 'Request LTO access',
      signinHref: 'ehuli.php?role=personnel&agency=LTO',
      capabilities: [
        'Issue e-TOP & TOP citations with automatic 15-working-day deadlines',
        'Inspect Antique vehicles by plate, MV file, or conduction sticker',
        'Record LETAS contest rulings & Official Receipt (OR) settlements',
        'Queue owner confirmation emails & export agency CSV reports'
      ],
      steps: [
        {
          short: 'Submit request',
          title: 'Request LTO personnel access',
          detail: 'Choose LTO on personnel registration, enter your badge ID, Antique station assignment, designation, and complete ID document verification.'
        },
        {
          short: 'Role approval',
          title: 'Get your credentials approved',
          detail: 'A province administrator confirms your LTO identity and assigns LTO Personnel or LTO Supervisor permissions enforced server-side on every action.'
        },
        {
          short: 'Record TOP / e-TOP',
          title: 'Look up vehicles and issue citations',
          detail: 'Inspect prior LTO citations and alarms, then record e-TOP or TOP apprehensions with live JAO 2014-01 tiered fine, demerit, and LTMS Alert tagging.'
        },
        {
          short: 'Adjudicate & settle',
          title: 'Manage LETAS contests and settlements',
          detail: 'Record LETAS rulings, verify Antique PHPT clearance on HPG-flagged cases, encode Official Receipts, and automatically queue owner email confirmations.'
        }
      ],
      checklist: [
        { id: 'badge', label: 'LTO Badge / Employee ID', detail: 'Official LTO personnel identifier for verification' },
        { id: 'station', label: 'Station & Designation', detail: 'Assigned Antique office (San Jose / Pandan) & role' },
        { id: 'id_doc', label: 'Identity Verification', detail: 'Valid government or agency ID photo (JPEG/PNG, max 2 MB)' },
        { id: 'jao', label: 'JAO & LETAS Scope', detail: 'Reviewed JAO 2014-01 tiers, LETAS rulings & OR encoding' }
      ]
    },
    pnp: {
      title: 'PNP personnel',
      scope: 'RA 4136 Sec. 29/62 · DILG · Antique PHPT Clearance · Agency-scoped access',
      registerHref: 'personnel-register.php?agency=PNP',
      registerLabel: 'Request PNP access',
      signinHref: 'ehuli.php?role=personnel&agency=PNP',
      capabilities: [
        'Issue municipal TCT & OVR tickets within your station jurisdiction',
        'Issue LTO-routed TOP / e-TOP with an active LTO Deputation Order #',
        'Record vehicle impounds & Antique PHPT / HPG clearances before settlement',
        'Inspect PNP-scoped vehicle histories & export municipal reports'
      ],
      steps: [
        {
          short: 'Submit request',
          title: 'Request PNP personnel access',
          detail: 'Select PNP on personnel registration, enter badge ID, Antique MPS or PHPT unit, and include your LTO Deputation Order # and expiry if deputized.'
        },
        {
          short: 'Verify deputation',
          title: 'Verify your agency and deputation',
          detail: 'An administrator verifies your PNP credentials and active LTO deputation status. Non-deputized officers are automatically scoped to municipal TCT / OVR.'
        },
        {
          short: 'Record tickets',
          title: 'Issue citations and flag impounds',
          detail: 'Look up the vehicle, select your authorized ticket instrument, and flag PNP-HPG clearance for impounded or alarmed vehicles under RA 4136 Sec. 29.'
        },
        {
          short: 'PHPT clearance',
          title: 'Record PHPT clearances and review reports',
          detail: 'Record the Antique PHPT Clearance / MVCC # once cleared so LTO can complete final settlement, and monitor station enforcement trends under Reports.'
        }
      ],
      checklist: [
        { id: 'badge', label: 'PNP Badge / Account ID', detail: 'Official PNP badge number or personnel identifier' },
        { id: 'station', label: 'Station / HPG Unit', detail: 'Assigned Municipal Police Station (MPS) or Antique PHPT' },
        { id: 'deputation', label: 'LTO Deputation Order #', detail: 'Optional — required only if issuing LTO TOP / e-TOP' },
        { id: 'id_doc', label: 'ID Photo & Ticketing Scope', detail: 'Valid ID (max 2 MB) & reviewed RA 4136 / PHPT rules' }
      ]
    }
  };

  const query = new URLSearchParams(location.search);
  const requestedRole = query.get('role');
  let activeRole = Object.hasOwn(TRACKS, requestedRole) ? requestedRole : 'owner';
  const activeStepByRole = { owner: 0, lto: 0, pnp: 0 };

  const storageKey = role => `ehuli.onboard.prep.${role}`;
  const checksByRole = { owner: new Set(), lto: new Set(), pnp: new Set() };
  let storageAvailable = true;
  const loadChecks = role => {
    if (storageAvailable) {
      try {
        const parsed = JSON.parse(localStorage.getItem(storageKey(role)) || '[]');
        checksByRole[role] = new Set(Array.isArray(parsed) ? parsed : []);
      } catch (error) {
        if (error instanceof SyntaxError) checksByRole[role] = new Set();
        else storageAvailable = false;
      }
    }
    return checksByRole[role];
  };
  const saveChecks = (role, set) => {
    if (storageAvailable) {
      try { localStorage.setItem(storageKey(role), JSON.stringify([...set])); }
      catch (_) { storageAvailable = false; }
    }
  };

  const panel = $('#ob-panel');
  const signinTop = $('#ob-signin-top');
  const roleTabs = $$('[data-ob-role]');

  function syncRoleTabs() {
    roleTabs.forEach(btn => {
      const on = btn.dataset.obRole === activeRole;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
      btn.tabIndex = on ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', 'tab-' + activeRole);
    if (!EH.user) signinTop.href = TRACKS[activeRole].signinHref;
  }

  function showStep(index) {
    const track = TRACKS[activeRole];
    const step = track.steps[index];
    if (!step) return;

    activeStepByRole[activeRole] = index;
    $$('[data-ob-step]', panel).forEach(button => {
      if (Number(button.dataset.obStep) === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    $('#ob-step-count').textContent = `Step ${index + 1} of ${track.steps.length}`;
    $('#ob-step-title').textContent = step.title;
    $('#ob-step-detail').textContent = step.detail;

    const previous = $('#ob-prev');
    const next = $('#ob-next');
    const focused = document.activeElement;
    previous.disabled = index === 0;
    next.disabled = index === track.steps.length - 1;
    if ((focused === previous && previous.disabled) || (focused === next && next.disabled)) {
      $('#ob-step-title').focus();
    }
  }

  function syncChecklist() {
    const track = TRACKS[activeRole];
    const checks = checksByRole[activeRole];
    const doneCount = track.checklist.filter(item => checks.has(item.id)).length;
    $('#ob-prep-count').textContent = `${doneCount} of ${track.checklist.length} ready`;
    $('#ob-prep-progress').value = doneCount;
    $('#ob-reset-checks').disabled = doneCount === 0;
    $$('[data-ob-check]', panel).forEach(box => {
      box.checked = checks.has(box.dataset.obCheck);
      box.closest('label').classList.toggle('is-checked', box.checked);
    });
  }

  function renderPanel() {
    const track = TRACKS[activeRole];
    syncRoleTabs();
    loadChecks(activeRole);

    panel.innerHTML = `
      <div class="card ob-main-card">
        <ol class="ob-stepper" aria-label="${esc(track.title)} setup steps">
          ${track.steps.map((step, index) => `
            <li class="ob-stepper-item">
              <button type="button" class="ob-step-chip" data-ob-step="${index}">
                <span class="ob-step-dot mono">${index + 1}</span>
                <span class="ob-step-label">${esc(step.short)}</span>
              </button>
              ${index < track.steps.length - 1 ? '<span class="ob-step-line" aria-hidden="true"></span>' : ''}
            </li>
          `).join('')}
        </ol>

        <div class="ob-body-split">
          <div class="ob-walkthrough">
            <div class="ob-step-copy" aria-live="polite" aria-atomic="true">
              <p id="ob-step-count" class="ob-step-count mono"></p>
              <h2 id="ob-step-title" tabindex="-1"></h2>
              <p id="ob-step-detail"></p>
            </div>
            <div class="ob-step-nav">
              <button type="button" class="btn btn-g" id="ob-prev">${I('arrow-left', 'sm')} Previous</button>
              <button type="button" class="btn btn-g" id="ob-next">Next ${I('arrow-right', 'sm')}</button>
            </div>
            <a href="${esc(track.registerHref)}" class="btn ob-cta-pri">${esc(track.registerLabel)} ${I('arrow-right', 'sm')}</a>
            <details class="ob-capabilities">
              <summary>What you can do</summary>
              <ul class="checklist ob-checklist">
                ${track.capabilities.map(item => `<li>${I('check-circle', 'sm')}<span>${esc(item)}</span></li>`).join('')}
              </ul>
            </details>
          </div>
          <div class="ob-req-pane">
            <div class="ob-req-head">
              <div>
                <h2 class="ob-sec-title">What to have ready</h2>
                <p class="ob-sec-sub">Use this checklist to prepare for registration.</p>
              </div>
              <div class="ob-req-progress">
                <div class="ob-req-progress-top">
                  <span class="ob-ready-count mono" id="ob-prep-count" role="status"></span>
                  <button type="button" class="ob-reset-link" id="ob-reset-checks" aria-label="Reset registration checklist">Reset</button>
                </div>
                <progress id="ob-prep-progress" class="ob-mini-bar" max="${track.checklist.length}" aria-label="Registration checklist progress"></progress>
              </div>
            </div>

            <div class="ob-check-rows">
              ${track.checklist.map(item => `
                <label class="ob-check-row">
                  <input type="checkbox" data-ob-check="${esc(item.id)}">
                  <span class="ob-check-title">${esc(item.label)}</span>
                  <span class="ob-check-detail">${esc(item.detail)}</span>
                </label>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <p class="ob-compliance">${I('shield', 'sm')}<span>${esc(track.scope)}</span></p>
    `;

    showStep(activeStepByRole[activeRole]);
    syncChecklist();

    $$('[data-ob-step]', panel).forEach(btn => {
      btn.onclick = () => showStep(Number(btn.dataset.obStep));
    });
    $('#ob-prev').onclick = () => showStep(activeStepByRole[activeRole] - 1);
    $('#ob-next').onclick = () => showStep(activeStepByRole[activeRole] + 1);

    $$('[data-ob-check]', panel).forEach(box => {
      box.onchange = () => {
        const current = loadChecks(activeRole);
        if (box.checked) current.add(box.dataset.obCheck);
        else current.delete(box.dataset.obCheck);
        saveChecks(activeRole, current);
        syncChecklist();
      };
    });
    $('#ob-reset-checks').onclick = () => {
      checksByRole[activeRole].clear();
      saveChecks(activeRole, checksByRole[activeRole]);
      syncChecklist();
      $('[data-ob-check]', panel).focus();
    };
  }

  const selectRole = (next, focusTab = false) => {
    if (next !== activeRole) {
      activeRole = next;
      try {
        const url = new URL(location.href);
        url.searchParams.set('role', activeRole);
        history.replaceState(null, '', url);
      } catch (_) {}
      renderPanel();
    }
    if (focusTab) {
      const target = roleTabs.find(t => t.dataset.obRole === activeRole);
      if (target) target.focus();
    }
  };
  roleTabs.forEach((btn, idx) => {
    btn.onclick = () => selectRole(btn.dataset.obRole);
    btn.onkeydown = e => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % roleTabs.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + roleTabs.length) % roleTabs.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = roleTabs.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        selectRole(roleTabs[nextIdx].dataset.obRole, true);
      }
    };
  });

  $('#ob-ic-owner').innerHTML = I('car');
  $('#ob-theme-btn').onclick = EH.toggleTheme;

  EH.syncThemeUI();
  renderPanel();
  EH.flushQueuedToast();

  EH.loadSession().then(session => {
    if (session && session.user) {
      signinTop.href = EH.workspaceURL(session.user);
      signinTop.textContent = 'Open workspace';
    }
  }).catch(() => {});
})();
