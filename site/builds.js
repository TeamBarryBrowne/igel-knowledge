(() => {
  const {releases, cloudReleases = [], announcedFixes = [], latest} = window.IGEL;
  const NAME = {os:'IGEL OS 12',lts:'IGEL OS 12 LTS',ums:'UMS 12',icg:'Cloud Gateway',imh:'Managed Hypervisor',imc:'Managed Containers',dualboot:'OS Dual Boot'};
  const ICON = {os:'🖥️',lts:'🖥️',ums:'🗄️',icg:'☁️',imh:'🧰',imc:'📦',dualboot:'🔁'};
  const KIND = {major:'Feature release',patch:'Maintenance release',hotfix:'Hotfix build'};
  const TRACKS = ['os','lts','ums','icg','imh','imc','dualboot'];
  const SEVERITY = {Critical:4,High:3,Medium:2,Low:1};

  // os-12.10.1-pr2 → [12,10,1,2]; ums-12.06.120 → [12,6,120]
  const parts = id => id.replace(/^[a-z]+-/,'').split(/[.-]/).map(s => parseInt(s.replace(/^pr/,''),10) || 0);
  function cmp(a,b) {
    const x = parts(a.id || a.build || a), y = parts(b.id || b.build || b);
    for (let i = 0; i < Math.max(x.length,y.length); i++) if ((x[i]||0) !== (y[i]||0)) return (x[i]||0) - (y[i]||0);
    return 0;
  }
  const all = [...releases, ...cloudReleases].sort((a,b) => (b.date || '').localeCompare(a.date || '') || cmp(b,a));
  const byId = new Map(all.map(r => [r.id, r]));
  const line = id => parts(id).slice(0,2).join('.');
  const trackOf = r => r.product==='os' && r.lts ? 'lts' : r.product;
  const label = r => r.label || r.version;
  const onTrack = track => all.filter(r => trackOf(r)===track);
  function latestOn(track) {
    const id = {os:latest.os, lts:latest.osLts, ums:latest.ums}[track];
    return id ? byId.get(id) : onTrack(track)[0];
  }

  // Where a notice stands for one build: fixed, open (a newer build is named), or unnamed (no build fix for this track).
  function noticeStatus(build, notice) {
    const track = trackOf(build);
    const product = build.product;
    if (!(notice.products || notice.tracks).includes(product)) return null;
    const named = notice.targets.filter(t => t.track===track);
    if (!named.length) {
      if ((notice.published || notice.updated || '') < (build.date || '')) return null;
      return {status:'unnamed', notice, note: notice.components.length ? `App update: ${notice.components.join(', ')}` :
        track==='lts' && notice.targets.some(t => t.track==='os') ? 'No LTS fix named' : 'No fix build named'};
    }
    if (named.some(t => t.build===build.id)) return {status:'fixed', here:true, notice};
    const sameLine = named.filter(t => line(t.build)===line(build.id)).sort(cmp);
    if (sameLine.length) {
      return cmp(build,sameLine[0]) >= 0 ? {status:'fixed', notice} : {status:'open', notice, fix:sameLine[0]};
    }
    const newer = named.filter(t => cmp(t,build) > 0).sort(cmp);
    return newer.length ? {status:'open', notice, fix:newer[0]} : {status:'fixed', notice};
  }
  const statusFor = (build, notices) => notices.map(n => noticeStatus(build,n)).filter(Boolean)
    .sort((a,b) => (SEVERITY[b.notice.severity]||0) - (SEVERITY[a.notice.severity]||0) || b.notice.id.localeCompare(a.notice.id,'en',{numeric:true}));

  const cache = {};
  function load(name) {
    cache[name] ??= fetch(`api/${name}.json`).then(r => {
      if (!r.ok) throw Error(`HTTP ${r.status}`);
      return r.json();
    }).catch(e => { delete cache[name]; throw e; });
    return cache[name];
  }

  function el(tag, text, cls) {
    const n = document.createElement(tag);
    if (text != null && text !== '') n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function buildChip(target, product) {
    const known = byId.get(target.build || target.id);
    const text = target.label || label(target);
    const chip = el(known ? 'a' : 'span', text, `bchip product-${product}${known ? '' : ' announced'}`);
    if (known) chip.href = `release.html?id=${encodeURIComponent(known.id)}`;
    else chip.title = 'Announced by IGEL, not yet in the release catalog';
    return chip;
  }
  function severity(notice) {
    const s = el('span', notice.severity ? `${notice.severity} ${notice.score.toFixed(1)}` : 'Not rated', `sev sev-${(notice.severity || 'none').toLowerCase()}`);
    return s;
  }

  window.IGELBuilds = {all, byId, NAME, ICON, KIND, TRACKS, cmp, trackOf, label, onTrack, latestOn, noticeStatus, statusFor, load, el, buildChip, severity, announcedFixes};
})();
