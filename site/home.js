(function () {
const {releases, cloudReleases, latest, support} = window.IGEL;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = d => new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const byId = Object.fromEntries([...releases,...cloudReleases].map(r => [r.id, r]));

// Old slideshow links (index.html#<release-id>[/<slide>]) now open the release page.
const legacy = decodeURIComponent(location.hash.slice(1)).split('/')[0];
if (byId[legacy]) { location.replace(`release.html?id=${encodeURIComponent(legacy)}`); return; }

const product = new URLSearchParams(location.search).get('product');
let filter = ['os','ums'].includes(product) ? product : 'all';
const lineOf = r => support.lines.find(L => L.product===r.product && L.line===r.version.split('.').slice(0,2).map(Number).join('.'));

function renderAlerts(){
  const dd = d => Math.round((Date.parse(d)-Date.parse(support.asOf))/864e5);
  const hits = support.generations.filter(g => g.end && (filter==='all' || g.product===filter) && dd(g.end)>=0 && dd(g.end)<365 && g.status!=='ended');
  $('eosAlerts').innerHTML = hits.map(g => `<a class="eos-alert ending" href="support.html#${g.product}">⏳ <b>${esc(g.name)}</b> maintenance ends ${fmt(g.end)} (in ${dd(g.end)} days) <span>Support dates →</span></a>`).join('');
}

const KIND = {major:'feature release', patch:'maintenance', hotfix:'hotfix build'};
function renderLatest(){
  const cards = [['os','IGEL OS'],['osLts','IGEL OS LTS'],['ums','UMS']]
    .filter(([k]) => latest[k] && (filter==='all' || k.startsWith(filter)));
  $('latest').innerHTML = cards.map(([k,title]) => {
    const r = byId[latest[k]], p = r.product;
    const estimatedEnd = k==='osLts' && lineOf(r)?.eos;
    const important = ['critical','recommended'].includes(r.urgency.level);
    const maintenance = p==='ums' && r.kind==='patch' && !important;
    return `<a class="lcard ${p}" href="release.html?id=${encodeURIComponent(r.id)}">
      <span class="badge latest">${k==='osLts'?'LATEST LTS':'LATEST'}</span>
      <small>${title}</small><b>${esc(r.label)}</b>
      <span class="meta">${fmt(r.date)}${maintenance?'':' · '+KIND[r.kind]}</span>
      ${maintenance ? '<span class="pill release-box">Maintenance</span>' : ''}
      ${important ? `<span class="update-guidance"><span class="urgency-pill urgency-${esc(r.urgency.level)}">Important update</span></span>` : ''}
      ${estimatedEnd ? `<span class="pill lts release-box">Est. LTS end: <time datetime="${esc(estimatedEnd)}">${fmt(estimatedEnd)}</time></span>` : ''}
    </a>`;
  }).join('');
  $('latest').previousElementSibling.hidden = !cards.length;
}

function render(){
  $('filters').querySelectorAll('.chip').forEach(b => b.classList.toggle('active', b.dataset.f===filter));
  renderAlerts();
  renderLatest();
}
$('filters').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  filter = b.dataset.f;
  const url = new URL(location.href);
  if (filter==='all') url.searchParams.delete('product'); else url.searchParams.set('product',filter);
  history.replaceState(null,'',url);
  render();
});
render();
})();
