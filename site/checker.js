(() => {
  const box = document.getElementById('check');
  if (!box || box.classList.contains('inactive-view')) return;
  const B = window.IGELBuilds, {el} = B;
  const $ = id => document.getElementById(id);
  const STORE = 'igel-knowledge.myBuild';
  const releaseLink = (x, text) => {
    const a = el('a', text || B.label(x)); a.href = `release.html?id=${encodeURIComponent(x.id)}`; return a;
  };
  const params = new URLSearchParams(location.search);
  let stored = '';
  try { stored = localStorage.getItem(STORE) || ''; } catch {}
  let build = B.byId.get(params.get('build')) || B.byId.get(stored) || null;
  let product = build ? build.product : 'os';

  const tracks = $('checkTrack'), select = $('checkBuild'), answer = $('checkAnswer');
  for (const t of B.TRACKS.filter(t => t !== 'lts')) {
    if (!B.onTrack(t).length) continue;
    const b = el('button', '', `chip product-${t}`); b.type = 'button'; b.value = t;
    const icon = el('span', B.ICON[t]); icon.setAttribute('aria-hidden', 'true');
    b.append(icon, ' ', B.NAME[t]);
    b.onclick = () => { if (product !== t) { product = t; build = null; fill(); run(true); } };
    tracks.append(b);
  }

  function fill() {
    tracks.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.value === product)));
    select.replaceChildren(new Option('Choose your installed build…', ''));
    const groups = product === 'os' ? [['os', 'Stable'], ['lts', 'LTS (long-term support)']] : [[product, '']];
    for (const [t, heading] of groups) {
      const parent = heading ? select.appendChild(Object.assign(document.createElement('optgroup'), {label: heading})) : select;
      for (const x of B.onTrack(t).slice().sort((a, b) => B.cmp(b, a))) {
        const option = new Option(`${B.label(x)}${x.date ? ' · ' + x.date : ''}`, x.id, false, x === build);
        parent.append(option);
      }
    }
  }
  select.onchange = () => { build = B.byId.get(select.value) || null; run(true); };

  function remember() {
    const url = new URL(location.href);
    if (build) url.searchParams.set('build', build.id); else url.searchParams.delete('build');
    history.replaceState(null, '', url);
    try { build ? localStorage.setItem(STORE, build.id) : localStorage.removeItem(STORE); } catch {}
    window.IGELMyBuild?.refresh();
  }

  function noticeRows(rows, target) {
    const table = el('table', '', 'rtable');
    const tr = el('tr');
    for (const h of ['Notice', 'Severity', 'Fix named', target ? `In ${B.label(target)}` : '']) if (h) tr.append(el('th', h));
    const thead = el('thead'); thead.append(tr); table.append(thead);
    const tb = el('tbody');
    for (const s of rows) {
      const row = el('tr'), n = s.notice;
      const c1 = el('td'); const a = el('a', n.title); a.href = n.url; a.target = '_blank'; a.rel = 'noopener';
      c1.append(el('strong', n.id), ' ', a);
      const c2 = el('td'); c2.append(B.severity(n));
      const c3 = el('td'); c3.append(s.fix ? B.buildChip(s.fix, build.product) : el('span', s.note, 'st-unnamed'));
      row.append(c1, c2, c3);
      if (target) {
        const t = B.noticeStatus(target, n);
        const c4 = el('td');
        c4.append(t?.status === 'fixed' ? el('span', '✓ Fixed', 'st-fixed') : el('span', t?.status === 'open' ? '✕ Still open' : 'Not named', t?.status === 'open' ? 'st-open' : 'st-unnamed'));
        row.append(c4);
      }
      tb.append(row);
    }
    table.append(tb);
    return table;
  }

  function stat(n, text, cls) {
    const s = el('div', '', `stat${cls ? ' ' + cls : ''}`);
    s.append(el('b', String(n)), el('span', text));
    return s;
  }

  let token = 0;
  async function run(chosen) {
    if (chosen) remember();
    const mine = ++token;
    if (!build) {
      answer.replaceChildren();
      answer.hidden = true;
      box.classList.remove('answered');
      return;
    }
    answer.hidden = false;
    box.classList.add('answered');
    answer.replaceChildren(el('p', 'Checking…', 'callout'));
    let idx, notices;
    try { [idx, notices] = await Promise.all([B.load('issues'), B.load('advisories')]); }
    catch (e) {
      if (mine === token) answer.replaceChildren(el('p', `Could not load data: ${e.message}. Reload to retry.`, 'callout bad'));
      return;
    }
    if (mine !== token) return;

    const track = B.trackOf(build);
    let target = B.latestOn(track);
    if (!target || B.cmp(target, build) < 0) target = build;
    const upToDate = target === build;
    const statuses = B.statusFor(build, notices);
    const open = statuses.filter(s => s.status === 'open');
    const unnamed = statuses.filter(s => s.status === 'unnamed');
    const closed = upToDate ? [] : open.filter(s => B.noticeStatus(target, s.notice)?.status === 'fixed');
    const range = B.onTrack(track).filter(x => B.cmp(x, build) > 0 && B.cmp(x, target) <= 0).sort(B.cmp);
    const rangeIds = new Set(range.map(x => x.id));
    const fixesSince = new Set(idx.issues.filter(i => i.kind === 'fixed' && i.releases.some(id => rangeIds.has(id))).map(i => i.id)).size;
    const notes = range.flatMap(x => (window.IGEL.featured.find(f => f.id === x.id)?.upgradeNotes || []).map(text => ({x, text})));
    const knownInTarget = idx.issues.filter(i => i.kind !== 'fixed' && i.releases.includes(target.id)).length;

    const out = document.createDocumentFragment();
    const verdict = el('div', '', `verdict ${open.length ? 'bad' : 'ok'}`);
    const strong = el('strong');
    if (upToDate) {
      strong.textContent = `${B.label(build)} is the latest ${B.NAME[track]} build in the catalog.`;
      verdict.append(strong);
      if (open.length) verdict.append(` ${open.length} notice${open.length === 1 ? ' names a fix' : 's name fixes'} not yet in the catalog.`);
      if (unnamed.length) verdict.append(` ${unnamed.length} newer notice${unnamed.length === 1 ? ' names' : 's name'} no fix build for this track; see below.`);
      if (!open.length && unnamed.length) verdict.className = 'verdict warn';
    } else {
      strong.textContent = open.length ? `${open.length} security notice${open.length === 1 ? ' is' : 's are'} not fixed in ${B.label(build)}.` :
        `No security notice names a fix newer than ${B.label(build)}.`;
      verdict.append(strong, ' Latest on this track: ');
      verdict.append(releaseLink(target), ` (${range.length} newer build${range.length === 1 ? '' : 's'}).`);
      if (open.length) verdict.append(` Upgrading closes ${closed.length} of ${open.length}.`);
    }
    out.append(verdict);

    const stats = el('div', '', 'stats');
    stats.append(stat(open.length, 'notices open on your build', open.length ? 'bad' : ''),
      stat(upToDate ? '–' : fixesSince, 'documented fixes since your build'),
      stat(upToDate ? '–' : notes.length, 'upgrade precautions to read'),
      stat(knownInTarget, `known issues in ${B.label(target)}`));
    out.append(stats);

    if (open.length) out.append(el('h3', 'Open on your build', 'sect'), noticeRows(open, upToDate ? null : target));
    if (unnamed.length) {
      const d = el('details', '', 'earlier');
      d.open = !open.length;
      d.append(el('summary', `Newer notices with no fix build named (${unnamed.length})`), noticeRows(unnamed));
      out.append(d);
    }
    if (notes.length) {
      out.append(el('h3', 'Read before upgrading', 'sect'));
      const ul = el('ul', '', 'panel notes');
      for (const {x, text} of notes) { const li = el('li'); li.append(releaseLink(x), ': ', text); ul.append(li); }
      out.append(ul);
    }
    const actions = el('div', '', 'ractions');
    if (!upToDate) { const a = releaseLink(target, `Open ${B.label(target)} →`); a.className = 'primary'; actions.append(a); }
    actions.append(releaseLink(build, `Your build: ${B.label(build)}`));
    if (['os', 'ums'].includes(build.product)) { const a = el('a', 'Upgrade comparison'); a.href = 'upgrades.html'; actions.append(a); }
    out.append(actions);
    out.append(el('p', 'Based on the fix builds IGEL names in its security notices and the indexed release notes. Not a device assessment.', 'callout'));
    answer.replaceChildren(out);
  }

  fill();
  run();
})();
