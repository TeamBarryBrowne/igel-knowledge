(function () {
const {releases, generated, support} = window.IGEL;
const STATUS = {current:'Current', lts:'LTS', maintained:'Maintained', superseded:'Superseded'};
const lineById = Object.fromEntries(support.lines.map(L => [L.id, L]));
const $ = id => document.getElementById(id);
const esc = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = d => new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const LABEL = {os:'IGEL OS 12', ums:'UMS 12'};
const byId = Object.fromEntries(releases.map(r => [r.id, r]));
let filter = ['os','ums'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'all';
$('gen').textContent = generated;

const t = d => Date.parse(d+'T00:00:00Z');
const lastYear = +releases.reduce((m, r) => r.date > m ? r.date : m, '').slice(0, 4);
const t0 = t('2022-10-01'), t1 = t((lastYear + 1) + '-01-01');
const pct = d => ((t(d)-t0)/(t1-t0)*100).toFixed(2)+'%';
const prods = () => ['os','ums'].filter(p => filter==='all' || filter===p);
const visible = p => releases.filter(r => r.product===p && ($('hotfix').checked || r.kind!=='hotfix'));
const supp = () => $('supp').checked;
const spill = r => supp() ? `<span class="pill ${r.support.status}" title="${esc(lineById[r.product+'-'+r.support.line].note)}">${STATUS[r.support.status]}</span>` : '';
const link = r => r.featured ? `index.html#${r.id}` : r.url;

function render(){
  $('tl').classList.toggle('supp', supp());
  $('lanes').innerHTML = prods().map(p => `<div class="tl-lane ${p}"><span class="tl-name">${LABEL[p]}</span>${
    visible(p).slice().reverse().map(r =>
      `<button class="tl-dot ${r.kind}${r.lts?' lts':''}${r.featured?' feat':''}${r.latest||r.latestLts?' latest':''}${supp()?' s-'+r.support.status:''}" style="left:${pct(r.date)}" data-id="${r.id}" aria-label="${esc(r.name)}"></button>`).join('')
  }</div>`).join('');
  let ax = '';
  for (let y=2023; y<=lastYear; y++) ax += `<span style="left:${pct(y+'-01-01')}">${y}</span>`;
  $('axis').innerHTML = ax;

  const stats = [];
  for (const p of prods()) {
    const all = releases.filter(r => r.product===p);
    const feat = all.filter(r => r.kind==='major').sort((a,b) => a.date.localeCompare(b.date));
    const gaps = feat.slice(1).map((r,i) => (t(r.date)-t(feat[i].date))/864e5);
    const avg = Math.round(gaps.reduce((a,b)=>a+b,0)/gaps.length);
    stats.push(`<div class="stat ${p}"><b>${all.length}</b><small>${LABEL[p]} releases &amp; builds</small></div>`,
               `<div class="stat ${p}"><b>~${avg} days</b><small>between ${LABEL[p]} feature releases</small></div>`,
               `<div class="stat ${p}"><b>${all[0].label}</b><small>latest ${LABEL[p]} · ${fmt(all[0].date)}</small></div>`);
  }
  $('stats').innerHTML = stats.join('');

  const years = [...new Set(releases.map(r => r.date.slice(0,4)))].sort().reverse();
  $('years').innerHTML = years.map(y => {
    const counts = prods().map(p => `${visible(p).filter(r => r.date.startsWith(y)).length} ${LABEL[p]}`).join(' · ');
    return `<section class="year"><h2>${y} <small>${counts}</small></h2><div class="cols${prods().length===1?' single':''}">${
      prods().map(p => {
        const rows = visible(p).filter(r => r.date.startsWith(y));
        return `<div class="list ${p}"><h3>${LABEL[p]}</h3>${rows.length ? rows.map(r =>
          `<div class="item ${r.kind}" id="${r.id}"><span class="d">${r.date}</span><span><span class="v">${esc(r.label)}</span>${
            r.kind==='major'?'<span class="badge major">FEATURE</span>':''}${r.lts?'<span class="badge lts">LTS</span>':''}${r.latest?'<span class="badge latest">LATEST</span>':''}${r.latestLts?'<span class="badge latest">LATEST LTS</span>':''}${spill(r)}${r.featured?'<span class="badge feat">SLIDESHOW</span>':''}</span>${
            `<a href="${link(r)}"${r.featured?'':' target="_blank" rel="noopener"'}>${r.featured?'highlights →':'notes ↗'}</a>`}</div>`).join('')
          : '<div class="empty">No releases</div>'}</div>`;
      }).join('')
    }</div></section>`;
  }).join('');
}

$('lanes').addEventListener('mouseover', e => {
  const b = e.target.closest('.tl-dot'); if (!b) return;
  const r = byId[b.dataset.id], box = $('tl').getBoundingClientRect(), bb = b.getBoundingClientRect();
  $('tip').innerHTML = `<b>${esc(r.name)}</b> · ${fmt(r.date)}${r.featured?' · ✨ slideshow':''}${supp()?' · '+STATUS[r.support.status]+' line':''}`;
  $('tip').style.left = (bb.left-box.left+bb.width/2)+'px'; $('tip').style.top = (bb.top-box.top)+'px';
  $('tip').style.display = 'block';
});
$('lanes').addEventListener('mouseout', () => $('tip').style.display = 'none');
$('lanes').addEventListener('click', e => {
  const b = e.target.closest('.tl-dot'); if (!b) return;
  const r = byId[b.dataset.id];
  if (r.featured) { location.href = link(r); return; }
  const row = $(r.id);
  row.scrollIntoView({behavior:'smooth', block:'center'});
  row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1600);
});
$('filters').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  filter = b.dataset.f;
  history.replaceState(null, '', filter==='all' ? location.pathname : '#'+filter);
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c===b));
  render();
});
$('hotfix').addEventListener('change', render);
$('supp').addEventListener('change', render);

// #<release-id> scrolls to and highlights that release (used by search and the feeds)
function jump(){
  const r = byId[decodeURIComponent(location.hash.slice(1))]; if (!r) return;
  if (filter!=='all' && filter!==r.product) { filter = 'all'; render(); }
  if (r.kind==='hotfix' && !$('hotfix').checked) { $('hotfix').checked = true; render(); }
  document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.f===filter));
  const row = $(r.id);
  row.scrollIntoView({behavior:'smooth', block:'center'});
  row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1600);
}
window.addEventListener('hashchange', jump);
document.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.f===filter));
render();
jump();
})();
