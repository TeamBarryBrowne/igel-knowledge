(() => {
  const {featured, releases, latest} = window.IGEL;
  const builds = [...releases].sort((a,b) => b.date.localeCompare(a.date));
  const notes = new Map(featured.filter(f => f.upgradeNotes).map(f => [f.id, f.upgradeNotes]));
  const latestIds = new Set([latest.os, latest.osLts, latest.ums]);
  const $ = id => document.getElementById(id);
  const products = [...$('upgradeProducts').querySelectorAll('button')], version = $('upgradeVersion'), notesOnly = $('upgradeNotesOnly');
  const pressed = button => button.getAttribute('aria-pressed') === 'true';
  const list = $('upgradeList'), more = $('moreUpgrades');
  let expanded = false;

  function element(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }
  function badge(r) {
    const card = document.createElement('details'), head = document.createElement('summary');
    card.className = `upgrade-stop ${r.product}`;
    card.name = 'upgrade-build'; card.id = r.id;
    const tips = notes.get(r.id) || [];
    const state = r.support?.status;
    const label = element('span', state === 'lts' ? 'LTS line' : state ? `${state} line` : 'Support not assessed');
    label.className = `pill ${state || ''}`;
    head.append(label, element('strong', r.name), element('small',
      tips.length ? `${tips.length} upgrade note${tips.length===1?'':'s'}` : 'Release notes only'));
    card.append(head);
    if (tips.length) {
      const ul = document.createElement('ul');
      tips.forEach(t => ul.append(element('li', t)));
      card.append(ul);
    } else card.append(element('p', 'No upgrade precaution is indexed for this build. Check the official notes before upgrading.'));
    const source = element('a', 'Official release notes →');
    source.href = r.url; source.target = '_blank'; source.rel = 'noopener'; card.append(source);
    return card;
  }
  function render() {
    const selected = products.filter(pressed).map(p => p.value);
    $('umsBackup').hidden = !selected.includes('ums');
    const eligible = builds.filter(r => selected.includes(r.product) && (!pressed(notesOnly) || notes.has(r.id)));
    const previous = version.value;
    version.replaceChildren(new Option('All versions', ''));
    for (const product of selected) {
      const group = document.createElement('optgroup');
      group.label = product === 'os' ? 'IGEL OS' : 'IGEL UMS';
      eligible.filter(r => r.product === product).forEach(r => group.append(new Option(r.label, r.id)));
      if (group.children.length) version.append(group);
    }
    version.disabled = !eligible.length;
    if (eligible.some(r => r.id === previous)) version.value = previous;
    const matches = version.value ? eligible.filter(r => r.id === version.value) : eligible;
    let recent = matches;
    if (!version.value) {
      if (pressed(notesOnly)) {
        recent = [matches.find(r => r.product === 'os' && !r.lts), matches.find(r => r.lts),
          matches.find(r => r.product === 'ums')].filter(Boolean);
      } else recent = matches.filter(r => latestIds.has(r.id));
    }
    const hidden = matches.length - recent.length;
    const visible = expanded ? matches : recent;
    const lts = visible.find(r => r.lts && notes.has(r.id)) || visible.find(r => r.lts);
    if (lts && visible.indexOf(lts) > 1) {
      visible.splice(visible.indexOf(lts), 1);
      visible.splice(1, 0, lts);
    }
    more.hidden = !hidden;
    more.textContent = expanded ? 'Show fewer' : `Show more (${hidden} older builds)`;
    more.setAttribute('aria-expanded', String(expanded));
    $('upgradeCount').textContent = visible.length ? `${visible.length} of ${matches.length} matching builds` :
      !selected.length ? 'Select a product to see its builds.' : hidden ? 'No latest OS, OS LTS or UMS build matches these filters. Show more to see other matches.' : 'No builds match these filters.';
    list.replaceChildren(...visible.map(badge));
  }
  function openLinkedBuild() {
    const target = builds.find(r => '#'+r.id === location.hash);
    if (!target) return;
    products.forEach(p => p.setAttribute('aria-pressed','true'));
    version.value = ''; notesOnly.setAttribute('aria-pressed', String(notes.has(target.id)));
    expanded = false; render();
    if (!$(target.id)) { expanded = true; render(); }
    $(target.id).open = true; $(target.id).scrollIntoView();
  }
  more.onclick = () => { expanded = !expanded; render(); };
  for (const button of [...products, notesOnly]) button.onclick = () => {
    button.setAttribute('aria-pressed', String(!pressed(button)));
    render();
  };
  version.onchange = render;
  window.addEventListener('hashchange', openLinkedBuild);
  render(); openLinkedBuild();
})();
