// Source text is vendor data, not markup.
window.IGELLesserList = function (release) {
  const items = release.lesserHighlights || [];
  if (!items.length) return '';
  const esc = s => s.replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));
  return `<ul class="lesser-list">${items.map(h => `<li><b>${esc(h.area)}:</b> ${esc(h.text)} <a href="${esc(h.source)}" target="_blank" rel="noopener">Source ↗</a></li>`).join('')}</ul>`;
};
