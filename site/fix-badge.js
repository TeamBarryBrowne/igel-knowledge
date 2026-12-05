window.IGELFixBadge = function (release, label) {
  const n = release.documentedFixCount;
  if (!n) return null;
  const link = document.createElement('a');
  link.className = `build-badge fix-count product-${release.product}`;
  link.href = `issues.html?release=${encodeURIComponent(release.id)}&kind=fixed&security=1`;
  link.textContent = label ? `${label} (${n})` : `${n} documented ${n === 1 ? 'fix' : 'fixes'}`;
  link.setAttribute('aria-label', `${link.textContent} for ${release.name}`);
  return link;
};
