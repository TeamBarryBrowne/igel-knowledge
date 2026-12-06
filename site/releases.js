// Releases: every build in one filterable table, with a side panel for the selected build.
(async () => {
  const B = window.IGELBuilds, {el} = B;
  const $ = id => document.getElementById(id);
  const fmt = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'}) : '';
  const day = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {day:'numeric', month:'short', timeZone:'UTC'}) : '–';
  const month = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', {month:'long', year:'numeric', timeZone:'UTC'}) : 'Undated';
  const APPS = new Set(['imh', 'imc', 'dualboot']);
  const TYPE = {major:'Feature', patch:'Maintenance', hotfix:'Hotfix'};
  const typeOf = r => APPS.has(r.product) ? 'App' : TYPE[r.kind] || (r.product === 'icg' ? (/\.100$/.test(r.version) ? 'Feature' : 'Maintenance') : 'Release');
  const kindOf = r => r.kind || (r.product === 'icg' ? (/\.100$/.test(r.version) ? 'major' : 'patch') : '');
  const STATUS = {current:'current line', lts:'LTS line', maintained:'maintained', superseded:'superseded'};

  const params = new URLSearchParams(location.search);
  const f = {product:$('fProduct'), kind:$('fKind'), year:$('fYear'), mine:$('fMine'), q:$('fQuery')};
  for (const t of B.TRACKS) if (B.onTrack(t).length) f.product.append(new Option(B.NAME[t], t));
  for (const y of [...new Set(B.all.map(r => (r.date || '').slice(0, 4)).filter(Boolean))].sort().reverse()) f.year.append(new Option(y, y));
  f.product.value = params.get('product') || ''; f.kind.value = params.get('kind') || ''; f.year.value = params.get('year') || '';
  f.mine.checked = params.get('mine') === '1'; f.q.value = params.get('q') || '';
  let selected = B.byId.get(params.get('id')) || null;

  // Counts filled in when the data arrives; the table renders straight away.
  let fixes = null, known = null, notices = null, featuredById = new Map(window.IGEL.featured.map(x => [x.id, x]));
  const open = new Map();

  function rows() {
    const mine = new Set(B.tracked().map(B.trackOf));
    const q = f.q.value.trim().toLowerCase();
    return B.all.filter(r => (!f.product.value || B.trackOf(r) === f.product.value) && (!f.kind.value || kindOf(r) === f.kind.value) &&
      (!f.year.value || (r.date || '').startsWith(f.year.value)) && (!f.mine.checked || mine.has(B.trackOf(r))) &&
      (!q || `${B.NAME[B.trackOf(r)]} ${B.label(r)} ${r.version} ${r.id}`.toLowerCase().includes(q)));
  }

  function noticeCell(r) {
    if (!notices) return el('span', '…', 'faint');
    const s = open.get(r.id);
    if (!s) return el('span', '–', 'faint');
    return s.open ? el('span', `${s.open} open`, 'count bad') : s.unnamed ? el('span', `${s.unnamed} no fix`, 'count warn') : el('span', '0 open', 'count ok');
  }

  function render() {
    const list = rows();
    const url = new URL(location.href);
    for (const [k, v] of [['product', f.product.value], ['kind', f.kind.value], ['year', f.year.value], ['mine', f.mine.checked ? '1' : ''], ['q', f.q.value.trim()], ['id', selected?.id || '']])
      v ? url.searchParams.set(k, v) : url.searchParams.delete(k);
    history.replaceState(null, '', url);
    $('relFlags').textContent = [f.product.value && `--product ${f.product.value}`, f.kind.value && `--type ${f.kind.value}`, f.year.value && `--year ${f.year.value}`,
      f.mine.checked && '--mine', f.q.value.trim() && `--match "${f.q.value.trim()}"`].filter(Boolean).join(' ') || '--all';
    $('relCount').textContent = `${list.length} of ${B.all.length} builds`;
    if (f.mine.checked && !B.tracked().length) $('relCount').textContent += ' · track builds on My estate to use this filter';

    const tb = $('relTable').tBodies[0]; tb.replaceChildren();
    let last = '';
    for (const r of list) {
      const m = month(r.date);
      if (m !== last) { const tr = el('tr', '', 'month'), td = el('td', m); td.colSpan = 7; tr.append(td); tb.append(tr); last = m; }
      const t = B.trackOf(r), tr = el('tr', '', 'click' + (r === selected ? ' sel' : ''));
      tr.tabIndex = 0; tr.dataset.id = r.id;
      const c1 = el('td'); c1.append(el('b', B.label(r), 'mono'));
      if (r.latest || r.latestLts) c1.append(' ', el('span', 'latest', 'count ok'));
      const c2 = el('td'), p = el('span', '', 'prod'); p.append(B.tileIcon(t), B.NAME[t]); c2.append(p);
      const c7 = el('td', day(r.date), 'faint mono');
      const c6 = el('td'); c6.append(noticeCell(r));
      tr.append(c1, c2, el('td', typeOf(r)), el('td', fixes ? String(fixes.get(r.id) || 0) : '…', 'num'), el('td', known ? String(known.get(r.id) || 0) : '…', 'num'), c6, c7);
      tb.append(tr);
    }
    if (!list.length) { const tr = el('tr'), td = el('td', 'No builds match these filters.', 'empty'); td.colSpan = 7; tr.append(td); tb.append(tr); }
    if (!selected || !list.includes(selected)) selected = list[0] || null;
    tb.querySelector(`tr[data-id="${CSS.escape(selected?.id || '')}"]`)?.classList.add('sel');
    panel();
  }

  function kpi(n, text, cls) { const d = el('div', '', cls || ''); d.append(el('b', String(n)), el('span', text)); return d; }

  function panel() {
    const box = $('relPanel'); box.replaceChildren();
    const r = selected;
    if (!r) { box.append(el('p', 'No build selected.', 'empty')); return; }
    const t = B.trackOf(r), p = el('span', '', 'prod');
    p.append(B.tileIcon(t), B.NAME[t]);
    box.append(p, el('h2', B.label(r)),
      el('p', [fmt(r.date), typeOf(r).toLowerCase(), r.latest || r.latestLts ? 'latest' : '', r.support ? `${r.support.line} ${STATUS[r.support.status] || r.support.status}` : ''].filter(Boolean).join(' · '), 'meta'));

    const acts = el('div', '', 'acts');
    const page = el('a', 'Full release page', 'btn primary'); page.href = `release.html?id=${encodeURIComponent(r.id)}`;
    acts.append(page);
    if (r.url) { const n = el('a', 'Release notes ↗', 'btn'); n.href = r.url; n.target = '_blank'; n.rel = 'noopener'; acts.append(n); }
    if (!B.tracked().includes(r)) { const tb = el('button', '+ Track', 'btn ghost'); tb.type = 'button'; tb.onclick = () => { B.track(r); panel(); }; acts.append(tb); }
    box.append(acts);

    const s = open.get(r.id);
    const k = el('div', '', 'kpis');
    k.append(kpi(fixes ? fixes.get(r.id) || 0 : '…', 'fixes'), kpi(known ? known.get(r.id) || 0 : '…', 'known issues'),
      kpi(r.security ? r.security.cves.length : '–', 'CVEs named'), kpi(s ? s.open : notices ? 0 : '…', 'open notices', s?.open ? 'bad' : ''));
    box.append(k);

    // Against the user's own build on the same track
    const mine = B.tracked().filter(b => B.trackOf(b) === t && b !== r);
    if (mine.length && notices) {
      box.append(el('h3', 'Against my builds'));
      const ul = el('ul');
      for (const b of mine) {
        const li = el('li');
        if (B.cmp(r, b) > 0) {
          const closes = B.statusFor(b, notices).filter(x => x.status === 'open' && B.noticeStatus(r, x.notice)?.status === 'fixed').length;
          const between = B.onTrack(t).filter(x => B.cmp(x, b) > 0 && B.cmp(x, r) <= 0).length;
          li.append(`${between} build${between === 1 ? '' : 's'} newer than your `, el('b', B.label(b)), closes ? ` · closes ${closes} open notice${closes === 1 ? '' : 's'}` : ' · closes no open notice');
        } else li.append('Older than your ', el('b', B.label(b)));
        ul.append(li);
      }
      box.append(ul);
    }

    if (notices) {
      const st = B.statusFor(r, notices);
      const here = st.filter(x => x.here), bad = st.filter(x => x.status === 'open');
      if (here.length) {
        box.append(el('h3', `Security notices fixed here (${here.length})`));
        const ul = el('ul'); for (const x of here.slice(0, 6)) { const li = el('li'); li.append(B.severity(x.notice), ' ', `${x.notice.id} ${x.notice.title}`); ul.append(li); } box.append(ul);
      }
      if (bad.length) {
        box.append(el('h3', `Still open on this build (${bad.length})`));
        const ul = el('ul'); for (const x of bad.slice(0, 6)) { const li = el('li'); li.append(B.severity(x.notice), ' ', `${x.notice.id} ${x.notice.title}`); ul.append(li); } box.append(ul);
      }
    }

    const feat = featuredById.get(r.id);
    const hl = feat ? feat.slides.map(x => ({k:x.area, b:x.title, t:x.what})) : (r.lesserHighlights || []).slice(0, 5).map(x => ({k:x.area, b:x.text}));
    if (hl.length) {
      box.append(el('h3', feat ? 'Highlights' : 'From the changelog'));
      for (const h of hl.slice(0, 6)) { const d = el('div', '', 'hl'); d.append(el('span', h.k || '', 'k'), el('b', h.b)); if (h.t) d.append(el('span', h.t, 'muted')); box.append(d); }
    }
  }

  const tbody = $('relTable').tBodies[0];
  const pick = tr => { selected = B.byId.get(tr.dataset.id); for (const x of tbody.querySelectorAll('tr.sel')) x.classList.remove('sel'); tr.classList.add('sel'); panel(); history.replaceState(null, '', (() => { const u = new URL(location.href); u.searchParams.set('id', selected.id); return u; })()); if (innerWidth < 1100) $('relPanel').scrollIntoView({behavior:'smooth'}); };
  tbody.addEventListener('click', e => { const tr = e.target.closest('tr[data-id]'); if (tr) pick(tr); });
  tbody.addEventListener('keydown', e => { const tr = e.target.closest('tr[data-id]'); if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(tr); } });
  for (const x of [f.product, f.kind, f.year, f.mine]) x.addEventListener('change', render);
  f.q.addEventListener('input', render);
  addEventListener('igel-tracked', render);
  render();
  if (selected) document.querySelector('tr.sel')?.scrollIntoView({block:'center'});

  try {
    const [idx, adv] = await Promise.all([B.load('issues'), B.load('advisories')]);
    fixes = new Map(); known = new Map();
    for (const i of idx.issues) for (const id of i.releases) { const m = i.kind === 'fixed' ? fixes : known; m.set(id, (m.get(id) || 0) + 1); }
    notices = adv;
    for (const r of B.all) {
      const st = B.statusFor(r, adv);
      open.set(r.id, {open:st.filter(x => x.status === 'open').length, unnamed:st.filter(x => x.status === 'unnamed').length});
    }
    render();
  } catch (e) { $('relCount').textContent += ` · counts unavailable: ${e.message}`; }
})();
