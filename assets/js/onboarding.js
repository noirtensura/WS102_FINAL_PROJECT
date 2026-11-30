/* eHuli - role-based onboarding walkthrough for Vehicle Owners, LTO Personnel, and PNP Personnel. */
(function () {
  const { $, $$, esc, icon: I, badge } = EH;
  EH.root = '../';

  const TRACKS = {
    owner: {
      key: 'owner',
      title: 'Vehicle Owner',
      prepLabel: 'vehicle owner',
      tag: 'Owner portal',
      scope: 'RA 10173 · RA 10930 · RA 12209',
      tone: 'ok',
      summary: 'Access verified records for your linked vehicles, track working-day deadlines and demerit standing, and find authorized settlement offices across Antique.',
      registerHref: 'owner-register.php',
      registerLabel: 'Create owner account',
      signinHref: 'ehuli.php?role=owner',
      signinLabel: 'Sign in as vehicle owner',
      capabilities: [
        'Inspect official enforcement history and case timelines for your linked vehicles only',
        'Track 15-working-day LTO deadlines, LTMS alarm alerts, and RA 10930 demerit points',
        'File written contests before paying, submit vehicle claims, and report sales within 5 working days (RA 12209)',
        'Locate LTO offices and municipal police inquiry points across all 18 Antique municipalities'
      ],
      requirements: [
        ['Identity document', 'Valid Driver\'s License or Passport (JPEG/PNG up to 2 MB)'],
        ['Driver\'s license #', 'Active LTO license number matching your ID'],
        ['Vehicle OR / CR', 'Plate or conduction number, MV file number, make and model'],
        ['Contact details', 'Active email address for settlement confirmation notices']
      ],
      steps: [
        {
          title: 'Register and verify your identity',
          detail: 'Complete the owner registration form with your contact details, vehicle claim, and optional online ID check. Your account starts in pending status while reviewed.',
          note: 'Uploaded ID photos are checked securely and are not stored on public web paths.'
        },
        {
          title: 'Wait for administrator approval and linking',
          detail: 'A province administrator verifies your identity and links your vehicle record against LTO OR/CR documents. Until verified, vehicle data stays private.',
          note: 'You can also submit additional vehicle claims later from My Vehicles.'
        },
        {
          title: 'Monitor citations, deadlines, and demerits',
          detail: 'Once signed in, review unsettled citations, working-day settlement deadlines, and your RA 10930 demerit standing from Overview or My Violations.',
          note: 'Paying a fine admits the violation and applies demerit points; file a written contest first if disputing.'
        },
        {
          title: 'Settle or contest at authorized offices',
          detail: 'Open the Settlement Guide to match your citation to LTO Antique District Office, Pandan Extension Office, Antique PHPT, or the issuing municipal treasurer.',
          note: 'Keep your Official Receipt (OR) and confirm resolution updates in eHuli.'
        }
      ],
      checklist: [
        { id: 'id_photo', text: 'Valid Driver\'s License or Government ID ready (JPEG/PNG up to 2 MB)' },
        { id: 'orcr', text: 'LTO OR/CR details ready (plate or conduction #, MV file #, make and model)' },
        { id: 'contact', text: 'Active email address and mobile number available for notices' },
        { id: 'rules', text: 'Reviewed 15-working-day LTO settlement and RA 10930 contest-before-paying rules' }
      ]
    },
    lto: {
      key: 'lto',
      title: 'LTO Personnel',
      prepLabel: 'LTO personnel',
      tag: 'LTO Antique',
      scope: 'DOTr MC 2026-001 · JAO 2014-01 · LETAS',
      tone: 'warn',
      summary: 'Issue official LTO TOP and e-TOP apprehensions, compute tiered JAO 2014-01 fines and RA 10930 demerits, adjudicate LETAS contests, and record settlements.',
      registerHref: 'personnel-register.php?agency=LTO',
      registerLabel: 'Request LTO personnel access',
      signinHref: 'ehuli.php?role=personnel&agency=LTO',
      signinLabel: 'Sign in as LTO personnel',
      capabilities: [
        'Issue official LTO e-TOP and TOP citations with automatic 15-working-day holiday-aware deadlines',
        'Look up Antique vehicles by plate, MV file, or conduction sticker to check repeat offenses and alarms',
        'Record LETAS adjudication rulings (Grant/Dismiss or Deny) and encode Official Receipt (OR) settlements',
        'Queue automatic email confirmations to verified owners and export filtered agency CSV reports'
      ],
      requirements: [
        ['LTO Badge / Employee ID', 'Official LTO personnel identifier for account verification'],
        ['Station assignment', 'Assigned municipality or LTO Antique office (San Jose / Pandan)'],
        ['Role & designation', 'Official position for officer or supervisor permission scoping'],
        ['Identity verification', 'Valid government or agency ID photo for administrator review']
      ],
      steps: [
        {
          title: 'Submit an LTO personnel request',
          detail: 'Open the personnel registration page with LTO selected, enter your badge ID, Antique station assignment, designation, and complete the ID document check.',
          note: 'Personnel accounts remain inactive until verified by a system administrator.'
        },
        {
          title: 'Administrator role and credential approval',
          detail: 'An administrator confirms your LTO identity and assigns your permission group (LTO Personnel or LTO Supervisor).',
          note: 'Server-side RBAC enforces your agency scope and permissions on every API call.'
        },
        {
          title: 'Look up vehicles and record TOP / e-TOP',
          detail: 'Search any registered vehicle to inspect prior LTO citations and alarms, then record an e-TOP or TOP with live tiered fine and demerit previews.',
          note: 'Under DOTr MC 2026-001, routine on-the-spot confiscation uses LTMS Alert tagging.'
        },
        {
          title: 'Manage LETAS contests, settlements, and reports',
          detail: 'Review written contests in Case Management, verify Antique PHPT clearance on HPG-flagged cases, encode Official Receipts, and export enforcement reports.',
          note: 'Marking a linked owner\'s case Settled or Dismissed automatically queues their confirmation email.'
        }
      ],
      checklist: [
        { id: 'badge', text: 'Official LTO Employee / Badge ID ready' },
        { id: 'station', text: 'Assigned Antique office and official designation confirmed' },
        { id: 'id_doc', text: 'Valid ID photo ready for verification (JPEG/PNG up to 2 MB)' },
        { id: 'jao', text: 'Familiar with JAO 2014-01 offense tiers, LETAS rulings, and OR settlement encoding' }
      ]
    },
    pnp: {
      key: 'pnp',
      title: 'PNP Personnel',
      prepLabel: 'PNP personnel',
      tag: 'PNP Antique / HPG',
      scope: 'RA 4136 Sec. 29/62 · DILG · PHPT Clearance',
      tone: 'info',
      summary: 'Record municipal TCT/OVR citations (or LTO-routed TOP/e-TOP when holding an active LTO Deputation Order), manage impound holds, and record Antique PHPT clearances.',
      registerHref: 'personnel-register.php?agency=PNP',
      registerLabel: 'Request PNP personnel access',
      signinHref: 'ehuli.php?role=personnel&agency=PNP',
      signinLabel: 'Sign in as PNP personnel',
      capabilities: [
        'Issue municipal Traffic Citation Tickets (TCT) and Ordinance Violation Receipts (OVR) within your jurisdiction',
        'Issue TOP / e-TOP routed directly to LTO LETAS when carrying an active LTO Deputation Order #',
        'Record vehicle impound details and issue Antique PHPT / PNP-HPG clearances before LTO settlement',
        'Inspect PNP-scoped vehicle histories, repeat offenders, and export municipal enforcement reports'
      ],
      requirements: [
        ['PNP Badge / Account ID', 'Official PNP badge number or personnel identifier'],
        ['Station / HPG Unit', 'Assigned Municipal Police Station (MPS) or Antique PHPT unit'],
        ['LTO Deputation Order #', 'Optional — required only if authorized to issue LTO TOP / e-TOP'],
        ['Identity verification', 'Valid government or agency ID photo for administrator review']
      ],
      steps: [
        {
          title: 'Submit a PNP personnel request',
          detail: 'Select PNP on the personnel registration form, enter your badge ID, Antique MPS or PHPT unit, and include your LTO Deputation Order # and expiry if deputized.',
          note: 'Non-deputized PNP officers are automatically scoped to municipal TCT and OVR tickets.'
        },
        {
          title: 'Agency and deputation verification',
          detail: 'An administrator verifies your PNP credentials and active LTO deputation status before activating your workspace access.',
          note: 'Your ticketing authority badge is displayed on your dashboard and citation headers.'
        },
        {
          title: 'Record apprehensions and impound holds',
          detail: 'Look up the vehicle, select the authorized ticket instrument (TCT/OVR or deputized TOP/e-TOP), and flag PNP-HPG clearance for impounded or alarmed vehicles.',
          note: 'Deputized e-TOP/TOP citations route cleanly to LTO Antique while keeping PNP visibility.'
        },
        {
          title: 'Record PHPT clearances and monitor cases',
          detail: 'For HPG-flagged cases, encode the Antique PHPT Clearance / MVCC # once cleared so LTO can complete final settlement, and track trends under Reports.',
          note: 'Under RA 4136 Sec. 29 and DILG rules, non-deputized officers do not confiscate driver\'s licenses.'
        }
      ],
      checklist: [
        { id: 'badge', text: 'Official PNP Badge ID and MPS / PHPT unit assignment ready' },
        { id: 'deputation', text: 'LTO Deputation Order # and expiry ready (if deputized for TOP/e-TOP)' },
        { id: 'id_doc', text: 'Valid ID photo ready for verification (JPEG/PNG up to 2 MB)' },
        { id: 'authority', text: 'Reviewed RA 4136 Sec. 29/62 ticketing scope and PHPT clearance gate' }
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
    const isLast = stepIdx === track.steps.length - 1;

    syncRoleTabs();

    panel.innerHTML = `
      <div class="card ob-main-card">
        <div class="card-h ob-main-head">
          <div>
            <div class="row wrap" style="gap:8px;margin-bottom:6px">
              ${badge(track.tag, track.tone)}
              <span class="mono muted" style="font-size:12px">${esc(track.scope)}</span>
            </div>
            <h2>${esc(track.title)} onboarding</h2>
            <p>${esc(track.summary)}</p>
          </div>
          <div class="row wrap ob-head-actions">
            <a href="${esc(track.registerHref)}" class="btn btn-p">${I('arrow-right', 'sm')} ${esc(track.registerLabel)}</a>
            <a href="${esc(track.signinHref)}" class="btn btn-g">${esc(track.signinLabel)}</a>
          </div>
        </div>

        <div class="card-b ob-split">
          <div class="col" style="gap:20px">
            <div>
              <h3 class="ob-sec-title">How setup works</h3>
              <ol class="ob-step-list" aria-label="${esc(track.title)} setup steps">
                ${track.steps.map((s, idx) => `
                  <li>
                    <button type="button" class="ob-step-btn ${idx === stepIdx ? 'is-current' : idx < stepIdx ? 'is-done' : ''}" data-ob-step="${idx}" aria-current="${idx === stepIdx ? 'step' : 'false'}">
                      <span class="ob-step-num mono">${idx < stepIdx ? I('check', 'sm') : String(idx + 1).padStart(2, '0')}</span>
                      <span class="ob-step-name">${esc(s.title)}</span>
                    </button>
                  </li>
                `).join('')}
              </ol>
            </div>

            <div class="card-sub card-b ob-step-detail">
              <div class="row between wrap" style="margin-bottom:8px">
                <span class="mono muted" style="font-size:12px">Step ${stepIdx + 1} of ${track.steps.length}</span>
                ${badge(track.tag, track.tone)}
              </div>
              <h4>${esc(step.title)}</h4>
              <p class="ob-step-copy">${esc(step.detail)}</p>
              <p class="hint" style="margin-top:10px">${I('info', 'sm')} ${esc(step.note)}</p>
              <div class="row between wrap" style="margin-top:16px">
                <button type="button" class="btn btn-g sm" id="ob-prev-step" ${stepIdx === 0 ? 'disabled' : ''}>${I('arrow-left', 'sm')} Previous</button>
                ${isLast
                  ? `<a href="${esc(track.registerHref)}" class="btn btn-p sm">${esc(track.registerLabel)} ${I('arrow-right', 'sm')}</a>`
                  : `<button type="button" class="btn btn-s sm" id="ob-next-step">Next step ${I('arrow-right', 'sm')}</button>`}
              </div>
            </div>
          </div>

          <div class="col" style="gap:20px">
            <div class="card-sub card-b">
              <h3 class="ob-sec-title">What you can do</h3>
              <ul class="checklist">
                ${track.capabilities.map(item => `<li>${I('check-circle', 'sm')}<span>${esc(item)}</span></li>`).join('')}
              </ul>
            </div>

            <div class="card-sub card-b">
              <h3 class="ob-sec-title">Required before registering</h3>
              <dl class="kv ob-req-kv">
                ${track.requirements.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}
              </dl>
            </div>
          </div>
        </div>
      </div>

      <div class="card sect ob-prep-card">
        <div class="card-h">
          <div>
            <h3>Readiness checklist</h3>
            <p>Check off what you have ready before creating your ${esc(track.prepLabel)} account</p>
          </div>
          <div class="row wrap" style="gap:8px">
            <span class="mono muted" id="ob-prep-count" style="font-size:13px">${doneCount} / ${track.checklist.length} ready</span>
            <button type="button" class="btn btn-g sm" id="ob-reset-checks" ${doneCount === 0 ? 'disabled' : ''}>Reset</button>
          </div>
        </div>
        <div class="card-b">
          <div class="reg-prog-bar" style="margin-bottom:16px"><i style="width:${pct}%"></i></div>
          <div class="ob-check-grid">
            ${track.checklist.map(item => {
              const isChecked = checked.has(item.id);
              return `<label class="ob-check-item ${isChecked ? 'is-checked' : ''}">
                <input type="checkbox" data-ob-check="${esc(item.id)}" ${isChecked ? 'checked' : ''}>
                <span>${esc(item.text)}</span>
              </label>`;
            }).join('')}
          </div>
          <div class="row between wrap ob-prep-foot">
            <p class="hint">Checklist progress is saved locally in your browser.</p>
            <div class="row wrap" style="gap:8px">
              <a href="${esc(track.signinHref)}" class="btn btn-g">${esc(track.signinLabel)}</a>
              <a href="${esc(track.registerHref)}" class="btn btn-p">${esc(track.registerLabel)} ${I('arrow-right', 'sm')}</a>
            </div>
          </div>
        </div>
      </div>
    `;

    $$('[data-ob-step]', panel).forEach(btn => {
      btn.onclick = () => {
        activeStepByRole[activeRole] = Number(btn.dataset.obStep);
        renderPanel();
      };
    });
    const prevBtn = $('#ob-prev-step', panel);
    if (prevBtn) prevBtn.onclick = () => {
      if (activeStepByRole[activeRole] > 0) {
        activeStepByRole[activeRole]--;
        renderPanel();
      }
    };
    const nextBtn = $('#ob-next-step', panel);
    if (nextBtn) nextBtn.onclick = () => {
      if (activeStepByRole[activeRole] < track.steps.length - 1) {
        activeStepByRole[activeRole]++;
        renderPanel();
      }
    };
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
          EH.toast(box.checked ? 'Checklist item marked ready.' : 'Checklist item unchecked.', 'info');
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
        bar.innerHTML = `${I('user-check', 'sm')}<div class="grow">You are currently signed in as <b>${esc(session.user.name)}</b>.</div><a class="btn btn-p sm" href="${esc(EH.workspaceURL(session.user))}">Open workspace ${I('arrow-right', 'sm')}</a>`;
      }
    }
  }).catch(() => {});
})();
