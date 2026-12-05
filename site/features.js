(() => {
  const {featured} = window.IGEL;
  const names = {all: 'All products', os: 'IGEL OS', ums: 'UMS', icg: 'IGEL Cloud Gateway'};
  const productIcons = {all:'🌐', os:'🖥️', ums:'🗂️', icg:'☁️'};
  const themes = [
    ['platform','Platform & compatibility','🧱',/supported environment|platform|installer|postgresql/i],
    ['resilience','Recovery & continuity','🛟',/emergency mode|bc&dr|disaster recovery/i],
    ['network','Networking & connectivity','📶',/network|wifi|bluetooth|app proxy/i],
    ['security','Security & identity','🔐',/security|smartcard|secure boot|login|certificat|cloud idp|permission|password|encrypt/i],
    ['desktop','Desktop & peripherals','🖥️',/audio|accessibility|desktop|power/i],
    ['apps','Apps & updates','📦',/app management|app portal|update on shutdown|containers|hypervisor/i],
    ['management','Management & automation','⚙️',/.*/]
  ];
  const themeOf = s => themes.find(t => t[3].test(`${s.area} ${s.title}`));
  function icon(symbol) {
    const span = document.createElement('span');
    span.setAttribute('aria-hidden', 'true');
    span.textContent = symbol;
    return span;
  }
  const params = new URLSearchParams(location.search);
  const product = ['os','ums','icg'].includes(params.get('product')) ? params.get('product') : 'all';
  const decks = featured.filter(f => product === 'all' || f.product === product)
    .sort((a,b) => b.date.localeCompare(a.date));
  const requested = new Set(params.getAll('release'));
  const selectedDecks = decks.filter(f => requested.has(f.id));
  const ids = selectedDecks.map(f => f.id);
  const visible = ids.length ? selectedDecks : decks;
  const theme = themes.find(t => t[0] === params.get('theme'))?.[0] || '';
  const name = f => `${names[f.product]} ${f.version}`;
  document.getElementById('rundown').textContent = ids.length === 1 ? `${name(selectedDecks[0])} feature rundown` :
    ids.length > 1 ? 'Selected releases' :
    product === 'all' ? 'All features' : `${names[product]} 12 feature rundown`;
  function filterLink(parent, symbol, text, p, releaseIds, topic, selected) {
    const query = new URLSearchParams();
    if (p !== 'all') query.set('product', p);
    for (const id of releaseIds) query.append('release', id);
    if (topic) query.set('theme', topic);
    const a = document.createElement('a');
    a.href = 'features.html' + (query.size ? '?' + query : '');
    a.className = selected ? 'chip active' : 'chip';
    if (selected) a.setAttribute('aria-current', 'true');
    a.append(icon(symbol), ` ${text}`);
    parent.append(a);
    return a;
  }
  const products = document.getElementById('products'), versions = document.getElementById('versions'), topics = document.getElementById('themes');
  for (const [p,label] of Object.entries(names)) {
    const a = filterLink(products, productIcons[p], label, p, [], theme, p === product);
    if (p !== 'all') a.classList.add(`product-${p}`);
  }
  filterLink(versions, '🗓️', 'All versions', product, [], theme, !ids.length);
  const recent = new Set(decks.slice(0,5).map(f => f.id));
  const older = [];
  for (const p of ['os','ums','icg']) {
    const available = decks.filter(f => f.product === p);
    if (!available.length) continue;
    const group = document.createElement('fieldset'), legend = document.createElement('legend'), row = document.createElement('div');
    group.className = `product-${p}`;
    legend.textContent = names[p];
    row.className = 'filters';
    row.id = `version-choices-${p}`;
    for (const f of available) {
      const selected = ids.includes(f.id);
      const a = filterLink(row, selected ? '✓' : '🏷️', f.version, product, selected ? ids.filter(id => id !== f.id) : [...ids,f.id], theme, selected);
      if (!selected && !recent.has(f.id)) older.push(a);
    }
    group.append(legend,row); versions.append(group);
  }
  if (older.length) {
    const toggle = document.createElement('button');
    toggle.type = 'button'; toggle.className = 'chip';
    toggle.setAttribute('aria-controls', [...versions.querySelectorAll('.filters')].map(el => el.id).join(' '));
    function setExpanded(expanded) {
      for (const a of older) a.hidden = !expanded;
      for (const group of versions.querySelectorAll('fieldset')) group.hidden = !group.querySelector('a:not([hidden])');
      toggle.setAttribute('aria-expanded', expanded);
      toggle.textContent = expanded ? 'Hide older releases' : `Show older releases (${older.length})`;
    }
    toggle.onclick = () => setExpanded(toggle.getAttribute('aria-expanded') !== 'true');
    versions.append(toggle); setExpanded(false);
  }
  filterLink(topics, '✨', 'All themes', product, ids, '', !theme);
  for (const [key,label,symbol] of themes) {
    if (key === theme || visible.some(f => f.slides.some(s => themeOf(s)[0] === key)))
      filterLink(topics, symbol, label, product, ids, key, theme === key);
  }
  let count = 0, releaseCount = 0;
  const dialog = document.getElementById('featureDetail');
  function openFeature(f, s, i, label) {
    const meta = document.getElementById('featureRelease');
    meta.replaceChildren();
    function field(title, ...items) {
      const group = document.createElement('div'), key = document.createElement('dt'), value = document.createElement('dd');
      key.textContent = title; value.append(...items); group.append(key,value); meta.append(group);
    }
    const release = id => window.IGEL.releases.find(r => r.id === id) || window.IGEL.cloudReleases.find(r => r.id === id);
    const first = release(f.id);
    const changes = (s.history || []).map(h => ({...h, r:release(h.release)})).sort((a,b) => a.r.date.localeCompare(b.r.date));
    function versionBox(r, change) {
      const a = document.createElement('a');
      a.className = `build-badge product-${r.product}`; a.href = r.url;
      a.target = '_blank'; a.rel = 'noopener';
      a.textContent = `${change ? change + ': ' : ''}${name(r)}`;
      return a;
    }
    field('Documented versions', versionBox(first), ...changes.map(h => versionBox(h.r,h.change)));
    field('First seen in release notes', first.date);
    if (changes.length) field('Latest documented change', changes.at(-1).r.date);
    field('Theme', icon(themeOf(s)[2]), ` ${label}`);
    if (s.area.toLowerCase() !== label.toLowerCase()) field('Topic', s.area);
    document.getElementById('featureTitle').textContent = s.title;
    const body = document.getElementById('featureBody');
    body.replaceChildren();
    function section(title, text, tag = 'p') {
      const h = document.createElement('h3'), content = document.createElement(tag);
      h.textContent = title; content.textContent = text;
      body.append(h, content);
    }
    section('What changed', s.what);
    section('Why it matters', s.why);
    for (const e of s.enable) {
      const guide = window.IGELSnippets.menuGuide(e);
      if (guide) {
        const h = document.createElement('h3');
        h.textContent = e.label;
        body.append(h, guide);
      } else section(e.label, e.code, 'pre');
    }
    if (s.note) section('Release note caveat', s.note);
    function link(text, href) {
      const a = document.createElement('a'); a.textContent = text; a.href = href;
      if (a.origin !== location.origin) { a.target = '_blank'; a.rel = 'noopener'; }
      body.append(a);
    }
    for (const h of changes) {
      const r = h.r;
      section(`${h.change} in ${r.name}`, h.detail);
      link('Later release notes', r.url);
    }
    body.append(document.createElement('hr'));
    link('Official release notes', first.url);
    body.append(' · '); link('Full highlight →', `index.html#${f.id}/${i+1}`);
    dialog.showModal();
  }
  dialog.addEventListener('click', e => {
    const r = dialog.getBoundingClientRect();
    if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
  });
  for (const f of visible) {
    const section = document.createElement('section'), title = document.createElement('h2');
    section.className = `feature-release ${f.product}`;
    title.textContent = name(f);
    const list = document.createElement('div');
    list.className = 'feature-badges';
    for (const [i,s] of f.slides.entries()) {
      const [key,label,symbol] = themeOf(s);
      if (theme && key !== theme) continue;
      count++;
      const badge = document.createElement('button'), heading = document.createElement('strong');
      badge.type = 'button';
      badge.setAttribute('aria-haspopup', 'dialog');
      badge.onclick = () => openFeature(f,s,i,label);
      heading.append(icon(symbol), ` ${s.title}`);
      const category = document.createElement('small');
      category.textContent = label;
      const summary = document.createElement('span');
      summary.textContent = s.what;
      badge.append(heading,category,summary); list.append(badge);
    }
    if (!list.childElementCount) continue;
    releaseCount++;
    section.append(title,list);
    document.getElementById('featureList').append(section);
  }
  document.getElementById('featureCount').textContent = count ?
    `${count} highlight${count === 1 ? '' : 's'} across ${releaseCount} featured release${releaseCount === 1 ? '' : 's'}` :
    'No highlights match this combination. Choose All themes or another version.';
})();
