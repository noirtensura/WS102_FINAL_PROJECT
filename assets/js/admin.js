/* eHuli - authenticated administrator workspace. */
(function () {
  const { icon: I, esc, $, $$, badge, pageHead, statCard, empty } = EH;
  const D = () => EH.data, rows = key => D()[key] || [];
  const groupLabels = { admin: 'Administrator', lto: 'LTO Personnel', lto_sup: 'LTO Supervisor', pnp: 'PNP Personnel', owner: 'Vehicle Owner' };
  const roleLabels = { admin: 'Administrator', personnel: 'LTO / PNP Personnel', owner: 'Vehicle Owner' };
  const options = (values, selected) => values.map(value => { const [id, label] = Array.isArray(value) ? value : [value, value]; return `<option value="${esc(id)}" ${String(id) === String(selected) ? 'selected' : ''}>${esc(label)}</option>`; }).join('');
  const field = (name, label, value = '', attrs = '', full = false) => `<div class="field${full ? ' full' : ''}"><label for="am-${name}">${label}</label><input class="input" id="am-${name}" name="${name}" value="${esc(value)}" ${attrs}></div>`;
  const select = (name, label, values, selected = '', full = false) => `<div class="field${full ? ' full' : ''}"><label for="am-${name}">${label}</label><select class="select" id="am-${name}" name="${name}">${options(values, selected)}</select></div>`;
  const textArea = (name, label, value = '', attrs = '') => `<div class="field full"><label for="am-${name}">${label}</label><textarea class="textarea" id="am-${name}" name="${name}" ${attrs}>${esc(value)}</textarea></div>`;
  const userName = id => (rows('users').find(u => +u.id === +id) || {}).name || 'Not linked';
  const vehicleLabel = v => v.plate || v.conduction || v.mv || 'Unidentified vehicle';
  const roleTag = u => u.role === 'personnel' ? EH.agencyTag(u.agency) : `<span class="tag tag-${u.role === 'admin' ? 'adm' : 'own'}">${esc(roleLabels[u.role] || u.role)}</span>`;
  const ownerRequests = ownerId => rows('ownershipRequests').filter(r => +r.ownerId === +ownerId);
  const ownerClaims = ownerId => ownerRequests(ownerId).map(r => `<div class="card-sub card-b" style="margin-top:10px"><dl class="kv"><dt>Claimed plate</dt><dd class="mono">${esc(r.plate || 'Not supplied')}</dd><dt>Claimed MV file</dt><dd class="mono">${esc(r.mv || 'Not supplied')}</dd><dt>Vehicle</dt><dd>${esc(r.vehicleType || '')} ${esc(r.makeModel || '')}</dd><dt>Request status</dt><dd>${badge(r.status || 'Pending')}</dd></dl></div>`).join('') || '<p class="hint">No vehicle ownership claim was submitted.</p>';
  const idCheckCell = u => u.idCheck ? `${badge(u.idCheck.status, u.idCheck.status === 'Passed' ? 'ok' : 'warn')}<br><button type="button" class="btn btn-g sm" data-id-review="${u.id}">View ID check</button>` : '<span class="muted">Manual review</span>';
  const idCheckDetails = u => {
    const check = u.idCheck;
    if (!check) return '<p class="hint">No online ID check was submitted. Review the original identity documents.</p>';
    return `<div class="card-sub card-b" style="margin-top:16px"><h3>ID document check</h3><dl class="kv"><dt>Result</dt><dd>${badge(check.status, check.status === 'Passed' ? 'ok' : 'warn')}</dd><dt>Details</dt><dd>${esc(check.message || '')}</dd><dt>ID type</dt><dd>${esc(check.documentType || 'Not available')}</dd><dt>ID number</dt><dd>${esc(check.maskedNumber || 'Not available')}</dd><dt>Expiry</dt><dd>${esc(check.expirationDate ? EH.fmtDate(check.expirationDate) : 'Not detected')}</dd><dt>Name matches</dt><dd>${check.nameMatch ? 'Yes' : 'Needs review'}</dd><dt>License matches</dt><dd>${check.licenseMatch === null ? 'Not applicable' : check.licenseMatch ? 'Yes' : 'Needs review'}</dd><dt>LTO record check</dt><dd>${esc(check.registryStatus || 'Not configured')}</dd><dt>Checked</dt><dd>${esc(EH.fmtDT(check.checkedAt))}</dd></dl><p class="hint">An LTO record found by Verihubs confirms that the number exists; expired licenses can also be found. It does not establish current driving entitlement or prove that the applicant holds the ID. Confirm original documents before approval.</p></div>`;
  };
  const reviewIdCheck = target => {
    const button = target.closest('[data-id-review]');
    if (!button) return false;
    const user = rows('users').find(u => +u.id === +button.dataset.idReview);
    if (user) EH.modal({ title: 'ID document check', html: `<h3>${esc(user.name)}</h3>${idCheckDetails(user)}`, buttons: [{ label: 'Close', cls: 'btn-p' }] });
    return true;
  };

  function formModal({ title, html, action, collect, done, label = 'Save', onMount, size = 'lg' }) {
    let sending = false;
    return EH.modal({ title, size,
      html: `<form id="admin-modal-form" class="form-grid">${html}<div class="field-error full" id="admin-modal-error" role="alert" hidden></div></form>`,
      buttons: [{ label: 'Cancel' }, { label, cls: 'btn-p', icon: 'check', onClick(close, ov) { $('#admin-modal-form', ov).requestSubmit(); return false; } }],
      onMount(ov, close) {
        const form = $('#admin-modal-form', ov), error = $('#admin-modal-error', ov);
        form.onsubmit = async e => {
          e.preventDefault(); if (sending || !form.reportValidity()) return;
          const save = $('.modal-f button:last-child', ov); error.hidden = true; sending = true; save.disabled = true; save.textContent = 'Saving...';
          try {
            const values = Object.fromEntries(new FormData(form));
            await EH.api(action, { method: 'POST', body: collect ? collect(values, form) : values });
            await EH.reload(); close(); EH.toast(title === 'Add user account' ? 'Account created' : 'Changes saved'); if (done) done();
          } catch (err) { error.textContent = err.message || 'The change could not be saved.'; error.hidden = false; error.scrollIntoView({ block: 'nearest' }); }
          finally { sending = false; save.disabled = false; save.textContent = label; }
        };
        if (onMount) onMount(ov, form, close);
      }
    });
  }
  function confirmChange({ title, html, action, payload, done, label = 'Confirm' }) {
    let pending = false;
    EH.modal({ title, size: 'sm', html: `${html}<p class="field-error" id="confirm-error" role="alert" hidden></p>`, buttons: [{ label: 'Cancel' }, { label, cls: 'btn-p', onClick(close, ov) {
      if (pending) return false; pending = true; const button = $('.modal-f button:last-child', ov); button.disabled = true;
      (async () => {
        try { await EH.api(action, { method: 'POST', body: payload }); await EH.reload(); close(); EH.toast('Changes saved'); if (done) done(); }
        catch (err) { const error = $('#confirm-error', ov); error.textContent = err.message; error.hidden = false; }
        finally { pending = false; button.disabled = false; }
      })(); return false;
    } }] });
  }
  const downloadCSV = (filename, header, records) => EH.csv(filename, [header, ...records]);
  function userForm(user, done) {
    const isNew = !user, u = user || { role: 'personnel', group: 'lto', status: 'Active' };
    const groups = role => Object.entries(groupLabels).filter(([key]) => role === 'personnel' ? ['lto', 'lto_sup', 'pnp'].includes(key) : key === role);
    formModal({ title: isNew ? 'Add user account' : 'Edit user account', action: 'user_save', done, label: isNew ? 'Create account' : 'Save changes',
      html: field('name', 'Full name *', u.name, 'required maxlength="150" autocomplete="name"') + field('username', 'Username *', u.username, 'required maxlength="80" autocomplete="off"') +
        field('email', 'Email address *', u.email, 'type="email" required maxlength="190"') + field('phone', 'Contact number', u.phone, 'type="tel" maxlength="30"') +
        select('role', 'Account type *', Object.entries(roleLabels), u.role) + select('group', 'Role / permission group *', groups(u.role), u.group) +
        select('status', 'Account status *', ['Pending', 'Active', 'Inactive', 'Suspended'], u.status) + field('password', isNew ? 'Initial password *' : 'New password (optional)', '', `type="password" autocomplete="new-password" minlength="${Number(D().settings?.minPassword) || 10}" maxlength="72" ${isNew ? 'required' : ''}`) +
        `<p class="hint full">${isNew ? 'Use a unique password and share it securely with the account holder.' : 'Leave the password blank to keep the current password.'} Check agency identity before approving a personnel account.</p>${!isNew ? `<div class="full">${idCheckDetails(u)}</div>` : ''}`,
      collect(values) { const payload = { ...values }; if (!isNew) { payload.id = u.id; payload.role = u.role; } if (!payload.password) delete payload.password; return payload; },
      onMount(ov) { $('#am-role', ov).disabled = !isNew; $('#am-role', ov).onchange = e => { $('#am-group', ov).innerHTML = options(groups(e.target.value), ''); }; }
    });
  }
  function vehicleForm(vehicle, done) {
    const v = vehicle || { reg: 'Active', ownerId: null };
    const owners = rows('users').filter(u => u.role === 'owner' && u.verification === 'Verified' && u.status === 'Active');
    formModal({ title: vehicle ? 'Edit vehicle' : 'Add vehicle', action: 'vehicle_save', done,
      html: field('plate', 'Plate number', v.plate, 'maxlength="30" style="text-transform:uppercase"') + field('mv', 'MV file number', v.mv, 'maxlength="60"') +
        field('conduction', 'Conduction sticker', v.conduction, 'maxlength="40" style="text-transform:uppercase"') + field('type', 'Vehicle type *', v.type, 'required maxlength="50" placeholder="Motorcycle, sedan, SUV..."') +
        field('make', 'Make *', v.make, 'required maxlength="80"') + field('model', 'Model *', v.model, 'required maxlength="100"') + field('color', 'Color', v.color, 'maxlength="40"') +
        select('reg', 'Registration status *', ['Active', 'Expired', 'Conduction'], v.reg) + field('regExpiry', 'Registration expiry', v.regExpiry, 'type="date"') + field('regOwner', 'Registered owner name', v.regOwner || v.ownerName, 'maxlength="150"') +
        select('ownerId', 'Link to verified owner', [['', 'No owner account linked'], ...owners.map(o => [o.id, `${o.name} (${o.username})`])], v.ownerId || '') + '<p class="hint full">Enter at least one vehicle identifier. Check ownership documents before linking an owner account.</p>',
      collect(values) { if (!values.plate.trim() && !values.mv.trim() && !values.conduction.trim()) throw new Error('Enter a plate number, MV file number, or conduction sticker.'); return { ...values, ...(vehicle ? { id: vehicle.id } : {}), ownerId: values.ownerId ? Number(values.ownerId) : null }; }
    });
  }
  function linkForm(vehicle, done) {
    const owners = rows('users').filter(u => u.role === 'owner' && u.verification === 'Verified' && u.status === 'Active');
    if (!owners.length) { EH.toast('Verify and activate an owner account before linking a vehicle.', 'warn'); return; }
    formModal({ title: 'Link vehicle to owner', action: 'vehicle_link', done, label: 'Link vehicle', size: 'sm',
      html: `<p class="full">Vehicle: <b class="mono">${esc(vehicleLabel(vehicle))}</b></p>` + select('ownerId', 'Verified vehicle owner *', [['', 'Select owner'], ...owners.map(o => [o.id, `${o.name} (${o.username})`])], vehicle.ownerId || '', true) + '<div class="full" id="link-claims"></div><p class="hint full">Confirm the registration documents match before assigning ownership.</p>',
      collect(values) { if (!values.ownerId) throw new Error('Select a verified owner.'); return { vehicleId: vehicle.id, ownerId: Number(values.ownerId) }; },
      onMount(ov) { const owner = $('#am-ownerId', ov); const show = () => { $('#link-claims', ov).innerHTML = owner.value ? ownerClaims(+owner.value) : ''; }; owner.onchange = show; show(); }
    });
  }
  function categoryForm(category, done) {
    const t = category || { status: 'Active', docs: [] };
    formModal({ title: category ? 'Edit violation category' : 'Add violation category', action: 'type_save', done,
      html: field('code', 'Reference code *', t.code, 'required maxlength="20" style="text-transform:uppercase"') + select('status', 'Status', ['Active', 'Inactive'], t.status) + field('name', 'Violation name *', t.name, 'required maxlength="180"', true) +
        field('penalty', 'Penalty / assessment information', t.penalty, 'maxlength="160" placeholder="Approved agency assessment information"', true) + textArea('note', 'Settlement instructions', t.note, 'maxlength="5000"') + textArea('docs', 'Required documents (one per line)', (t.docs || []).join('\n'), 'maxlength="7680"') + '<p class="hint full">Use approved agency reference information. No fees or legal requirements are assumed by the system.</p>',
      collect(values) { return { ...values, ...(category ? { id: category.id } : {}), docs: values.docs.split(/\r?\n/).map(s => s.trim()).filter(Boolean) }; }
    });
  }
  const dashboard = {
    title: 'Dashboard',
    render(root) {
      const accounts = rows('users'), violations = rows('violations'), activity = rows('audit');
      const parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
      const year = +parts.find(p => p.type === 'year').value, month = +parts.find(p => p.type === 'month').value;
      const months = Array.from({ length: 6 }, (_, i) => { const date = new Date(Date.UTC(year, month - 6 + i, 1)), key = date.toISOString().slice(0, 7); return { label: date.toLocaleString('en', { timeZone: 'UTC', month: 'short' }), value: violations.filter(v => String(v.at).startsWith(key)).length }; });
      root.innerHTML = `<div class="hero"><h1>Administrator workspace</h1><p>Manage account access and review traffic enforcement activity across Antique.</p><div class="row wrap" style="margin-top:18px"><a class="btn btn-p" href="#/users">${I('users')} User accounts</a><a class="btn btn-g" href="#/audit">${I('activity')} Audit logs</a></div></div>
        <div class="grid g4 sect">${[
          ['Registered users', accounts.length, 'users', 'acc'], ['Active personnel', accounts.filter(u => u.role === 'personnel' && u.status === 'Active').length, 'id', 'info'],
          ['Violations recorded', violations.length, 'file', 'warn'], ['Pending verifications', accounts.filter(u => u.role === 'owner' && u.verification !== 'Verified').length, 'user-check', 'warn']
        ].map(([label, value, icon, tone]) => statCard({ label, value, icon, tone })).join('')}</div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><div><h3>Enforcement activity</h3><p>Monthly record totals for the last six months</p></div></div><div class="card-b">${EH.bars(months)}</div></div>
        <div class="card"><div class="card-h"><h3>Case status</h3></div><div class="card-b">${EH.donut(EH.STATUSES.map((label, i) => ({ label, value: violations.filter(v => v.status === label).length, color: ['#F4A261', '#67B5E0', '#52D1C2', '#C4B5FD'][i] })), 'Cases')}</div></div></div>
        <div class="grid g-main sect"><div class="card"><div class="card-h"><h3>Recent activity</h3><a class="btn btn-s sm" href="#/audit">View all ${I('arrow-right', 'sm')}</a></div>${activity.slice(0, 6).map(a => `<div class="list-i"><div class="ico tone-info">${I('activity')}</div><div class="t"><b>${esc(a.desc)}</b><small>${esc(a.userName || 'System')} &middot; ${esc(EH.fmtDT(a.at))}</small></div></div>`).join('') || empty('No activity available', 'Account and record activity will appear here.')}</div>
        <div class="card"><div class="card-h"><h3>Service status</h3>${badge('Connected', 'ok')}</div><div class="card-b"><dl class="kv"><dt>Account services</dt><dd>Connected</dd><dt>Record storage</dt><dd>Connected</dd><dt>Session timeout</dt><dd>${esc(D().settings?.sessionTimeout)} minutes</dd><dt>Signed in as</dt><dd>${esc(EH.user.name)}</dd></dl></div></div></div>`;
    }
  };
  const users = {
    title: 'User Accounts',
    render(root, ctx) {
      root.innerHTML = pageHead('User Accounts', 'Manage administrator, personnel, and vehicle owner accounts.', `<button type="button" class="btn btn-p" id="add-user">${I('plus')} Add user</button>`) + '<div id="users-table"></div>';
      EH.table($('#users-table', root), { rows: () => rows('users'), text: u => `${u.name} ${u.username} ${u.email} ${u.agency}`, placeholder: 'Search name, username or email', empty: 'No accounts found',
        filters: [{ label: 'Type', options: Object.values(roleLabels), match: (u, label) => roleLabels[u.role] === label }, { label: 'Status', options: ['Pending', 'Active', 'Inactive', 'Suspended'], match: (u, status) => u.status === status }],
        columns: [
          { label: 'User', sort: u => u.name, render: u => `<div class="ucell"><div class="avatar">${esc(EH.initials(u.name))}</div><div><b>${esc(u.name)}</b><small>@${esc(u.username)}<br>${esc(u.email)}</small></div></div>` },
          { label: 'Account type', sort: u => u.role, render: roleTag },
          { label: 'Role group', sort: u => u.group, render: u => esc(groupLabels[u.group] || u.group) },
          { label: 'Status', sort: u => u.status, render: u => badge(u.status) },
          { label: 'ID check', render: idCheckCell },
          { label: 'Last login', sort: u => u.lastLogin || '', render: u => esc(EH.fmtDT(u.lastLogin)) },
          { label: 'Actions', render: u => `<div class="act"><button class="btn btn-g sm" data-user-edit="${u.id}">${I('edit', 'sm')} Edit</button>${+u.id === +EH.user.id ? '' : `<button class="btn ${u.status === 'Active' ? 'btn-d' : 'btn-ok'} sm" data-user-toggle="${u.id}">${u.status === 'Active' ? 'Deactivate' : 'Activate'}</button>`}</div>` }
        ] });
      $('#add-user', root).onclick = () => userForm(null, ctx.rerender);
      root.onclick = e => {
        if (reviewIdCheck(e.target)) return;
        const edit = e.target.closest('[data-user-edit]'); if (edit) userForm(rows('users').find(u => +u.id === +edit.dataset.userEdit), ctx.rerender);
        const toggle = e.target.closest('[data-user-toggle]');
        if (toggle) {
          const u = rows('users').find(user => +user.id === +toggle.dataset.userToggle), status = u.status === 'Active' ? 'Inactive' : 'Active';
          if (u.role === 'owner' && u.verification !== 'Verified' && status === 'Active') { EH.toast('Verify the owner identity in Owners & Vehicles before activation.', 'warn'); return; }
          confirmChange({ title: status === 'Active' ? 'Activate account' : 'Deactivate account', html: `<p>${status === 'Active' ? 'Activate' : 'Deactivate'} <b>${esc(u.name)}</b>?${status === 'Active' && u.role === 'personnel' ? ' Confirm the agency identity before approving access.' : ''}</p>${status === 'Active' ? idCheckDetails(u) : ''}`, action: 'user_save', payload: { id: u.id, name: u.name, username: u.username, email: u.email, phone: u.phone, role: u.role, group: u.group, status }, done: ctx.rerender });
        }
      };
    }
  };
  const roles = {
    title: 'Roles & Permissions',
    render(root, ctx) {
      const groups = Object.keys(groupLabels), draft = rows('permissions').map(p => ({ ...p }));
      root.innerHTML = pageHead('Roles & Permissions', 'Access settings are enforced by the server for every request.', '<button class="btn btn-g" id="discard-permissions">Discard changes</button><button class="btn btn-p" id="save-permissions">Save changes</button>') + '<p class="service-notice">Administrator access is fixed. Changes apply to personnel and owner permission groups.</p><p class="field-error" id="permission-error" role="alert" hidden></p>' +
        `<div class="card"><div class="tbl-wrap permission-wrap" role="region" aria-label="Role permissions" tabindex="0"><table class="perm"><caption class="sr">Role permission settings</caption><thead><tr><th scope="col">Permission</th>${groups.map(g => `<th scope="col">${esc(groupLabels[g])}</th>`).join('')}</tr></thead><tbody>${draft.map((p, index) => `<tr><th scope="row"><b>${esc(p.label)}</b><div class="hint">${esc(p.desc)}</div></th>${groups.map(g => `<td><label class="switch"><input type="checkbox" data-permission="${index}" data-group="${g}" ${p[g] ? 'checked' : ''} ${g === 'admin' ? 'disabled' : ''} aria-label="${esc(p.label)} for ${esc(groupLabels[g])}"><span></span></label></td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
      $$('[data-permission]', root).forEach(c => {
        const permission = draft[+c.dataset.permission], group = c.dataset.group;
        const supported = group === 'owner' ? permission.key === 'view_own' : ['create_violation', 'search_vehicle', 'update_status', 'view_reports'].includes(permission.key);
        c.disabled = group === 'admin' || !supported;
        c.onchange = () => {
          permission[group] = c.checked;
          // Recording a citation requires selecting a vehicle through lookup.
          const relatedKey = permission.key === 'create_violation' && c.checked ? 'search_vehicle' : permission.key === 'search_vehicle' && !c.checked ? 'create_violation' : '';
          if (relatedKey) {
            const relatedIndex = draft.findIndex(p => p.key === relatedKey);
            draft[relatedIndex][group] = c.checked;
            $(`[data-permission="${relatedIndex}"][data-group="${group}"]`, root).checked = c.checked;
          }
        };
      });
      $('#discard-permissions', root).onclick = ctx.rerender;
      $('#save-permissions', root).onclick = async () => {
        const button = $('#save-permissions', root), error = $('#permission-error', root); button.disabled = true; error.hidden = true;
        try { await EH.api('permissions_save', { method: 'POST', body: { permissions: draft.map(({ key, admin, lto, lto_sup, pnp, owner }) => ({ key, admin, lto, lto_sup, pnp, owner })) } }); await EH.reload(); EH.toast('Permissions saved'); ctx.rerender(); }
        catch (err) { error.textContent = err.message; error.hidden = false; } finally { button.disabled = false; }
      };
    }
  };
  let ownerTab = 'owners';
  const owners = {
    title: 'Owners & Vehicles',
    render(root, ctx) {
      const ownerAccounts = rows('users').filter(u => u.role === 'owner');
      root.innerHTML = pageHead('Owners & Vehicles', 'Review submitted ownership claims, verify identities, and link vehicle records.', `<button class="btn btn-p" id="add-vehicle">${I('plus')} Add vehicle</button>`) + `<div class="tabs" role="group" aria-label="Record type" style="margin-bottom:18px"><button data-list="owners">Owners (${ownerAccounts.length})</button><button data-list="vehicles">Vehicles (${rows('vehicles').length})</button></div><div id="owner-table"></div>`;
      function draw(kind) {
        ownerTab = kind;
        $$('.tabs button', root).forEach(b => { b.classList.toggle('on', b.dataset.list === kind); b.setAttribute('aria-pressed', String(b.dataset.list === kind)); });
        if (kind === 'owners') EH.table($('#owner-table', root), { rows: () => rows('users').filter(u => u.role === 'owner'), text: u => `${u.name} ${u.license} ${u.email} ${ownerRequests(u.id).map(r => `${r.plate} ${r.mv}`).join(' ')}`, placeholder: 'Search owner, license or claimed plate', empty: 'No owner accounts found',
          filters: [{ label: 'Verification', options: ['Pending', 'Verified'], match: (u, value) => (u.verification || 'Pending') === value }],
          columns: [
            { label: 'Owner', sort: u => u.name, render: u => `<b>${esc(u.name)}</b><br><small class="muted">${esc(u.email)}</small>` },
            { label: 'License number', render: u => `<span class="mono">${esc(u.license || 'Not supplied')}</span>` },
            { label: 'Submitted claim', render: u => ownerRequests(u.id).map(r => `<span class="mono">${esc(r.plate || r.mv)}</span><br><small class="muted">${esc(r.vehicleType)} ${esc(r.makeModel)}</small>`).join('<br>') || '<span class="muted">No claim submitted</span>' },
            { label: 'Linked vehicles', render: u => rows('vehicles').filter(v => +v.ownerId === +u.id).map(v => EH.plate(v, true)).join(' ') || '<span class="muted">None linked</span>' },
            { label: 'Verification', sort: u => u.verification, render: u => badge(u.verification || 'Pending') },
            { label: 'ID check', render: idCheckCell },
            { label: 'Status', sort: u => u.status, render: u => badge(u.status) },
            { label: 'Actions', render: u => `<div class="act">${u.verification !== 'Verified' ? `<button class="btn btn-ok sm" data-owner-verify="${u.id}">${I('check', 'sm')} Review & verify</button>` : `<button class="btn btn-g sm" data-owner-review="${u.id}">${I('eye', 'sm')} View claim</button>`}</div>` }
          ] });
        else EH.table($('#owner-table', root), { rows: () => rows('vehicles'), text: v => `${v.plate} ${v.conduction} ${v.mv} ${v.make} ${v.model} ${v.ownerName || userName(v.ownerId)}`, placeholder: 'Search plate, MV file or owner', empty: 'No vehicles found',
          filters: [{ label: 'Owner account', options: ['Linked', 'Unlinked'], match: (v, value) => !!v.ownerId === (value === 'Linked') }],
          columns: [
            { label: 'Vehicle identifier', sort: vehicleLabel, render: v => EH.plate(v, true) },
            { label: 'MV file number', render: v => `<span class="mono">${esc(v.mv || 'Not supplied')}</span>` },
            { label: 'Vehicle', sort: v => v.make, render: v => `<b>${esc(v.make)} ${esc(v.model)}</b><br><small class="muted">${esc(v.type)} &middot; ${esc(v.color)}</small>` },
            { label: 'Owner', sort: v => v.ownerName || v.regOwner || '', render: v => `${esc(v.ownerId ? userName(v.ownerId) : v.regOwner || 'Not supplied')}<br><small class="muted">${v.ownerId ? 'Account linked' : 'No linked account'}</small>` },
            { label: 'Registration', render: v => `${badge(v.reg)}<br><small class="muted">${esc(EH.fmtDate(v.regExpiry))}</small>` },
            { label: 'Actions', render: v => `<div class="act"><button class="btn btn-g sm" data-vehicle-edit="${v.id}">${I('edit', 'sm')} Edit</button><button class="btn btn-s sm" data-vehicle-link="${v.id}">${I('link', 'sm')} ${v.ownerId ? 'Change owner' : 'Link owner'}</button>${v.ownerId ? `<button class="btn btn-d sm" data-vehicle-unlink="${v.id}">Unlink</button>` : ''}</div>` }
          ] });
      }
      $$('.tabs button', root).forEach(b => b.onclick = () => draw(b.dataset.list));
      $('#add-vehicle', root).onclick = () => vehicleForm(null, ctx.rerender);
      root.onclick = e => {
        if (reviewIdCheck(e.target)) return;
        const verify = e.target.closest('[data-owner-verify]');
        if (verify) { const u = ownerAccounts.find(user => +user.id === +verify.dataset.ownerVerify); confirmChange({ title: 'Review and verify owner', html: `<p>Confirm that you have checked the identity and ownership documents for <b>${esc(u.name)}</b>. Verification activates this owner's account. Vehicle linking is a separate action.</p><dl class="kv" style="margin-top:16px"><dt>License number</dt><dd>${esc(u.license || 'Not supplied')}</dd><dt>Contact</dt><dd>${esc(u.email)}<br>${esc(u.phone || '')}</dd></dl>${idCheckDetails(u)}${ownerClaims(u.id)}`, action: 'owner_verify', payload: { id: u.id }, done: ctx.rerender, label: 'Verify and activate' }); }
        const review = e.target.closest('[data-owner-review]'); if (review) { const u = ownerAccounts.find(user => +user.id === +review.dataset.ownerReview); EH.modal({ title: 'Submitted ownership claim', html: `<h3>${esc(u.name)}</h3>${idCheckDetails(u)}${ownerClaims(u.id)}`, buttons: [{ label: 'Close', cls: 'btn-p' }] }); }
        const edit = e.target.closest('[data-vehicle-edit]'); if (edit) vehicleForm(rows('vehicles').find(v => +v.id === +edit.dataset.vehicleEdit), ctx.rerender);
        const link = e.target.closest('[data-vehicle-link]'); if (link) linkForm(rows('vehicles').find(v => +v.id === +link.dataset.vehicleLink), ctx.rerender);
        const unlink = e.target.closest('[data-vehicle-unlink]'); if (unlink) { const v = rows('vehicles').find(vehicle => +vehicle.id === +unlink.dataset.vehicleUnlink); confirmChange({ title: 'Unlink vehicle', html: `<p>Remove <b>${esc(vehicleLabel(v))}</b> from <b>${esc(userName(v.ownerId))}</b>'s linked vehicles? The vehicle and its enforcement history will be retained.</p>`, action: 'vehicle_link', payload: { vehicleId: v.id, ownerId: null }, done: ctx.rerender, label: 'Unlink vehicle' }); }
      };
      draw(ownerTab);
    }
  };
  const audit = {
    title: 'Audit Logs',
    render(root) {
      root.innerHTML = pageHead('Audit Logs', 'Account and record activity in chronological order.', `<button class="btn btn-g" id="export-audit">${I('download')} Export CSV</button>`) + '<div id="audit-table"></div>';
      const table = EH.table($('#audit-table', root), { rows: () => rows('audit'), text: a => `${a.userName} ${a.action} ${a.desc} ${a.table} ${a.ip}`, placeholder: 'Search events, users or IP addresses', empty: 'No audit entries found', filters: [{ label: 'Action', options: [...new Set(rows('audit').map(a => a.action))], match: (a, value) => a.action === value }],
        columns: [
          { label: 'Timestamp', sort: a => a.at, render: a => esc(EH.fmtDT(a.at)) }, { label: 'User', sort: a => a.userName || '', render: a => esc(a.userName || 'System') },
          { label: 'Action', sort: a => a.action, render: a => badge(a.action.replace(/_/g, ' '), a.action.includes('FAILED') ? 'bad' : 'info') },
          { label: 'Details', render: a => esc(a.desc) }, { label: 'Target', render: a => `<span class="mono">${esc(a.table)}</span>` }, { label: 'IP address', render: a => `<span class="mono">${esc(a.ip)}</span>` }
        ] });
      $('#export-audit', root).onclick = () => downloadCSV('ehuli-audit.csv', ['Timestamp', 'User', 'Action', 'Details', 'Target', 'IP address'], table.rows().map(a => [a.at, a.userName || 'System', a.action, a.desc, a.table, a.ip]));
    }
  };
  const settings = {
    title: 'System Settings',
    render(root, ctx) {
      const s = D().settings || {};
      root.innerHTML = pageHead('System Settings', 'Manage approved violation categories and account security settings.') +
        `<div class="card"><div class="card-h"><h3>Violation categories</h3><button class="btn btn-p sm" id="add-category">${I('plus')} Add category</button></div><div id="category-table"></div></div>
        <div class="grid g2 sect"><div class="card"><div class="card-h"><h3>Municipalities in Antique</h3></div><div class="card-b"><div class="chips">${(D().municipalities || EH.MUNICIPALITIES).map(m => `<span class="chip">${esc(m)}</span>`).join('')}</div></div></div>
        <div class="card"><div class="card-h"><h3>Account settings</h3></div><form class="card-b form-grid" id="account-settings">
          ${[['sessionTimeout', 'Session timeout (minutes)', 5, 120], ['maxAttempts', 'Login attempt limit', 3, 10], ['minPassword', 'Minimum password length', 10, 72], ['retention', 'Audit retention (days)', 30, 3650]].map(([key, label, min, max]) => `<div class="field"><label for="setting-${key}">${label}</label><input class="input" type="number" id="setting-${key}" name="${key}" min="${min}" max="${max}" step="1" value="${esc(s[key])}" required></div>`).join('')}
          <p class="hint full">Retention records the configured policy. Existing audit entries are preserved; cleanup is not performed automatically.</p><div class="field-error full" id="settings-error" role="alert" hidden></div><div class="full"><button type="submit" class="btn btn-p">Save settings</button></div>
        </form></div></div>`;
      EH.table($('#category-table', root), { rows: () => rows('types'), text: t => `${t.code} ${t.name} ${t.penalty}`, placeholder: 'Search category code or name', empty: 'No categories configured', emptyHint: 'Add approved agency categories before recording violations.', filters: [{ label: 'Status', options: ['Active', 'Inactive'], match: (t, value) => t.status === value }],
        columns: [
          { label: 'Code', sort: t => t.code, render: t => `<span class="mono">${esc(t.code)}</span>` }, { label: 'Violation', sort: t => t.name, render: t => `<b>${esc(t.name)}</b>` },
          { label: 'Assessment information', render: t => esc(t.penalty || 'Not configured') }, { label: 'Status', sort: t => t.status, render: t => badge(t.status) },
          { label: 'Actions', render: t => `<button class="btn btn-g sm" data-category-edit="${t.id}">${I('edit', 'sm')} Edit</button>` }
        ] });
      $('#add-category', root).onclick = () => categoryForm(null, ctx.rerender);
      root.onclick = e => { const edit = e.target.closest('[data-category-edit]'); if (edit) categoryForm(rows('types').find(t => +t.id === +edit.dataset.categoryEdit), ctx.rerender); };
      $('#account-settings', root).onsubmit = async e => {
        e.preventDefault(); const form = e.currentTarget, button = $('button[type="submit"]', form), error = $('#settings-error', root); if (!form.reportValidity()) return;
        const values = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, Number(value)])); button.disabled = true; error.hidden = true;
        try { await EH.api('settings_save', { method: 'POST', body: values }); await EH.reload(); EH.toast('Settings saved'); ctx.rerender(); }
        catch (err) { error.textContent = err.message; error.hidden = false; } finally { button.disabled = false; }
      };
    }
  };
  const emails = {
    title: 'Email confirmations',
    async render(root, ctx) {
      root.innerHTML = pageHead('Email confirmations', 'Resolution confirmations for verified linked vehicle owners.', '<button class="btn btn-g" id="refresh-emails">Refresh</button><button class="btn btn-p" id="process-email">Send next queued email</button>') + '<p role="status">Loading email confirmations...</p>';
      const result = await EH.api('email_outbox');
      root.innerHTML = pageHead('Email confirmations', 'Resolution confirmations for verified linked vehicle owners.', '<button class="btn btn-g" id="refresh-emails">Refresh</button><button class="btn btn-p" id="process-email">Send next queued email</button>') +
        `<p class="service-notice">${esc(result.configuration.message)}</p><p class="hint" style="margin-bottom:18px">Sent confirms acceptance by the email service. Check the recipient inbox and spam folder. Queued messages are retried by the email worker.</p><div id="email-table"></div><p class="field-error" id="email-error" role="alert"></p>`;
      EH.table($('#email-table', root), { rows: result.messages, text: e => `${e.citation} ${e.recipient} ${e.status}`, placeholder: 'Search citation or recipient', empty: 'No email confirmations yet', emptyHint: 'Mark a linked owner’s citation as Settled to queue a confirmation.',
        filters: [{ label: 'Status', options: ['Pending', 'Sending', 'Sent', 'Failed', 'Cancelled'], match: (e, status) => e.status === status }],
        columns: [
          { label: 'Citation', render: e => `<b class="mono">${esc(e.citation)}</b>` },
          { label: 'Recipient', render: e => esc(e.recipient) },
          { label: 'Status', render: e => badge(e.status) },
          { label: 'Attempts', render: e => esc(e.attempts) },
          { label: 'Created', render: e => esc(EH.fmtDT(e.created)) },
          { label: 'Sent', render: e => esc(e.sent ? EH.fmtDT(e.sent) : '—') },
          { label: 'Details', render: e => esc(e.lastError || '—') },
          { label: 'Actions', render: e => ['Pending', 'Failed'].includes(e.status) ? `<button type="button" class="btn btn-g sm" data-email-retry="${Number(e.id)}">Retry</button>` : '' }
        ] });
      $('#refresh-emails', root).onclick = ctx.rerender;
      $('#process-email', root).disabled = !result.configuration.ready;
      const process = async (button, action, body = {}) => {
        const error = $('#email-error', root); error.textContent = ''; button.disabled = true;
        try {
          const outcome = await EH.api(action, { method: 'POST', body });
          await ctx.rerender();
          EH.toast(outcome.sent ? 'Confirmation email sent.' : outcome.message || (outcome.failed ? 'Email delivery failed. Check the delivery details.' : 'No queued emails are ready to send.'));
        } catch (err) { error.textContent = err.message; } finally { button.disabled = false; }
      };
      $('#process-email', root).onclick = event => process(event.currentTarget, 'email_process');
      root.onclick = event => { const button = event.target.closest('[data-email-retry]'); if (button) process(button, 'email_retry', { id: Number(button.dataset.emailRetry) }); };
    }
  };
  EH.ready('admin', () => EH.mount({ role: 'admin', default: 'dashboard', nav: [
    { section: 'Overview', items: [{ key: 'dashboard', label: 'Dashboard', icon: 'home' }] },
    { section: 'Management', items: [{ key: 'users', label: 'User Accounts', icon: 'users' }, { key: 'roles', label: 'Roles & Permissions', icon: 'key' }, { key: 'owners', label: 'Owners & Vehicles', icon: 'user-check' }] },
    { section: 'System', items: [{ key: 'audit', label: 'Audit Logs', icon: 'activity' }, { key: 'emails', label: 'Email confirmations', icon: 'mail' }, { key: 'settings', label: 'System Settings', icon: 'settings' }] }
  ], views: { dashboard, users, roles, owners, audit, emails, settings } }));
})();
