(() => {
  const host = document.getElementById('gen');
  const stamp = window.IGEL.generated;
  const age = Date.now() - Date.parse(stamp);
  const recent = age >= 0 && age <= 3 * 86400000;
  const button = document.createElement('button');
  button.className = 'freshness' + (recent ? ' recent' : '');
  button.textContent = recent ? 'Up to date ⓘ' : `Updated ${stamp.slice(0, 10)} ⓘ`;
  const info = document.createElement('span');
  info.id = 'freshness-info';
  info.setAttribute('popover', 'auto');
  info.textContent = `Release data generated: ${stamp.replace('T', ' ').replace('Z', ' UTC')}. “Up to date” means the snapshot was generated within the last 72 hours. Checks that find no changes keep the previous timestamp.`;
  button.setAttribute('popovertarget', info.id);
  host.append(button, info);
})();
