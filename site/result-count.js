window.IGELResultCount = function (container,total,limit) {
  const shown = Math.min(limit,total);
  const meter = document.createElement('progress');
  meter.max = total; meter.value = shown; meter.setAttribute('aria-hidden','true');
  const tally = document.createElement('span'), number = document.createElement('strong');
  tally.className = 'issue-tally'; number.textContent = total.toLocaleString();
  tally.append(number,total===1?' match':' matches');
  const visibility = document.createElement('span');
  visibility.className = 'issue-visible';
  visibility.append(meter,shown===total?'All shown':`${shown.toLocaleString()} shown`);
  container.replaceChildren(tally,' ',visibility);
};
