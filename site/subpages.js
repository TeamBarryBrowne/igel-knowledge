(() => {
  const nav = document.querySelector('.subpages');
  const links = [...nav.querySelectorAll('a')];
  const viewOf = url => url.searchParams.get('view') || '';
  const current = new URL(location.href);
  const legacyView = hash => {
    if (nav.dataset.section === 'highlights') {
      if (hash === 'latest') return '';
      if (window.IGEL.featured.some(f => f.id === hash.split('/')[0])) return 'featured';
    } else if (nav.dataset.section === 'support') {
      if (hash === 'environments') return 'environments';
      if (['release-lines','compatibility'].includes(hash) || /^(os|ums)-/.test(hash)) return 'lines';
    } else if (nav.dataset.section === 'upgrades') {
      if (hash === 'update-comparison') return '';
      if (/^(os|ums)-/.test(hash)) return 'notes';
    } else if (nav.dataset.section === 'timeline') {
      if (hash === 'cve-chart') return 'cves';
      if (/^(os|ums)-/.test(hash)) return '';
    }
    return null;
  };
  const fromHash = () => legacyView(location.hash.slice(1));
  const view = fromHash() ?? viewOf(current);
  const active = links.find(a => viewOf(new URL(a.href)) === view) || links[0];
  const selected = viewOf(new URL(active.href));
  if (selected !== viewOf(current)) {
    if (selected) current.searchParams.set('view',selected); else current.searchParams.delete('view');
    history.replaceState(null,'',current);
  }
  active.setAttribute('aria-current','page');
  document.title = `${active.textContent} · IGEL Knowledge`;
  document.querySelectorAll('[data-views]').forEach(section => {
    if (!section.dataset.views.split(' ').includes(selected || 'default')) section.classList.add('inactive-view');
  });
  window.addEventListener('hashchange',() => {
    if (fromHash() !== null && fromHash() !== selected) location.reload();
  });
})();
