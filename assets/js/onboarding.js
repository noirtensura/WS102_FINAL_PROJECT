/* eHuli - role-based onboarding walkthrough for Vehicle Owners, LTO Personnel, and PNP Personnel. */
(function () {
  const { $, $$, esc, icon: I, badge } = EH;
  EH.root = '../';

  const TRACKS = {
    owner: {
      key: 'owner',
      title: 'Vehicle Owner',
      prepLabel: 'vehicle owner',
      scope: 'RA 10173 Privacy · DOTr MC 2026-001 (15 working days) · Admin-verified access',
      registerHref: 'owner-register.php',
      registerLabel: 'Create owner account',
      signinHref: 'ehuli.php?role=owner',
      signinLabel: 'Back to sign in',
      capabilities: [
        'Inspect official case timelines for your linked vehicles only',
        'Track 15-working-day LTO deadlines, alarms & RA 10930 demerits',
        'File written contests before paying & report sales (RA 12209)',
        'Locate LTO offices & inquiry points across all 18 Antique towns'
      ],
      steps: [
        {
          short: 'Register & verify ID',
          title: 'Step 1 · Register and verify identity',
          detail: 'Complete owner registration with your vehicle claim and optional ID check. Accounts start pending while reviewed, and uploaded IDs are never saved publicly.'
        },
        {
          short: 'Admin approval',
          title: 'Step 2 · Administrator approval & linking',
          detail: 'A province administrator verifies your identity and links your vehicle record against LTO OR/CR documents. Until verified, vehicle data stays private.'
        },
        {
          short: 'Track records',
          title: 'Step 3 · Track deadlines & demerits',
          detail: 'Review unsettled citations, 15-working-day LTO settlement deadlines, and RA 10930 demerits. Paying admits the offense — file a written contest first if disputing.'
        },
        {
          short: 'Settle or contest',
          title: 'Step 4 · Settle or contest locally',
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
      key: 'lto',
      title: 'LTO Personnel',
      prepLabel: 'LTO personnel',
      scope: 'DOTr MC 2026-001 · JAO 2014-01 · LETAS · Role-scoped agency access',
      registerHref: 'personnel-register.php?agency=LTO',
      registerLabel: 'Request LTO access',
      signinHref: 'ehuli.php?role=personnel&agency=LTO',
      signinLabel: 'Back to sign in',
      capabilities: [
        'Issue e-TOP & TOP citations with automatic 15-working-day deadlines',
        'Inspect Antique vehicles by plate, MV file, or conduction sticker',
        'Record LETAS contest rulings & Official Receipt (OR) settlements',
        'Queue owner confirmation emails & export agency CSV reports'
      ],
      steps: [
        {
          short: 'Submit request',
          title: 'Step 1 · Submit LTO personnel request',
          detail: 'Choose LTO on personnel registration, enter your badge ID, Antique station assignment, designation, and complete ID document verification.'
        },
        {
          short: 'Role approval',
          title: 'Step 2 · Administrator credential approval',
          detail: 'A province administrator confirms your LTO identity and assigns LTO Personnel or LTO Supervisor permissions enforced server-side on every action.'
        },
        {
          short: 'Record TOP / e-TOP',
          title: 'Step 3 · Look up vehicles & issue citations',
          detail: 'Inspect prior LTO citations and alarms, then record e-TOP or TOP apprehensions with live JAO 2014-01 tiered fine, demerit, and LTMS Alert tagging.'
        },
        {
          short: 'Adjudicate & settle',
          title: 'Step 4 · Manage LETAS contests & OR encoding',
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
      key: 'pnp',
      title: 'PNP Personnel',
      prepLabel: 'PNP personnel',
      scope: 'RA 4136 Sec. 29/62 · DILG · Antique PHPT Clearance · Agency-scoped access',
      registerHref: 'personnel-register.php?agency=PNP',
      registerLabel: 'Request PNP access',
      signinHref: 'ehuli.php?role=personnel&agency=PNP',
      signinLabel: 'Back to sign in',
      capabilities: [
        'Issue municipal TCT & OVR tickets within your station jurisdiction',
        'Issue LTO-routed TOP / e-TOP with an active LTO Deputation Order #',
        'Record vehicle impounds & Antique PHPT / HPG clearances before settlement',
        'Inspect PNP-scoped vehicle histories & export municipal reports'
      ],
      steps: [
        {
          short: 'Submit request',
          title: 'Step 1 · Submit PNP personnel request',
          detail: 'Select PNP on personnel registration, enter badge ID, Antique MPS or PHPT unit, and include your LTO Deputation Order # and expiry if deputized.'
        },
        {
          short: 'Verify deputation',
          title: 'Step 2 · Agency & deputation verification',
          detail: 'An administrator verifies your PNP credentials and active LTO deputation status. Non-deputized officers are automatically scoped to municipal TCT / OVR.'
        },
        {
          short: 'Record tickets',
          title: 'Step 3 · Issue citations & flag impounds',
          detail: 'Look up the vehicle, select your authorized ticket instrument, and flag PNP-HPG clearance for impounded or alarmed vehicles under RA 4136 Sec. 29.'
        },
        {
          short: 'PHPT clearance',
          title: 'Step 4 · Encode PHPT clearances & monitor',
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
  const initialRole = ['owner', 'lto', 'pnp'].includes(query.get('role')) ? query.get('role') : 'owner';
  let activeRole = initialRole;
  const activeStepByRole = { owner: 0, lto: 0, pnp: 0 };

  const storageKey = role => `ehuli.onboard.prep.${role}`;
  const loadChecks = role => {
    try {
      const parsed = JSON.parse(localStorage.getItem(storageKey(role)) || '[]');
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch (_) { return new Set(); }
  };
  const saveChecks = (role, set) => {
    try { localStorage.setItem(storageKey(role), JSON.stringify([...set])); } catch (_) {}
  };

  const panel = $('#ob-panel');
  const signinTop = $('#ob-signin-top');

  function syncRoleTabs() {
    $$('[data-ob-role]').forEach(btn => {
      const on = btn.dataset.obRole === activeRole;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    if (panel) panel.setAttribute('aria-labelledby', 'tab-' + activeRole);
    const track = TRACKS[activeRole];
    if (signinTop && track) signinTop.href = track.signinHref;
  }

  function renderPanel() {
    const track = TRACKS[activeRole];
    const stepIdx = activeStepByRole[activeRole] || 0;
    const step = track.steps[stepIdx];
    const checked = loadChecks(activeRole);
    const doneCount = track.checklist.filter(item => checked.has(item.id)).length;
    const pct = Math.round((doneCount / track.checklist.length) * 100);

    syncRoleTabs();

    panel.innerHTML = `
      <div class="card ob-main-card">
        <ol class="ob-stepper" aria-label="${esc(track.title)} setup steps">
          ${track.steps.map((s, idx) => `
            <li class="ob-stepper-item ${idx === stepIdx ? 'is-current' : idx < stepIdx ? 'is-done' : ''}">
              <button type="button" class="ob-step-chip" data-ob-step="${idx}" aria-current="${idx === stepIdx ? 'step' : 'false'}">
                <span class="ob-step-dot mono">${idx < stepIdx ? I('check', 'sm') : idx + 1}</span>
                <span class="ob-step-label">${esc(s.short)}</span>
              </button>
              ${idx < track.steps.length - 1 ? '<span class="ob-step-line" aria-hidden="true"></span>' : ''}
            </li>
          `).join('')}
        </ol>

        <div class="ob-body-split">
          <div class="ob-req-pane">
            <div class="ob-req-head">
              <div>
                <h3 class="ob-sec-title">Prepare your requirements</h3>
                <p class="ob-sec-sub">Check off what you have ready before creating your ${esc(track.prepLabel)} account</p>
              </div>
              <div class="ob-req-progress">
                <div class="ob-req-progress-top">
                  <span class="ob-ready-count mono" id="ob-prep-count">${doneCount} of ${track.checklist.length} ready</span>
                  ${doneCount > 0 ? '<button type="button" class="ob-reset-link" id="ob-reset-checks">Reset</button>' : ''}
                </div>
                <div class="reg-prog-bar ob-mini-bar"><i style="width:${pct}%"></i></div>
              </div>
            </div>

            <div class="ob-check-rows">
              ${track.checklist.map(item => {
                const isChecked = checked.has(item.id);
                return `<label class="ob-check-row ${isChecked ? 'is-checked' : ''}">
                  <input type="checkbox" data-ob-check="${esc(item.id)}" ${isChecked ? 'checked' : ''}>
                  <span class="ob-check-title">${esc(item.label)}</span>
                  <span class="ob-check-detail">${esc(item.detail)}</span>
                </label>`;
              }).join('')}
            </div>
          </div>

          <div class="ob-cap-pane">
            <h3 class="ob-sec-title">What you can do</h3>
            <ul class="checklist ob-checklist">
              ${track.capabilities.map(item => `<li>${I('check-circle', 'sm')}<span>${esc(item)}</span></li>`).join('')}
            </ul>

            <div class="ob-callout">
              <div class="ob-callout-head">
                ${I('info', 'sm')}
                <h4>${esc(step.title)}</h4>
              </div>
              <p>${esc(step.detail)}</p>
            </div>
          </div>
        </div>
      </div>

      <div class="ob-action-bar">
        <p class="ob-compliance">${I('shield', 'sm')}<span>${esc(track.scope)}</span></p>
        <div class="row wrap ob-cta-group">
          <a href="${esc(track.signinHref)}" class="btn btn-g ob-cta-sec">${esc(track.signinLabel)}</a>
          <a href="${esc(track.registerHref)}" class="btn ob-cta-pri">${esc(track.registerLabel)} ${I('arrow-right', 'sm')}</a>
        </div>
      </div>
    `;

    $$('[data-ob-step]', panel).forEach(btn => {
      btn.onclick = () => {
        activeStepByRole[activeRole] = Number(btn.dataset.obStep);
        renderPanel();
      };
    });
    $$('[data-ob-check]', panel).forEach(box => {
      box.onchange = () => {
        const set = loadChecks(activeRole);
        if (box.checked) set.add(box.dataset.obCheck);
        else set.delete(box.dataset.obCheck);
        saveChecks(activeRole, set);
        const nowDone = track.checklist.filter(item => set.has(item.id)).length;
        renderPanel();
        if (box.checked && nowDone === track.checklist.length) {
          EH.toast(`All ${track.title} readiness checks complete.`, 'ok');
        } else {
          EH.toast(box.checked ? 'Requirement marked ready.' : 'Requirement unchecked.', 'info');
        }
      };
    });
    const resetBtn = $('#ob-reset-checks', panel);
    if (resetBtn) resetBtn.onclick = () => {
      saveChecks(activeRole, new Set());
      renderPanel();
      EH.toast('Readiness checklist reset.', 'info');
    };
  }

  const roleTabs = $$('[data-ob-role]');
  const selectRole = (next, focusTab = false) => {
    if (!TRACKS[next]) return;
    if (next !== activeRole) {
      activeRole = next;
      try {
        const url = new URL(location.href);
        url.searchParams.set('role', activeRole);
        history.replaceState(null, '', url.pathname + url.search);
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
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIdx = (idx + 1) % roleTabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIdx = (idx - 1 + roleTabs.length) % roleTabs.length;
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
      const bar = $('#ob-session-bar');
      if (bar) {
        bar.hidden = false;
        bar.innerHTML = `${I('user-check', 'sm')}<span>Signed in as <b>${esc(session.user.name)}</b></span><a class="btn btn-p sm" href="${esc(EH.workspaceURL(session.user))}">Workspace ${I('arrow-right', 'sm')}</a>`;
      }
    }
  }).catch(() => {});
})();
