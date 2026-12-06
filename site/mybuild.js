(() => {
  const chip = document.getElementById('myBuild');
  const B = window.IGELBuilds;
  if (!chip || !B) return;
  const SHORT = {os:'OS', lts:'OS', ums:'UMS', icg:'ICG', imh:'IMH', imc:'IMC', dualboot:'Dual Boot'};
  async function refresh() {
    let id = '';
    try { id = localStorage.getItem('igel-knowledge.myBuild') || ''; } catch {}
    const build = B.byId.get(id);
    chip.replaceChildren();
    if (!build) {
      chip.textContent = 'Choose my build';
      chip.href = 'index.html#check';
      chip.classList.remove('set');
      return;
    }
    chip.href = `index.html?build=${encodeURIComponent(build.id)}#check`;
    chip.classList.add('set');
    chip.append(B.el('span', 'My build', 'k'), ` ${SHORT[B.trackOf(build)]} ${B.label(build)}`);
    try {
      const statuses = B.statusFor(build, await B.load('advisories'));
      const open = statuses.filter(s => s.status === 'open').length, unnamed = statuses.filter(s => s.status === 'unnamed').length;
      chip.append(B.el('span', open ? `${open} open` : unnamed ? `${unnamed} no fix named` : '✓', open ? 'count bad' : unnamed ? 'count warn' : 'count ok'));
      chip.title = open ? `${open} security notice${open === 1 ? '' : 's'} not fixed in this build` :
        unnamed ? `${unnamed} newer notice${unnamed === 1 ? '' : 's'} name no fix build for this track` : 'No security notice names a newer fix';
    } catch {}
  }
  window.IGELMyBuild = {refresh};
  refresh();
})();
