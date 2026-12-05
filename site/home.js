(function () {
const {releases, featured, generated, latest, support} = window.IGEL;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const NAME = {os:'IGEL OS', ums:'UMS'};
const areaIcon = area => /security|boot|certific|smartcard|login|sso/i.test(area) ? '🔐'
  : /wifi|bluetooth|network|proxy/i.test(area) ? '📶' : /cloud|icg/i.test(area) ? '☁️'
  : /audio/i.test(area) ? '🔊' : /power/i.test(area) ? '🔋' : /install|app management/i.test(area) ? '📦'
  : /automation|config|admin/i.test(area) ? '⚙️' : /accessibility/i.test(area) ? '♿' : '🖥️';
const fmt = d => new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
let filter = 'all', cur = featured[0], idx = 0;
const STATUS = {current:'Current', lts:'LTS', maintained:'Maintained', superseded:'Superseded', supported:'Supported', ending:'Ending', ended:'Ended'};
const pill = s => `<span class="pill ${s}" title="Support status (derived, see Support page)">${STATUS[s]}</span>`;
const lineOf = r => support.lines.find(L => L.product===r.product && L.line===r.version.split('.').slice(0,2).map(Number).join('.'));

/* ---------- end-of-support alerts: generations whose end of maintenance is within a year either way ---------- */
function renderAlerts(){
  const dd = d => Math.round((Date.parse(d)-Date.parse(support.asOf))/864e5);
  const hits = support.generations.filter(g => g.end && (filter==='all' || g.product===filter) && Math.abs(dd(g.end)) < 365);
  $('eosAlerts').innerHTML = hits.map(g => `<a class="eos-alert ${g.status}" href="support.html#${g.product}">${g.status==='ended'?'⛔':'⏳'} <b>${esc(g.name)}</b> ${
    g.status==='ended' ? `maintenance ended ${fmt(g.end)} (${-dd(g.end)} days ago)` : `maintenance ends ${fmt(g.end)} (in ${dd(g.end)} days)`} <span>Support dates →</span></a>`).join('');
}
$('gen').textContent = generated;

/* ---------- latest strip ---------- */
const byId = Object.fromEntries(releases.map(r => [r.id, r]));
const KIND = {major:'feature release', patch:'maintenance', hotfix:'hotfix build'};
function renderLatest(){
  const cards = [['os','IGEL OS'],['osLts','IGEL OS LTS'],['ums','UMS']]
    .filter(([k]) => latest[k] && (filter==='all' || k.startsWith(filter)));
  $('latest').innerHTML = cards.map(([k,title]) => {
    const r = byId[latest[k]], p = r.product;
    const feat = featured.find(f => f.product===p && r.version.startsWith(f.version.split('.').slice(0,2).join('.')+'.'));
    const href = featured.some(f => f.id===r.id) ? `#${r.id}` : r.url;
    return `<a class="lcard ${p}" href="${esc(href)}"${href.startsWith('#')?'':' target="_blank" rel="noopener"'}>
      <span class="badge latest">${k==='osLts'?'LATEST LTS':'LATEST'}</span>
      <small>${title}</small><b>${esc(r.label)}</b>
      <span class="meta">${fmt(r.date)} · ${KIND[r.kind]}</span>
      ${k==='osLts' && lineOf(r).eos ? `<span class="meta">LTS est. end ${fmt(lineOf(r).eos)}</span>` : ''}
      ${feat && feat.id!==r.id ? `<span class="meta">highlights: ${NAME[p]} ${feat.version}</span>` : ''}
    </a>`;
  }).join('');
}

/* ---------- featured groups ---------- */
function renderGroups(){
  const prods = ['os','ums'].filter(p => filter==='all' || filter===p);
  $('groups').className = 'groups' + (prods.length===1 ? ' single' : '');
  $('groups').innerHTML = prods.map(p => {
    const list = featured.filter(f => f.product===p);
    const total = releases.filter(r => r.product===p && r.kind!=='hotfix').length;
    return `<div class="grp ${p}"><h3>${p==='os'?'IGEL OS 12':'UMS 12'} <small>${list.length} featured · ${total} releases · <a href="timeline.html#${p}">timeline →</a></small></h3><div class="row">${
      list.map(f => `<button class="rel${f.id===cur.id?' active':''}" data-id="${f.id}"><b>${NAME[p]} ${f.version}</b><small>${fmt(f.date)}</small><div class="n">${f.slides.length} headlines ${pill(lineOf(f).status)}</div></button>`).join('')
    }</div></div>`;
  }).join('');
}
$('groups').addEventListener('click', e => {
  const b = e.target.closest('.rel'); if (b) select(featured.find(f => f.id===b.dataset.id));
});

/* ---------- deck ---------- */
const hl = code => code.split('\n').map(l => /^\s*#/.test(l) ? `<span class="c">${esc(l)}</span>` : esc(l)).join('\n');
function select(f, slide){
  cur = f; idx = 0;
  $('deck').className = 'deck ' + f.product;
  $('relTitle').innerHTML = `<span class="tag ${f.product}">${f.product.toUpperCase()}</span>${NAME[f.product]} ${f.version}`;
  const L = lineOf(f);
  $('relDate').innerHTML = 'Released ' + fmt(f.date) + ' ' + pill(L.status);
  $('supportBox').innerHTML = `<p style="margin:0 0 6px">${NAME[f.product]} ${L.line} line ${pill(L.status)}</p>
    <p style="margin:0 0 6px;color:var(--muted)">${esc(L.note)}</p>
    <p style="margin:0 0 6px">Latest build in this line: <b>${esc(L.latestBuild)}</b> (${fmt(L.last)})${L.eos ? `<br>Estimated end: <b>${fmt(L.eos)}</b>` : ''}</p>
    <a href="support.html#${f.product}">All support dates →</a>`;
  const N = f.slides.length + 1;
  $('slides').innerHTML = `<article class="slide overview" data-i="0">
    <div class="kicker">Headlines · 1/${N}</div>
    <h3>${NAME[f.product]} ${f.version} at a glance</h3>
    <ol class="heads">${f.slides.map((s,i) => `<li><button data-go="${i+1}"><span class="area">${esc(s.area)}</span><b><span aria-hidden="true">${areaIcon(s.area)}</span> ${esc(s.title)}</b><span class="why1">${esc(s.why.split(/(?<=\.)\s/)[0])}</span></button></li>`).join('')}</ol>
    <div class="src">Use → or pick a headline to dive in.</div>
  </article>` + f.slides.map((s,i) => `<article class="slide" data-i="${i+1}" data-s="${i}">
    <div class="kicker">${esc(s.area)} · ${i+2}/${N}</div>
    <h3><span aria-hidden="true">${areaIcon(s.area)}</span> ${esc(s.title)}</h3><div class="what">${esc(s.what)}</div>
    <div class="why"><b>Why it matters.</b> ${esc(s.why)}</div>
    <div class="tabs">${s.enable.map((e,j) => `<button class="tab${j?'':' on'}" data-j="${j}">${esc(e.label)}</button>`).join('')}</div>
    <div class="code"><button class="copy">Copy</button><pre>${hl(s.enable[0].code)}</pre>${s.note?`<div class="note">${esc(s.note)}</div>`:''}</div>
  </article>`).join('');
  $('dots').innerHTML = Array.from({length:N}, (_,i) => `<button class="dot" data-i="${i}" aria-label="${i?'Slide '+(i+1):'Headlines'}"></button>`).join('');
  $('tidbits').innerHTML = f.tidbits.map(([e,h]) => `<div class="tidbit"><span class="em">${e}</span>${h}</div>`).join('');
  $('stack').innerHTML = f.stack.map(s => `<span>${esc(s)}</span>`).join('');
  $('source').innerHTML = `<a href="${esc(byId[f.id].url)}" target="_blank" rel="noopener">${esc(f.sourceLabel)} ↗</a><br><a href="issues.html?release=${encodeURIComponent(f.id)}">Known issues and fixes for this release</a>`;
  renderGroups(); go(slide || 0);
}
function go(i){
  const n = cur.slides.length + 1; idx = (i+n)%n;
  document.querySelectorAll('.slide').forEach(s => s.classList.toggle('on', +s.dataset.i===idx));
  document.querySelectorAll('.dot').forEach(d => d.classList.toggle('on', +d.dataset.i===idx));
  $('progress').style.width = ((idx+1)/n*100)+'%';
  history.replaceState(null, '', '#'+cur.id+(idx ? '/'+idx : ''));
}
$('slides').addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) return go(+g.dataset.go);
  const slide = e.target.closest('.slide'); if (!slide || !slide.dataset.s) return;
  const s = cur.slides[+slide.dataset.s];
  if (e.target.classList.contains('tab')) {
    slide.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x===e.target));
    slide.querySelector('pre').innerHTML = hl(s.enable[+e.target.dataset.j].code);
  } else if (e.target.classList.contains('copy')) {
    navigator.clipboard.writeText(slide.querySelector('pre').textContent);
    e.target.textContent = 'Copied ✓'; setTimeout(() => e.target.textContent = 'Copy', 1200);
  }
});
$('dots').addEventListener('click', e => { if (e.target.dataset.i) go(+e.target.dataset.i); });
$('prev').onclick = () => go(idx-1); $('next').onclick = () => go(idx+1);
document.addEventListener('keydown', e => {
  if (document.body.classList.contains('searching') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (e.key==='ArrowLeft') go(idx-1); if (e.key==='ArrowRight') go(idx+1);
});

$('filters').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  filter = b.dataset.f;
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c===b));
  renderLatest(); renderAlerts();
  if (filter!=='all' && cur.product!==filter) return select(featured.find(f => f.product===filter));
  renderGroups();
});

// Deep links: #<release-id> or #<release-id>/<slide>
function fromHash(){
  const [id, n] = decodeURIComponent(location.hash.slice(1)).split('/');
  const f = featured.find(x => x.id === id);
  if (f && (f !== cur || +n !== idx || !$('slides').innerHTML)) select(f, +n || 0);
  return !!f;
}
window.addEventListener('hashchange', fromHash);
renderLatest(); renderAlerts();
if (!fromHash()) select(featured[0]);
})();
