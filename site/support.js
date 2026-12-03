(() => {
const {support: S, generated} = window.IGEL;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = d => new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const fmtMonth = d => new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
const today = S.asOf;
const days = (a,b) => Math.round((Date.parse(b)-Date.parse(a))/864e5);
const rel = d => { const n = days(today,d); return n<0 ? `${-n} days ago` : `in ${n} days`; };
const LABEL = {current:'Current', lts:'LTS', maintained:'Maintained', superseded:'Superseded', supported:'Supported', ending:'Ending', ended:'Ended'};
const pill = s => `<span class="pill ${s}">${LABEL[s]}</span>`;
let filter = ['os','ums'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'all';
$('gen').textContent = generated;

// Scale: first 12.x release to one year past the latest estimated end (or today)
const first = S.lines.reduce((m,L) => L.first < m ? L.first : m, today);
const lastEnd = S.lines.reduce((m,L) => L.eos && L.eos > m ? L.eos : m, today);
const y0 = +first.slice(0,4), y1 = +lastEnd.slice(0,4) + 1;
const t0 = Date.parse(y0+'-01-01'), t1 = Date.parse(y1+'-01-01');
const pct = d => Math.max(0, Math.min(100, (Date.parse(d)-t0)/(t1-t0)*100));

function render(){
  document.querySelectorAll('#filters .chip').forEach(c => c.classList.toggle('active', c.dataset.f===filter));
  const show = p => filter==='all' || filter===p;

  $('gens').innerHTML = S.generations.filter(g => show(g.product)).map(g => `
    <div class="gen ${g.product} ${g.status}">
      <h3>${esc(g.name)} ${pill(g.status)}</h3>
      ${g.end ? `<div class="when">End of maintenance ${fmt(g.end)} <small>(${rel(g.end)})</small></div>` : `<div class="when">No end date announced</div>`}
      ${g.eol ? `<p>End of life (lifecycle phase) since ${fmtMonth(g.eol)}.</p>` : ''}
      <p>${esc(g.detail)}</p>
    </div>`).join('');

  $('legend').innerHTML = ['current','lts','maintained','superseded'].map(s => `<span>${pill(s)} ${{
    current:'newest line', lts:'long-term support (bug/security fixes only)',
    maintained:`got a build in the last ${S.maintainedDays} days`, superseded:'no recent builds: upgrade'}[s]}</span>`).join('') +
    '<span><b style="color:var(--accent)">│</b> today</span><span><b style="color:#b67cff">┅</b> estimated LTS end</span>';

  let axis = '';
  for (let y = y0 + 1; y < y1; y++) axis += `<span style="left:${pct(y+'-01-01')}%">${y}</span>`;
  $('lines').innerHTML = `<div class="tr head"><span>Line</span><span>Status</span><span class="axis">${axis}</span><span>Latest build</span><span>Est. end</span></div>` +
    S.lines.filter(L => show(L.product)).map(L => {
      const est = L.eos ? `<i class="est" style="left:${pct(L.last)}%;width:${pct(L.eos)-pct(L.last)}%"></i>` : '';
      return `<div class="tr ${L.product} ${L.status}" id="${L.id}" title="${esc(L.note)}">
        <span class="ln">${L.product==='os'?'OS':'UMS'} ${L.line}</span>${pill(L.status)}
        <span class="bar"><i style="left:${pct(L.first)}%;width:${Math.max(1, pct(L.last)-pct(L.first))}%"></i>${est}<span class="now" style="left:${pct(today)}%"></span></span>
        <span class="mono">${esc(L.latestBuild)}<br>${fmt(L.last)} · ${L.builds} build${L.builds>1?'s':''}</span>
        <span class="mono">${L.eos ? `${fmt(L.eos)}<br><span class="warn">estimated</span>` : '–'}</span>
      </div>`;
    }).join('');

  const P = S.policy;
  $('rules').innerHTML = [
    `<b>IGEL OS 12:</b> at least a <b>${P.os12MinYears}-year</b> lifecycle for every stable release. Next lifecycle milestone update: <b>${esc(P.os12Milestone)}</b>.`,
    `<b>LTS:</b> each LTS version has a <b>${P.ltsYears}-year</b> lifecycle, aligned with Debian, and the next LTS ships with at least <b>${P.ltsOverlapMonths} months</b> overlap. Bug and security fixes only.`,
    `<b>UMS 12:</b> at least a <b>${P.umsMinYears}-year</b> lifecycle per stable release, with about 3 rolling releases a year.`,
    `<b>IGEL OS 11:</b> updates until <b>${fmt(P.os11Eom)}</b>, with active maintenance or an OS 11 subscription.`,
    `<b>UMS 6:</b> bug-fix maintenance until <b>${fmt(P.ums6Eom)}</b>.`,
    `IGEL publishes no per-version end-of-support dates for 12.x lines. "Maintained" and "Superseded" are derived from release activity (as of ${fmt(today)}), and the LTS end is estimated from the first LTS build.`
  ].map(x => `<li>${x}</li>`).join('');
  $('src').innerHTML = `<h4>📄 Source</h4><p><a href="${esc(P.source)}" target="_blank" rel="noopener">IGEL Product Lifecycle (KB)</a></p>
    <p style="color:var(--muted)">Checked ${P.checked ? fmt(P.checked) : '<span class="warn">using cached copy (fetch failed)</span>'} · page hash <code>${esc(P.pageHash)}</code></p>
    <p><a href="api/support.json">api/support.json</a></p>`;
}

$('filters').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  filter = b.dataset.f; history.replaceState(null, '', filter==='all' ? location.pathname : '#'+filter); render();
});
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (['os','ums'].includes(h)) { filter = h; render(); } });
render();
const target = location.hash.length > 4 && document.getElementById(location.hash.slice(1));
if (target) { target.scrollIntoView({block:'center'}); target.style.outline = '2px solid var(--accent)'; }
})();
