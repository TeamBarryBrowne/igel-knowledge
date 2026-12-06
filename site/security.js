// Security: every notice that touches a tracked build, one column per build.
(async () => {
  const B = window.IGELBuilds, {el} = B;
  const $ = id => document.getElementById(id);
  const box = $('mineBox'); if (!box) return;
  const SEV = {Critical:4, High:3, Medium:2, Low:1};
  const day = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {day:'numeric', month:'short', timeZone:'UTC'}) : '–';
  const f = {sev:$('mSev'), open:$('mOpen'), q:$('mQuery')};
  let notices = [];
  try { notices = await B.load('advisories'); }
  catch (e) { box.replaceChildren(el('p', `Could not load notices: ${e.message}. Reload to retry.`, 'empty')); return; }
  const expanded = new Set();

  function chip(x, track) {
    const c = B.buildChip(x, track); c.classList.add(`product-${track}`);
    if (!['os', 'lts'].includes(track)) c.textContent = `${B.SHORT[track]} ${c.textContent}`;
    return c;
  }

  function render() {
    const builds = B.tracked();
    if (!builds.length) {
      $('mineCount').textContent = '';
      const p = el('p', '', 'empty');
      const a = el('a', 'Track the builds you run'); a.href = 'index.html#estate';
      p.append(a, ' to see each notice checked against them. All notices are listed below.');
      box.replaceChildren(p);
      return;
    }
    const min = SEV[f.sev.value] || 0, q = f.q.value.trim().toLowerCase();
    const rows = notices.map(n => ({n, st:builds.map(b => B.noticeStatus(b, n))}))
      .filter(({n, st}) => st.some(Boolean) && (!f.open.checked || st.some(s => s && s.status !== 'fixed')) && (SEV[n.severity] || 0) >= min &&
        (!q || `${n.id} ${n.title} ${(n.cves || []).join(' ')}`.toLowerCase().includes(q)))
      .sort((a, b) => (SEV[b.n.severity] || 0) - (SEV[a.n.severity] || 0) || (b.n.score || 0) - (a.n.score || 0) || b.n.id.localeCompare(a.n.id, 'en', {numeric:true}));
    $('mineCount').textContent = `${rows.length} notice${rows.length === 1 ? '' : 's'} · ${builds.length} build${builds.length === 1 ? '' : 's'}`;

    const table = el('table', '', 'dtable matrix'), head = el('tr');
    for (const h of ['Notice', 'Severity', 'Fix named']) head.append(el('th', h));
    for (const b of builds) { const th = el('th', '', 'b'); th.append(B.tileIcon(B.trackOf(b)), B.label(b)); th.title = `${B.NAME[B.trackOf(b)]} ${B.label(b)}`; head.append(th); }
    head.append(el('th', 'Updated'));
    const thead = el('thead'); thead.append(head); table.append(thead);
    const tb = el('tbody');
    for (const {n, st} of rows) {
      const tr = el('tr', '', 'click'); tr.tabIndex = 0; tr.setAttribute('aria-expanded', String(expanded.has(n.id)));
      const c1 = el('td'); c1.append(el('span', n.id.replace('ISN ', ''), 'id'), n.title);
      const c2 = el('td'); c2.append(B.severity(n));
      const c3 = el('td');
      for (const t of n.targets) c3.append(chip(t, t.track), ' ');
      if (!n.targets.length) c3.append(el('span', n.components?.length ? `App update: ${n.components.join(', ')}` : 'None named', 'st-unnamed'));
      tr.append(c1, c2, c3);
      for (const s of st) {
        const td = el('td', '', 'st');
        td.append(!s ? el('span', '–', 'faint') : s.status === 'fixed' ? el('span', 'Fixed', 'st-fixed') : s.status === 'open' ? el('span', 'Open', 'st-open') : el('span', 'No fix', 'st-unnamed'));
        if (s?.status === 'unnamed') td.title = s.note;
        if (s?.status === 'open' && s.fix) td.title = `Fixed in ${s.fix.label}`;
        tr.append(td);
      }
      tr.append(el('td', day(n.updated || n.published), 'faint mono'));
      const toggle = () => { expanded.has(n.id) ? expanded.delete(n.id) : expanded.add(n.id); render(); };
      tr.onclick = e => { if (!e.target.closest('a')) toggle(); };
      tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } };
      tb.append(tr);
      if (expanded.has(n.id)) {
        const more = el('tr', '', 'more'), td = el('td'); td.colSpan = 4 + builds.length;
        if (n.summaryExcerpt) td.append(el('p', n.summaryExcerpt));
        if (n.cves?.length) td.append(el('p', `CVEs: ${n.cves.slice(0, 12).join(', ')}${n.cves.length > 12 ? ` and ${n.cves.length - 12} more` : ''}`, 'mono'));
        const unn = st.filter(s => s?.status === 'unnamed');
        if (unn.length) td.append(el('p', unn.map(s => s.note).filter((x, i, a) => a.indexOf(x) === i).join(' · ')));
        const p = el('p'), a = el('a', 'Read the notice at IGEL ↗'); a.href = n.url; a.target = '_blank'; a.rel = 'noopener';
        p.append(a, ` · first published ${n.published || 'unknown'}${n.mitigation ? ' · mitigation described' : ''}`);
        td.append(p); more.append(td); tb.append(more);
      }
    }
    if (!rows.length) { const tr = el('tr'), td = el('td', 'No notice matches these filters.', 'empty'); td.colSpan = 4 + builds.length; tr.append(td); tb.append(tr); }
    table.append(tb);
    box.replaceChildren(table);
  }
  for (const x of [f.sev, f.open]) x.addEventListener('change', render);
  f.q.addEventListener('input', render);
  addEventListener('igel-tracked', render);
  render();
})();
