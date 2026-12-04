(async function () {
  const $ = id => document.getElementById(id);
  const byId = new Map(window.IGEL.releases.map(r => [r.id, r]));
  const filters = ['query', 'kind', 'product', 'release'];
  const params = new URLSearchParams(location.search);
  const label = {known: 'Known issue', fixed: 'Documented fix'};
  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  try {
    const response = await fetch('api/issues.json');
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const {issues, sources} = await response.json();
    for (const f of filters.slice(0, 3)) $(f).value = params.get(f) || '';
    function updateReleases(selected) {
      $('release').replaceChildren(new Option('All releases', ''));
      for (const r of byId.values()) {
        if (!$('product').value || r.product === $('product').value)
          $('release').add(new Option(r.name, r.id));
      }
      $('release').value = selected || '';
    }
    updateReleases(params.get('release'));
    const entries = issues.map(issue => ({...issue, hay: [
      issue.text, issue.area, label[issue.kind], issue.kind, ...issue.enrichment.terms,
      ...issue.enrichment.identifiers,
      ...issue.releases.map(id => byId.get(id).name)
    ].join(' ').toLowerCase()}));
    let limit = 25;
    let entry = params.get('entry');
    function render() {
      const [query, kind, product, release] = filters.map(f => $(f).value);
      const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hits = entries.filter(i => (!entry || i.id === entry) && (!kind || i.kind === kind) && (!product || i.product === product)
        && (!release || i.releases.includes(release)) && words.every(w => i.hay.includes(w)));
      $('count').textContent = hits.length ? `${hits.length.toLocaleString()} matching ${hits.length === 1 ? 'entry' : 'entries'} · showing ${Math.min(limit, hits.length)}`
        : release && !sources[release] ? 'No issue notes are indexed for this release.'
        : 'No matching entries. Try another symptom or clear a filter.';
      if (entry) {
        const all = node('a', 'Browse all entries');
        all.href = 'issues.html';
        $('count').append(' · ', all);
      }
      $('more').hidden = hits.length <= limit;
      $('results').replaceChildren(...hits.slice(0, limit).map(i => {
        const card = node('article', '', 'ep');
        const rid = release || i.releases[0], r = byId.get(rid);
        const head = node('div', '', 'ep-head');
        head.append(node('span', label[i.kind], `tag ${i.kind === 'known' ? 'known' : 'os'}`),
          node('strong', i.area || (i.product === 'os' ? 'IGEL OS' : 'IGEL UMS')), node('small', r.date, 'mime'));
        const source = id => {
          const a = node('a', `${byId.get(id).name} notes`);
          a.href = sources[id][i.kind];
          return a;
        };
        card.append(head, node('h2', i.enrichment.headline));
        if (i.text !== i.enrichment.headline) {
          const note = node('details');
          note.append(node('summary', i.enrichment.hasWorkaround ? 'Notes and documented workaround' : 'Release-note text'), node('p', i.text));
          card.append(note);
        }
        card.append(source(rid));
        if (i.releases.length > 1) {
          const details = node('details');
          details.append(node('summary', `Also documented in ${i.releases.length - 1} other releases`));
          for (const id of i.releases.filter(id => id !== rid)) details.append(source(id), ' ');
          card.append(details);
        }
        return card;
      }));
    }
    for (const f of filters) $(f).addEventListener('input', () => {
      if (f === 'product') updateReleases('');
      const url = new URL(location.href);
      entry = null; url.searchParams.delete('entry');
      for (const key of filters) {
        if ($(key).value) url.searchParams.set(key, $(key).value);
        else url.searchParams.delete(key);
      }
      history.replaceState(null, '', url);
      limit = 25; render();
    });
    $('more').addEventListener('click', () => { limit += 25; render(); });
    render();
  } catch (error) {
    $('count').textContent = `Could not load the issue index: ${error.message}.`;
  }
})();
