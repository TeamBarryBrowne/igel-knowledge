(async function () {
  const $ = id => document.getElementById(id);
  const byId = new Map(window.IGEL.releases.map(r => [r.id, r]));
  const params = new URLSearchParams(location.search);
  const label = {known: 'Known issue', fixed: 'Documented fix'};
  const productName = {os: 'IGEL OS', ums: 'IGEL UMS', icg: 'IGEL Cloud Gateway'};
  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  try {
    const response = await fetch('api/issues.json');
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const {issues, sources, cloudReleases = []} = await response.json();
    for (const r of cloudReleases) byId.set(r.id, r);
    $('query').value = params.get('query') || '';
    const state = {kind: '', product: '', release: ''};
    for (const key of ['kind', 'product']) {
      if ([...$(key).children].some(b => b.value === params.get(key))) state[key] = params.get(key);
    }
    const initialRelease = byId.get(params.get('release'));
    if (initialRelease && (!state.product || initialRelease.product === state.product)) state.release = initialRelease.id;
    function releaseButtons() {
      const term = $('releaseQuery').value.trim().toLowerCase();
      const choices = [...byId.values()].filter(r => (!state.product || state.product === r.product) && r.name.toLowerCase().includes(term));
      $('noReleases').hidden = choices.length !== 0;
      $('release').replaceChildren(...[null, ...choices].map(r => {
        const b = node('button', '', 'chip');
        const icon = node('span', !r ? '🏷️' : {os: '🖥️', ums: '🗄️', icg: '☁️'}[r.product]);
        icon.setAttribute('aria-hidden', 'true');
        b.append(icon, ` ${r ? r.name : 'All releases'}`);
        b.value = r ? r.id : '';
        b.setAttribute('aria-pressed', b.value === state.release);
        return b;
      }));
    }
    function toggleReleases(open) {
      $('releasePanel').hidden = !open;
      $('releaseToggle').setAttribute('aria-expanded', open);
      if (open) {
        $('releaseQuery').value = ''; releaseButtons(); $('releaseQuery').focus();
      } else $('releaseToggle').focus();
    }
    $('releaseToggle').onclick = () => toggleReleases($('releasePanel').hidden);
    $('releaseQuery').oninput = releaseButtons;
    $('releasePanel').onkeydown = e => { if (e.key === 'Escape') toggleReleases(false); };
    const entries = issues.map(issue => ({...issue, hay: [
      issue.text, issue.area, label[issue.kind], issue.kind, ...(issue.enrichment?.terms || []),
      ...(issue.enrichment?.identifiers || []),
      ...issue.releases.map(id => byId.get(id).name)
    ].join(' ').toLowerCase()}));
    let limit = 25;
    let entry = params.get('entry');
    let security = params.get('security') === '1' || issues.some(i => i.id === entry && i.securityFix);
    const badge = i => i.securityFix ? 'Security fix' : label[i.kind];
    const badgeIcon = i => i.securityFix ? '🛡️' : i.kind === 'known' ? '🐛' : '🔧';
    const icon = value => {
      const span = node('span', value);
      span.setAttribute('aria-hidden', 'true');
      return span;
    };
    function versionBadge(i, selected, expanded = false) {
      const observed = (selected ? [selected] : i.releases).map(id => byId.get(id));
      const groups = new Map();
      for (const r of observed) {
        const line = r.version.split('.').slice(0, 2).join('.');
        if (!groups.has(line)) groups.set(line, []);
        groups.get(line).push(r);
      }
      const labels = [...groups].flatMap(([line, rows]) => new Set(rows.map(r => r.version)).size > 1
        ? [`${line}.x`] : rows.map(r => r.label || r.version));
      const visible = expanded ? labels : labels.slice(0, 2);
      const badge = node('span', '', 'build-badge');
      badge.append(icon('🏷️'), ` ${productName[i.product]} ${visible.join(' · ')}${visible.length < labels.length ? ' …' : ''}`);
      if (observed.length > 1) {
        badge.append(node('small', `${observed.length} documented builds`));
      }
      return badge;
    }
    const title = i => i.enrichment?.headline || i.text;
    function showDetail(i, rid) {
      const dialog = $('issueDetail');
      const boxes = $('detailBoxes');
      boxes.replaceChildren();
      function box(heading, ...contents) {
        const section = node('section', '', 'panel');
        section.append(node('h3', heading), ...contents);
        boxes.append(section);
      }
      $('detailBadge').replaceChildren(icon(badgeIcon(i)), ` ${badge(i)}`);
      $('detailBadge').className = `tag ${i.kind === 'known' ? 'known' : 'os'}`;
      $('detailTitle').textContent = i.enrichment?.headline || `${badge(i)} · ${i.area || productName[i.product]}`;
      box(i.kind === 'known' ? 'Reported in' : 'Fix documented in', versionBadge(i, state.release, true), node('p', [byId.get(rid).name, byId.get(rid).date, i.area].filter(Boolean).join(' · ')));
      const split = /\bWorkaround:\s*/i.exec(i.text);
      box('What IGEL documented', split ? i.text.slice(0, split.index).trim() : i.text);
      if (split) box('Documented workaround', i.text.slice(split.index + split[0].length));
      if (i.enrichment?.identifiers.length) box('Identifiers', i.enrichment.identifiers.join(' · '));
      const list = node('ul');
      for (const id of [rid, ...i.releases.filter(id => id !== rid)]) {
        const a = node('a', byId.get(id).name);
        a.href = i.product === 'os' ? byId.get(id).url : sources[id][i.kind];
        const li = node('li');
        li.append(a); list.append(li);
      }
      box('Official release notes', list);
      dialog.showModal();
    }
    $('issueDetail').onclick = e => {
      if (e.target !== $('issueDetail')) return;
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    };
    function render() {
      const {kind, product, release} = state;
      for (const key of ['kind', 'product']) {
        for (const b of $(key).children) b.setAttribute('aria-pressed', b.value === state[key]);
      }
      $('releaseName').textContent = byId.get(release)?.name || 'All releases';
      $('security').setAttribute('aria-pressed', security);
      const words = $('query').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hits = entries.filter(i => (!entry || i.id === entry) && (!kind || i.kind === kind) && (!product || i.product === product)
        && (!i.securityFix || security)
        && (!release || i.releases.includes(release)) && words.every(w => i.hay.includes(w)));
      $('count').textContent = hits.length ? `${hits.length.toLocaleString()} matching ${hits.length === 1 ? 'entry' : 'entries'} · showing ${Math.min(limit, hits.length)}`
        : release && !sources[release] ? 'No issue notes are indexed for this release.'
        : 'No matching entries. Try another symptom, clear a filter, or include security fixes.';
      if (entry) {
        const all = node('a', 'Browse all entries');
        all.href = 'issues.html';
        $('count').append(' · ', all);
      }
      if (release && byId.get(release).product === 'icg') {
        const notes = node('a', 'Official Gateway release notes');
        notes.href = byId.get(release).url;
        $('count').append(' · ', notes);
      }
      $('more').hidden = hits.length <= limit;
      $('results').replaceChildren(...hits.slice(0, limit).map(i => {
        const card = node('button', '', 'ep issue-card');
        card.setAttribute('aria-haspopup', 'dialog');
        const rid = release || i.releases[0], r = byId.get(rid);
        const head = node('span', '', 'ep-head');
        head.append(versionBadge(i, release), node('span', badge(i), `tag ${i.kind === 'known' ? 'known' : 'os'}`),
          node('strong', i.area || productName[i.product]), node('small', r.date, 'mime'));
        const heading = node('strong', '', 'issue-title');
        heading.append(icon(badgeIcon(i)), ` ${title(i)}`);
        card.append(head, heading, node('span', 'View details →', 'issue-cta'));
        card.onclick = () => showDetail(i, rid);
        return card;
      }));
    }
    function changed() {
      const url = new URL(location.href);
      entry = null; url.searchParams.delete('entry');
      if (security) url.searchParams.set('security', '1');
      else url.searchParams.delete('security');
      for (const [key, value] of Object.entries({...state, query: $('query').value})) {
        if (value) url.searchParams.set(key, value);
        else url.searchParams.delete(key);
      }
      history.replaceState(null, '', url);
      limit = 25; render();
    }
    for (const key of Object.keys(state)) $(key).onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      state[key] = b.value;
      if (key === 'product') {
        if (state.product && byId.get(state.release)?.product !== state.product) state.release = '';
        if (!$('releasePanel').hidden) releaseButtons();
      }
      if (key === 'release') toggleReleases(false);
      changed();
    };
    $('query').oninput = changed;
    $('security').onclick = () => { security = !security; changed(); };
    $('more').addEventListener('click', () => { limit += 25; render(); });
    render();
    if (entry && $('results').firstElementChild) $('results').firstElementChild.click();
  } catch (error) {
    $('count').textContent = `Could not load the issue index: ${error.message}.`;
  }
})();
