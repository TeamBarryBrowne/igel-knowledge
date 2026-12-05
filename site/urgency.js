window.IGELUrgencyBadge = function (level) {
  const pill = document.createElement('span');
  pill.className = `urgency-pill urgency-${level}`;
  pill.textContent = level === 'optional' ? 'Routine priority' : `Derived: ${level}`;
  return pill;
};
window.IGELUrgency = function (release) {
  const {level, reasons} = release.urgency;
  const wrap = document.createElement('span');
  wrap.className = 'update-guidance';
  wrap.title = 'Not official IGEL guidance. ' + reasons.join(' ');
  wrap.append(window.IGELUrgencyBadge(level), ' ', reasons[0]);
  return wrap;
};
