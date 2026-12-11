/**
 * Dreamscape — 2D temporal / radial visualization of dreams
 */
window.S = window.S || {};
S.viz = S.viz || {};
S.viz.dreamscape = (() => {
  function render(container, dreams) {
    const list = (dreams || []).slice().sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    if (!list.length) {
      container.innerHTML = '<div class="empty"><div class="ico">◎</div>Нет снов для визуализации</div>';
      return;
    }
    const W = 720, H = 360;
    const n = list.length;
    let circles = '';
    list.forEach((d, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const x = 40 + t * (W - 80);
      const y = H / 2 + Math.sin(t * Math.PI * 2.5) * 70;
      const r = 8 + Math.min(14, ((d.tags || []).length + (d.characters || []).length) * 1.5);
      circles += `<g style="cursor:pointer" onclick="S.router.navigate('journal',{edit:'${d.id}'})">
        <circle cx="${x}" cy="${y}" r="${r}" fill="#a78bfa" fill-opacity=".75" stroke="#c4b5fd" stroke-width="1"/>
        <text x="${x}" y="${y - r - 6}" text-anchor="middle" fill="#e2e8f0" font-size="10">${S.utils.esc((d.title || '').slice(0, 18))}</text>
      </g>`;
    });
    // temporal line
    let path = '';
    list.forEach((d, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const x = 40 + t * (W - 80);
      const y = H / 2 + Math.sin(t * Math.PI * 2.5) * 70;
      path += (i === 0 ? 'M' : 'L') + x + ' ' + y + ' ';
    });
    container.innerHTML = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:radial-gradient(ellipse at center,rgba(60,80,140,.12),transparent 70%);border-radius:16px;border:1px solid var(--border)">
      <path d="${path}" fill="none" stroke="#6476b8" stroke-opacity=".5" stroke-width="1.5"/>
      ${circles}
    </svg>`;
  }
  return { render };
})();
