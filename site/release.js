(async () => {
  const B = window.IGELBuilds, {el} = B;
  const $ = id => document.getElementById(id);
  const fmt = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'}) : 'Date not indexed';
  const STATUS = {current:'Current', lts:'LTS', maintained:'Maintained', superseded:'Superseded', supported:'Supported', ending:'Ending', ended:'Ended'};
  const link = (text, href, external) => {
    const a = el('a', text); a.href = href;
    if (external) { a.target = '_blank'; a.rel = 'noopener'; }
    return a;
  };
  const r = B.byId.get(new URLSearchParams(location.search).get('id'));

  if (!r) {
    document.title = 'IGEL Knowledge: releases';
    $('releaseTabs').hidden = true;
    const head = $('releaseHead');
    head.append(el('h2', 'Pick a release'), el('p', 'Latest build on each track. Every build is also listed under Releases and in issue search.', 'sub'));
    const grid = el('div', '', 'status-tiles');
    for (const t of B.TRACKS) {
      const x = B.latestOn(t);
      if (x) grid.append(tile(t, x));
    }
    head.append(grid);
    return;
  }

  function tile(track, x) {
    const a = el('a', '', `status-tile product-${x.product}`);
    a.href = `release.html?id=${encodeURIComponent(x.id)}`;
    a.append(el('span', B.NAME[track], 'name'), el('span', B.label(x), 'ver'), el('span', fmt(x.date), 'date'));
    return a;
  }

  const track = B.trackOf(r);
  $('relPrompt')?.append(' ', el('span', `--id ${r.id}`, 'flag'));
  const featured = window.IGEL.featured.find(f => f.id === r.id);
  const siblings = B.onTrack(track).slice().sort(B.cmp);
  const at = siblings.indexOf(r), prev = siblings[at - 1], next = siblings[at + 1];
  const isLatest = B.latestOn(track) === r;
  document.title = `${r.name} · IGEL Knowledge`;
  $('crumb').append(' › ', link(B.NAME[track], `releases.html?product=${track}`), ' › ', el('span', B.label(r)));

  // ---------- header ----------
  const head = $('releaseHead');
  const title = el('h2', '', 'rtitle');
  title.append(el('span', `${B.ICON[track]} ${B.NAME[track]}`, `pbadge product-${r.product}`), ' ', B.label(r));
  const meta = el('p', '', 'rmeta');
  const bits = [fmt(r.date), B.KIND[r.kind]].filter(Boolean);
  meta.append(bits.join(' · '));
  if (isLatest) meta.append(' ', el('span', 'Latest', 'pill current'));
  if (r.support?.status) meta.append(' ', el('span', `${r.support.line} line: ${STATUS[r.support.status] || r.support.status}`, `pill ${r.support.status}`));
  if (r.support?.eos) meta.append(' ', el('span', `est. end ${r.support.eos}`, 'pill ending'));
  const nav = el('p', '', 'rmeta');
  if (prev) nav.append('← Previous: ', link(B.label(prev), `release.html?id=${encodeURIComponent(prev.id)}`));
  if (prev && next) nav.append(' · ');
  if (next) nav.append('Next: ', link(B.label(next), `release.html?id=${encodeURIComponent(next.id)}`), ' →');
  const actions = el('div', '', 'ractions');
  actions.append(link('Track this build', `index.html?build=${encodeURIComponent(r.id)}#check`));
  if (r.url) actions.append(link('Official release notes ↗', r.url, true));
  actions.lastElementChild.classList.add('primary');
  const top = el('div', '', 'rhead');
  const left = el('div'); left.append(title, meta, nav);
  top.append(left, actions);
  head.append(top);

  // ---------- tabs ----------
  const TABS = [['summary','Summary'],['fixed','Fixed issues'],['known','Known issues'],['security','Security notices'],['upgrade','Upgrade notes']];
  const counts = {};
  const tabButtons = new Map(TABS.map(([key, text]) => {
    const b = el('button', text); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.tab = key;
    b.onclick = () => { history.replaceState(null, '', key === 'summary' ? location.pathname + location.search : '#' + key); show(key); };
    $('releaseTabs').append(b);
    return [key, b];
  }));
  function setCount(key, n, bad) {
    counts[key] = n;
    const b = tabButtons.get(key);
    b.querySelector('.n')?.remove();
    b.append(el('span', String(n), bad ? 'n bad' : 'n'));
  }

  const upgradeNotes = featured?.upgradeNotes || [];
  setCount('upgrade', upgradeNotes.length);

  // ---------- data ----------
  let issues = [], statuses = [], failed = '';
  const loaded = Promise.all([B.load('issues'), B.load('advisories')]).then(([idx, notices]) => {
    issues = idx.issues.filter(i => i.releases.includes(r.id));
    statuses = B.statusFor(r, notices);
    setCount('fixed', issues.filter(i => i.kind === 'fixed').length);
    setCount('known', issues.filter(i => i.kind !== 'fixed').length);
    const open = statuses.filter(s => s.status === 'open').length;
    setCount('security', statuses.filter(s => s.status !== 'fixed' || s.here).length, open > 0);
  }).catch(e => { failed = e.message; });

  // ---------- side ----------
  const side = $('releaseSide');
  const glance = el('section', '', 'panel');
  glance.append(el('h3', 'At a glance'));
  const dl = el('dl', '', 'kv');
  const row = (k, v) => { if (v == null || v === '') return; dl.append(el('dt', k)); const dd = el('dd'); dd.append(v); dl.append(dd); };
  row('Product', B.NAME[track]);
  row('Version', B.label(r));
  row('Released', fmt(r.date));
  row('Type', B.KIND[r.kind]);
  if (r.support) row('Support', `${r.support.line} · ${STATUS[r.support.status] || r.support.status}`);
  if (r.security) {
    const c = r.security.severityCounts || {};
    row('CVEs named', r.security.cves.length ? `${r.security.cves.length}${c.critical ? ` · ${c.critical} critical` : ''}${c.high ? ` · ${c.high} high` : ''}` : 'None');
  }
  if (r.urgency) row('Update rating', window.IGELUrgencyBadge(r.urgency.level));
  glance.append(dl);
  side.append(glance);

  const near = el('section', '', 'panel');
  near.append(el('h3', 'Same track'));
  const ul = el('ul', '', 'near');
  for (const x of siblings.slice(Math.max(0, at - 3), at + 4).reverse()) {
    const li = el('li');
    if (x === r) li.append(el('strong', `${B.label(x)} (this build)`));
    else li.append(link(B.label(x), `release.html?id=${encodeURIComponent(x.id)}`));
    li.append(el('small', ` ${x.date || ''}`));
    ul.append(li);
  }
  near.append(ul, link('All releases →', `releases.html?product=${track}`));
  side.append(near);

  const src = el('section', '', 'panel');
  src.append(el('h3', 'Sources'));
  const sl = el('ul', '', 'near');
  if (r.url) { const li = el('li'); li.append(link('Official release notes ↗', r.url, true)); sl.append(li); }
  if (featured?.source && featured.source !== r.url) { const li = el('li'); li.append(link(`${featured.sourceLabel || 'Source'} ↗`, featured.source, true)); sl.append(li); }
  for (const [text, href] of [['Search these issues', `issues.html?release=${encodeURIComponent(r.id)}`], ['Notices naming this build', `advisories.html?version=${encodeURIComponent(r.id)}`]]) {
    const li = el('li'); li.append(link(text, href)); sl.append(li);
  }
  src.append(sl);
  side.append(src);

  // ---------- panels ----------
  const body = $('releaseBody');
  function waiting() {
    if (failed) return el('p', `Could not load release data: ${failed}. Reload to retry.`, 'callout bad');
    return el('p', 'Loading…', 'callout');
  }

  function highlight(s) {
    const card = el('details', '', 'panel hl-item');
    const sum = el('summary');
    sum.append(el('span', s.area, 'kicker'), el('strong', s.title), el('span', s.what, 'hl-what'));
    card.append(sum);
    if (s.why) { const p = el('p'); p.append(el('b', 'Why it matters: '), s.why); card.append(p); }
    for (const h of s.history || []) {
      const later = B.byId.get(h.release), p = el('p', '', 'callout');
      p.append(el('b', `${h.change} in `), later ? link(B.label(later), `release.html?id=${encodeURIComponent(later.id)}`) : h.release, `: ${h.detail}`);
      card.append(p);
    }
    for (const e of s.enable || []) {
      const block = el('div', '', 'hl-enable');
      const head = el('div', '', 'hl-enable-head');
      const copy = el('button', 'Copy', 'chip'); copy.type = 'button';
      copy.onclick = () => window.IGELSnippets.copy(copy, e.code);
      head.append(el('span', e.label === 'Warning' ? '⚠️ Warning' : `How to enable · ${e.label}`), copy);
      block.append(head, window.IGELSnippets.menuGuide(e) || el('pre', e.code));
      card.append(block);
    }
    if (s.note) card.append(el('p', s.note, 'callout'));
    return card;
  }

  function highlights() {
    const box = el('div', '', 'hl-grid');
    if (featured) {
      box.className = 'hl-list';
      for (const s of featured.slides) box.append(highlight(s));
    } else if (r.highlights?.length) {
      for (const h of r.highlights) { const card = el('article', '', 'panel'); card.append(el('h4', h)); box.append(card); }
    } else if (r.lesserHighlights?.length) {
      for (const h of r.lesserHighlights.slice(0, 6)) {
        const card = el('article', '', 'panel');
        card.append(el('span', h.area, 'kicker'), el('p', h.text));
        box.append(card);
      }
    }
    return box.childElementCount ? box : null;
  }

  function noticeTable(rows) {
    const table = el('table', '', 'rtable');
    const thead = el('thead'), tr = el('tr');
    for (const h of ['Notice', 'Severity', `Status in ${B.label(r)}`]) tr.append(el('th', h));
    thead.append(tr); table.append(thead);
    const tb = el('tbody');
    for (const s of rows) {
      const row = el('tr'), n = s.notice;
      const c1 = el('td'); c1.append(el('strong', n.id), ' ', link(n.title, n.url, true));
      const c2 = el('td'); c2.append(B.severity(n));
      const c3 = el('td');
      if (s.status === 'open') c3.append(el('span', '✕ Not fixed here', 'st-open'), ' · fix named in ', B.buildChip(s.fix, r.product));
      else if (s.status === 'unnamed') c3.append(el('span', s.note, 'st-unnamed'));
      else c3.append(el('span', s.here ? '✓ Fixed in this build' : '✓ Fixed in an earlier build', 'st-fixed'));
      row.append(c1, c2, c3); tb.append(row);
    }
    table.append(tb);
    return table;
  }

  function issueList(rows, empty) {
    const wrap = el('div');
    if (!rows.length) { wrap.append(el('p', empty, 'callout')); return wrap; }
    const input = el('input'); input.type = 'search'; input.placeholder = `Filter ${rows.length} entries`; input.className = 'rfilter';
    input.setAttribute('aria-label', 'Filter entries');
    const list = el('ul', '', 'issue-rows');
    const count = el('p', '', 'callout');
    let limit = 50;
    const more = el('button', 'Show more', 'chip'); more.type = 'button';
    function render() {
      const term = input.value.trim().toLowerCase();
      const hits = rows.filter(i => `${i.area} ${i.text}`.toLowerCase().includes(term));
      list.replaceChildren(...hits.slice(0, limit).map(i => {
        const li = el('li');
        if (i.area) li.append(el('span', i.area, 'area'));
        if (i.kind === 'limitation') li.append(el('span', 'Limitation', 'tag'));
        if (i.securityFix) li.append(el('span', 'Security', 'tag sec'));
        li.append(el('span', i.text));
        return li;
      }));
      count.textContent = `${hits.length} of ${rows.length} shown${hits.length > limit ? ` (first ${limit})` : ''}`;
      more.hidden = hits.length <= limit;
    }
    input.oninput = () => { limit = 50; render(); };
    more.onclick = () => { limit += 100; render(); };
    render();
    wrap.append(input, count, list, more);
    return wrap;
  }

  const panels = {
    summary() {
      const out = document.createDocumentFragment();
      const hl = highlights();
      out.append(el('h3', 'Highlights', 'sect'));
      out.append(hl || el('p', 'No highlights indexed for this build. The fixed issues and official notes have the details.', 'callout'));
      if (r.urgency) {
        const why = el('section', '', 'panel rwhy');
        const h = el('h4', 'Why update? '); h.append(window.IGELUrgencyBadge(r.urgency.level));
        why.append(h);
        const list = el('ul');
        for (const reason of r.urgency.reasons) list.append(el('li', reason));
        why.append(list, el('p', 'Derived from the release notes by IGEL Knowledge, not IGEL guidance.', 'callout'));
        out.append(why);
      }
      out.append(el('h3', 'Security notices', 'sect'));
      if (counts.security == null) out.append(waiting());
      else {
        const relevant = statuses.filter(s => s.status !== 'fixed' || s.here);
        if (relevant.length) {
          out.append(noticeTable(relevant.slice(0, 5)));
          if (relevant.length > 5) { const p = el('p'); p.append(goto('security', `All ${relevant.length} notices →`)); out.append(p); }
        } else out.append(el('p', 'No IGEL security notice names this build or a newer fix for it.', 'callout'));
      }
      if (upgradeNotes.length) {
        out.append(el('h3', 'Before you upgrade', 'sect'));
        const list = el('ul', '', 'panel notes');
        for (const n of upgradeNotes) list.append(el('li', n));
        out.append(list);
      }
      return out;
    },
    fixed() {
      if (counts.fixed == null) return waiting();
      const out = el('div');
      out.append(issueList(issues.filter(i => i.kind === 'fixed'), 'No documented fixes indexed for this build.'),
        link('Open in issue search →', `issues.html?release=${encodeURIComponent(r.id)}&kind=fixed&security=1`));
      return out;
    },
    known() {
      if (counts.known == null) return waiting();
      const out = el('div');
      out.append(issueList(issues.filter(i => i.kind !== 'fixed'), 'No known issues or limitations indexed for this build.'),
        link('Open in issue search →', `issues.html?release=${encodeURIComponent(r.id)}&kind=known`));
      return out;
    },
    security() {
      if (counts.security == null) return waiting();
      const out = document.createDocumentFragment();
      const groups = [
        ['open', 'Not fixed in this build', s => s.status === 'open'],
        ['here', 'Fixed in this build', s => s.here],
        ['unnamed', 'No fix build named', s => s.status === 'unnamed'],
      ];
      for (const [, heading, test] of groups) {
        const rows = statuses.filter(test);
        if (!rows.length) continue;
        out.append(el('h3', `${heading} (${rows.length})`, 'sect'), noticeTable(rows));
      }
      const earlier = statuses.filter(s => s.status === 'fixed' && !s.here);
      if (earlier.length) {
        const d = el('details', '', 'earlier');
        d.append(el('summary', `Fixed in an earlier build (${earlier.length})`), noticeTable(earlier));
        out.append(d);
      }
      if (!statuses.length) out.append(el('p', `No IGEL security notice since 2026 covers ${B.NAME[track]}.`, 'callout'));
      out.append(el('p', 'Status is read from the fix builds IGEL names in each notice; it is not a device assessment. Open the notice for exact scope.', 'callout'));
      return out;
    },
    upgrade() {
      const out = document.createDocumentFragment();
      if (upgradeNotes.length) {
        const list = el('ul', '', 'panel notes');
        for (const n of upgradeNotes) list.append(el('li', n));
        out.append(list);
      } else out.append(el('p', 'No upgrade precaution is indexed for this build. Check the official notes before upgrading.', 'callout'));
      if (r.product === 'ums') out.append(el('p', 'Before any UMS update: back up the database and certificates (with private keys) and check you can restore them.', 'callout'));
      if (['os','ums'].includes(r.product)) { const p = el('p'); p.append(link('Compare with your installed build →', 'upgrades.html')); out.append(p); }
      return out;
    },
  };
  function goto(key, text) {
    const a = link(text, '#' + key);
    a.onclick = e => { e.preventDefault(); tabButtons.get(key).click(); };
    return a;
  }

  let current = 'summary';
  function show(key) {
    current = TABS.some(([k]) => k === key) ? key : 'summary';
    for (const [k, b] of tabButtons) b.setAttribute('aria-selected', String(k === current));
    body.replaceChildren(panels[current]());
  }
  show(location.hash.slice(1));
  await loaded;
  show(current);
})();
