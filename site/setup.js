// Setup wizard: what you run, which builds, how to hear about changes, and keeping your setup.
// Everything stays in this browser; nothing is sent anywhere.
(() => {
  const B = window.IGELBuilds, {el} = B;
  const DONE = 'igel-knowledge.setupDone';
  const BLURB = {
    os: 'Stable releases for endpoints.',
    lts: 'Long-term support line with fewer, slower changes.',
    ums: 'Universal Management Suite, the management server.',
    icg: 'Connects endpoints outside the network to UMS.',
    imh: 'App for running IGEL OS on a hypervisor.',
    imc: 'App for running containers on IGEL OS.',
    dualboot: 'IGEL OS next to Windows on one device.',
  };
  const CHANNELS = {
    email: ['Email', 'name@example.com'], sms: ['SMS', '+44 7700 900123'], whatsapp: ['WhatsApp', '+44 7700 900123'],
    teams: ['Microsoft Teams', 'Teams workflow URL'], slack: ['Slack', 'Slack webhook URL'], discord: ['Discord', 'Discord webhook URL'],
    telegram: ['Telegram', 'Chat ID'], ntfy: ['ntfy push', 'Topic name'], pushover: ['Pushover', 'User key'], webhook: ['Webhook (ITSM, SIEM)', 'https://…'],
  };

  let dlg, step = 0, chosen = new Set(), picks = {}, alert = {events:['release', 'app', 'isn'], sev:'high', channel:'email', to:''};
  const STEPS = ['Welcome', 'Products', 'Builds', 'Alerts', 'Keep it', 'Done'];

  function initial(prefill) {
    const list = prefill || B.tracked();
    chosen = new Set(list.map(B.trackOf));
    picks = {};
    for (const b of list) (picks[B.trackOf(b)] ||= []).push(b.id);
  }

  function open(at = 0, prefill) {
    if (!dlg) build();
    initial(prefill);
    step = at;
    draw();
    if (!dlg.open) dlg.showModal();
  }

  function build() {
    dlg = el('dialog', '', 'wizard'); dlg.setAttribute('aria-labelledby', 'wzTitle');
    dlg.addEventListener('cancel', finish);
    document.body.append(dlg);
  }

  function finish() {
    try { localStorage.setItem(DONE, '1'); } catch {}
    dlg.close();
    if (location.hash === '#setup') history.replaceState(null, '', location.pathname + location.search);
  }

  function save() {
    const ids = [...chosen].flatMap(t => (picks[t] || []).filter(Boolean));
    B.setTracked(ids.map(id => B.byId.get(id)).filter(Boolean));
  }

  function nav(back, nextText, onNext, skip) {
    const bar = el('div', '', 'wz-nav');
    if (back) { const b = el('button', 'Back', 'btn'); b.type = 'button'; b.onclick = () => { step--; draw(); }; bar.append(b); }
    if (skip) { const s = el('button', skip, 'btn ghost'); s.type = 'button'; s.onclick = () => { step++; draw(); }; bar.append(s); }
    const n = el('button', nextText, 'btn primary'); n.type = 'button'; n.onclick = onNext || (() => { step++; draw(); });
    bar.append(n);
    return bar;
  }

  function draw() {
    dlg.replaceChildren();
    const top = el('div', '', 'wz-top');
    const steps = el('ol', '', 'wz-steps');
    STEPS.forEach((s, i) => steps.append(el('li', s, i === step ? 'on' : i < step ? 'done' : '')));
    const close = el('button', 'Close', 'btn sm'); close.type = 'button'; close.onclick = finish;
    top.append(steps, close);
    const body = el('div', '', 'wz-body');
    dlg.append(top, body);
    [welcome, products, builds, alerts, keep, done][step](body);
    body.querySelector('input, select, button.primary')?.focus();
  }

  function welcome(body) {
    body.append(el('h2', 'Set up your IGEL estate', '', ), el('p', 'Tell the site which IGEL products and builds you run. It then shows, for each build, which security notices are still open, what an upgrade fixes, and what changed since your last visit.'));
    const ul = el('ul', '', 'wz-areas');
    for (const [h, t] of [['My estate', 'Your builds, what is open on them, and what to upgrade to.'], ['Releases', 'Every build with its fixes, known issues and upgrade notes.'],
      ['Security', 'IGEL Security Notices checked against your builds.'], ['Issues', 'Search known issues and fixes across all release notes.']]) {
      const li = el('li'); li.append(el('b', h), el('span', t)); ul.append(li);
    }
    body.append(ul, el('p', 'Your choices are stored in this browser only. Nothing is sent to a server. It takes about a minute.', 'muted'));
    body.append(nav(false, 'Start', null));
    const later = el('button', 'Not now', 'btn ghost'); later.type = 'button'; later.onclick = finish;
    body.lastChild.prepend(later);
  }

  function products(body) {
    body.append(el('h2', 'Which IGEL products do you run?', '', ), el('p', 'Choose all that apply. You pick the exact builds next.', 'muted'));
    const grid = el('div', '', 'wz-choices');
    for (const t of B.TRACKS) {
      if (!B.onTrack(t).length) continue;
      const lab = el('label', '', 'wz-choice');
      const cb = el('input'); cb.type = 'checkbox'; cb.checked = chosen.has(t);
      cb.onchange = () => { cb.checked ? chosen.add(t) : chosen.delete(t); };
      const txt = el('span'); txt.append(el('b', B.NAME[t]), el('span', BLURB[t], 'muted'));
      lab.append(cb, B.tileIcon(t), txt);
      grid.append(lab);
    }
    body.append(grid, nav(true, 'Next', () => {
      if (!chosen.size) { body.querySelector('.wz-err')?.remove(); body.insertBefore(el('p', 'Choose at least one product, or close the setup.', 'wz-err'), body.lastChild); return; }
      step++; draw();
    }));
  }

  function builds(body) {
    body.append(el('h2', 'Which builds are installed?', '', ), el('p', 'Pick the build most of your devices run. If you run several builds of a product, add each one.', 'muted'));
    for (const t of B.TRACKS.filter(x => chosen.has(x))) {
      const sec = el('section', '', 'wz-track');
      const h = el('h3'); h.append(B.tileIcon(t), B.NAME[t]); sec.append(h);
      const list = picks[t] ||= [''];
      if (!list.length) list.push('');
      list.forEach((id, i) => {
        const row = el('div', '', 'wz-row');
        const sel = el('select'); sel.setAttribute('aria-label', `${B.NAME[t]} build ${i + 1}`);
        sel.append(new Option('Choose a build…', ''));
        for (const x of B.onTrack(t).slice().sort((a, b) => B.cmp(b, a))) {
          const latest = B.latestOn(t) === x;
          sel.append(new Option(`${B.label(x)}${x.date ? ', ' + x.date : ''}${latest ? ' (latest)' : ''}`, x.id, false, x.id === id));
        }
        sel.onchange = () => { list[i] = sel.value; };
        row.append(sel);
        if (list.length > 1) { const rm = el('button', 'Remove', 'btn sm ghost'); rm.type = 'button'; rm.onclick = () => { list.splice(i, 1); draw(); }; row.append(rm); }
        sec.append(row);
      });
      const add = el('button', `Add another ${B.NAME[t]} build`, 'btn sm ghost'); add.type = 'button';
      add.onclick = () => { list.push(''); draw(); };
      sec.append(add);
      body.append(sec);
    }
    body.append(nav(true, 'Save and continue', () => {
      if (![...chosen].some(t => (picks[t] || []).some(Boolean))) { body.querySelector('.wz-err')?.remove(); body.insertBefore(el('p', 'Choose at least one build.', 'wz-err'), body.lastChild); return; }
      save(); step++; draw();
    }));
  }

  function copyBtn(text) {
    const b = el('button', 'Copy', 'btn sm'); b.type = 'button';
    b.onclick = async () => { try { await navigator.clipboard.writeText(typeof text === 'function' ? text() : text); b.textContent = 'Copied'; setTimeout(() => (b.textContent = 'Copy'), 1500); } catch { b.textContent = 'Copy failed'; } };
    return b;
  }
  function download(name, type, text) {
    const a = el('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function ics() {
    const {support} = window.IGEL, mine = B.tracked();
    const events = new Map();
    for (const b of mine) {
      const L = support.lines.find(l => l.product === b.product && l.line === b.support?.line);
      const end = b.support?.eos || L?.eos;
      if (end) events.set(`${b.product}-${b.support.line}`, {date:end, title:`${B.NAME[B.trackOf(b)]} ${b.support.line}: estimated end of support`});
    }
    for (const g of support.generations) if (g.end && mine.some(b => b.product === g.product)) events.set(g.name, {date:g.end, title:`${g.name}: end of maintenance`});
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//IGEL Knowledge//Lifecycle//EN', 'CALSCALE:GREGORIAN'];
    for (const [k, e] of events) {
      const d = e.date.replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:${k}-${d}@igel-knowledge`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${e.title}`,
        'DESCRIPTION:From IGEL\'s published lifecycle. Check the IGEL Product Lifecycle page for changes.', 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    return {count:events.size, text:lines.join('\r\n')};
  }

  function alerts(body) {
    body.append(el('h2', 'How do you want to hear about changes?', '', ), el('p', 'Pick any. You can come back to this later.', 'muted'));
    const base = window.IGEL.base || location.origin + '/';

    const visit = el('section', '', 'wz-opt');
    visit.append(el('h3', 'When you come back'), el('p', 'My estate lists new builds and notices since your last visit. This is always on.', 'muted'));

    const feed = el('section', '', 'wz-opt');
    feed.append(el('h3', 'Feed reader'), el('p', 'Every new build, in RSS or JSON Feed format. Works with Outlook, Feedly and most chat tools.', 'muted'));
    for (const [label, path] of [['RSS', 'feed.xml'], ['JSON Feed', 'feed.json']]) {
      const row = el('div', '', 'wz-row'), u = new URL(path, location.href).href;
      row.append(el('code', u), copyBtn(u)); feed.append(row);
    }

    const cal = el('section', '', 'wz-opt');
    const c = ics();
    cal.append(el('h3', 'Calendar'), el('p', c.count ? `Add ${c.count} end-of-support date${c.count === 1 ? '' : 's'} for the lines you run to your calendar.` : 'None of your builds has a published end-of-support date yet.', 'muted'));
    if (c.count) { const b = el('button', 'Download calendar file (.ics)', 'btn'); b.type = 'button'; b.onclick = () => download('igel-lifecycle.ics', 'text/calendar', ics().text); cal.append(b); }

    const push = el('section', '', 'wz-opt');
    push.append(el('h3', 'Email, SMS, WhatsApp, Teams, Slack and more'),
      el('p', 'Alerts are sent by the notification service that whoever runs this site has set up. Choose what you want, then send the request below to them. Your contact details stay in this browser until you share them.', 'muted'));
    const form = el('div', '', 'wz-form');
    const evs = el('fieldset'); evs.append(el('legend', 'Tell me about'));
    for (const [k, t] of [['release', 'New builds of my products'], ['app', 'New app builds (Hypervisor, Containers, Dual Boot)'], ['isn', 'New security notices'], ['isn-update', 'Updated security notices']]) {
      const l = el('label'), cb = el('input'); cb.type = 'checkbox'; cb.checked = alert.events.includes(k);
      cb.onchange = () => { alert.events = cb.checked ? [...alert.events, k] : alert.events.filter(x => x !== k); out(); };
      l.append(cb, t); evs.append(l);
    }
    const sev = el('select'); for (const [v, t] of [['', 'Any severity'], ['medium', 'Medium and above'], ['high', 'High and above'], ['critical', 'Critical only']]) sev.append(new Option(t, v, false, v === alert.sev));
    sev.onchange = () => { alert.sev = sev.value; out(); };
    const ch = el('select'); for (const [k, [t]] of Object.entries(CHANNELS)) ch.append(new Option(t, k, false, k === alert.channel));
    const to = el('input'); to.type = 'text'; to.value = alert.to; to.placeholder = CHANNELS[alert.channel][1];
    ch.onchange = () => { alert.channel = ch.value; to.placeholder = CHANNELS[ch.value][1]; out(); };
    to.oninput = () => { alert.to = to.value; out(); };
    const lab = (t, x) => { const l = el('label', '', 'wz-field'); l.append(el('span', t), x); return l; };
    form.append(evs, lab('Security notices', sev), lab('Send to', ch), lab('Address', to));
    const pre = el('pre', '', 'wz-snippet');
    const products = () => [...new Set(B.tracked().map(B.trackOf))];
    const snippet = () => JSON.stringify({
      name: `${alert.to || 'me'}: IGEL alerts`,
      filter: {events: alert.events, products: products(), ...(alert.sev ? {minSeverity: alert.sev} : {})},
      channel: {type: alert.channel, to: alert.to || CHANNELS[alert.channel][1]},
    }, null, 2);
    function out() { pre.textContent = snippet(); }
    out();
    const row = el('div', '', 'wz-row'); row.append(el('span', 'Request for the site administrator', 'muted'), copyBtn(snippet));
    push.append(form, row, pre);

    body.append(visit, feed, cal, push, nav(true, 'Next', null));
  }

  function keep(body) {
    body.append(el('h2', 'Keep your setup', '', ), el('p', 'Your setup lives in this browser. Save it, or move it to another browser or a colleague.', 'muted'));
    const ids = B.tracked().map(b => b.id);
    const share = new URL('index.html', location.href); share.search = `builds=${ids.map(encodeURIComponent).join(',')}`; share.hash = 'setup';

    const s1 = el('section', '', 'wz-opt');
    s1.append(el('h3', 'Share a link'), el('p', 'Opening this link starts the setup with your builds already chosen.', 'muted'));
    const r1 = el('div', '', 'wz-row'); r1.append(el('code', share.href), copyBtn(share.href)); s1.append(r1);

    const s2 = el('section', '', 'wz-opt');
    s2.append(el('h3', 'Save to a file'), el('p', 'A small JSON file you can import later.', 'muted'));
    const ex = el('button', 'Download setup file', 'btn'); ex.type = 'button';
    ex.onclick = () => download('igel-estate.json', 'application/json', JSON.stringify({builds:ids, exported:new Date().toISOString()}, null, 2) + '\n');
    const imp = el('label', '', 'btn'); const file = el('input'); file.type = 'file'; file.accept = 'application/json,.json'; file.hidden = true;
    imp.append('Import a setup file', file);
    const msg = el('p', '', 'muted');
    file.onchange = async () => {
      try {
        const data = JSON.parse(await file.files[0].text());
        const list = (data.builds || []).map(id => B.byId.get(id)).filter(Boolean);
        if (!list.length) throw Error('no known builds in the file');
        B.setTracked(list); initial(list); msg.textContent = `Imported ${list.length} build${list.length === 1 ? '' : 's'}.`;
      } catch (e) { msg.textContent = `Could not import: ${e.message}.`; }
    };
    const r2 = el('div', '', 'wz-row'); r2.append(ex, imp); s2.append(r2, msg);
    body.append(s1, s2, nav(true, 'Finish', null));
  }

  async function done(body) {
    const list = B.tracked();
    body.append(el('h2', 'You are set up'));
    const p = el('p', `Tracking ${list.length} build${list.length === 1 ? '' : 's'}: ${list.map(B.fullLabel).join(', ')}.`);
    body.append(p);
    try {
      const notices = await B.load('advisories');
      const open = list.reduce((n, b) => n + B.summary(b, notices).open.length, 0);
      p.append(open ? ` ${open} security notice${open === 1 ? ' is' : 's are'} open on them.` : ' No security notice is open on them.');
    } catch {}
    const ul = el('ul', '', 'wz-areas');
    for (const [h, t, href] of [['My estate', 'Each build, what is open, what to upgrade to.', 'index.html'], ['Releases', 'Filter to products you track; open any build.', 'releases.html?mine=1'],
      ['Security', 'Every notice, with a column per build.', 'advisories.html'], ['Issues', 'Search symptoms and fixes.', 'issues.html']]) {
      const li = el('li'), a = el('a', h); a.href = href; a.onclick = finish; li.append(a, el('span', t)); ul.append(li);
    }
    body.append(ul, el('p', 'Press / on any page to search builds, issues and notices. Change your setup any time from My estate.', 'muted'));
    const bar = el('div', '', 'wz-nav'); const b = el('button', 'Go to My estate', 'btn primary'); b.type = 'button'; b.onclick = finish; bar.append(b);
    body.append(bar);
  }

  window.IGELSetup = {open};
  // index.html#setup or ?builds=a,b (a shared link) opens the wizard; a first visit offers it once.
  const shared = new URLSearchParams(location.search).get('builds');
  if (shared) {
    const list = shared.split(',').map(id => B.byId.get(id)).filter(Boolean);
    if (list.length) { open(2, [...new Set([...B.tracked(), ...list])]); return; }
  }
  addEventListener('hashchange', () => { if (location.hash === '#setup') open(B.tracked().length ? 1 : 0); });
  let seen = false; try { seen = !!localStorage.getItem(DONE); } catch {}
  if (location.hash === '#setup') open(B.tracked().length ? 1 : 0);
  else if (!seen && !B.tracked().length && document.getElementById('estate')) open(0);
})();
