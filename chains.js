/**
 * Chain Finder — paths, motifs, bridges, trajectories
 */
window.S = window.S || {};
S.modules = S.modules || {};
S.modules.chains = (() => {
  function render(el) {
    const { esc } = S.utils;
    const dreams = S.store.data().dreams || [];
    const graph = S.graph.engine.build(dreams, { maxEntities: 90 });
    const chains = S.graph.algo.findDreamChains(graph, { minLength: 2, maxLength: 7, maxResults: 15, onlyDreams: false });
    const motifs = S.graph.algo.findMotifs(dreams, { minSupport: 2, maxMotifs: 12 });
    const bridges = S.graph.algo.bridgeEntities(graph, 36).slice(0, 10);
    const communities = S.graph.algo.communities(graph).slice(0, 6);

    el.innerHTML = `
      <div class="view-head">
        <div>
          <div class="view-title">Цепочки и мотивы</div>
          <div class="view-sub">Алгоритмы на графе знаний: кратчайшие пути, recurring-триплеты, мосты и сообщества. Не магия — графовый анализ ваших записей.</div>
        </div>
        <button class="btn" onclick="S.router.navigate('chains')">Пересчитать</button>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-h">Сильные цепочки (BFS + вес рёбер)</div>
          ${chains.length ? chains.slice(0, 10).map((c, i) => `
            <div class="chain-path">
              ${c.nodes.map((n, idx) => `
                ${idx ? '<span class="chain-arrow">→</span>' : ''}
                <span class="chain-node" title="${esc(n.type)}">${esc(n.label.slice(0, 22))}</span>
              `).join('')}
              <span class="chain-meta">score ${(c.score || 0).toFixed(2)} · ${c.length} узлов</span>
            </div>
          `).join('') : '<p class="view-sub">Недостаточно пересечений. Добавьте персонажей и локации в несколько снов.</p>'}
        </div>

        <div class="card">
          <div class="card-h">Мотивы (триплеты сущностей, support ≥ 2)</div>
          ${motifs.length ? motifs.map(m => `
            <div class="list-item" style="cursor:default">
              <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:4px">
                ${m.labels.map(l => `<span class="tag ${l.type==='character'?'tag-cyan':l.type==='location'?'tag-mint':l.type==='emotion'?'tag-rose':'tag-amber'}">${esc(l.name)}</span>`).join('')}
              </div>
              <p style="font-size:.78rem;color:var(--muted)">встречается в ${m.count} снах</p>
            </div>
          `).join('') : '<p class="view-sub">Нужны повторяющиеся комбинации из 3+ сущностей</p>'}
        </div>
      </div>

      <div class="grid-2" style="margin-top:12px">
        <div class="card">
          <div class="card-h">Мостовые сущности (approx. betweenness)</div>
          ${bridges.length ? bridges.map(b => `
            <div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border);font-size:.88rem">
              <span><span class="tag">${esc(b.node.type)}</span> ${esc(b.node.label)}</span>
              <span style="color:var(--accent)">${b.score}</span>
            </div>
          `).join('') : '<p class="view-sub">Мало связей</p>'}
        </div>
        <div class="card">
          <div class="card-h">Сообщества (label propagation)</div>
          ${communities.length ? communities.map((c, i) => `
            <div class="list-item" style="cursor:default">
              <h3>Кластер ${i + 1} · ${c.size} узлов</h3>
              <div style="margin-top:4px">${c.nodes.slice(0, 12).map(n => `<span class="tag">${esc(n.label.slice(0, 16))}</span>`).join('')}</div>
            </div>
          `).join('') : '<p class="view-sub">Недостаточно узлов</p>'}
        </div>
      </div>

      <div class="card" style="margin-top:12px">
        <div class="card-h">Траектория сущности</div>
        <div class="form-grid">
          <div class="form-row"><label>Имя (персонаж / локация / тег)</label>
            <input id="trajName" placeholder="Анна"></div>
          <div class="form-row"><label>Тип (необязательно)</label>
            <select id="trajType">
              <option value="">любой</option>
              <option value="character">персонаж</option>
              <option value="location">локация</option>
              <option value="tag">тег</option>
              <option value="emotion">эмоция</option>
            </select>
          </div>
        </div>
        <button class="btn btn-primary" onclick="S.modules.chains.runTrajectory()">Построить</button>
        <div id="trajOut" style="margin-top:12px"></div>
      </div>

      <div class="card" style="margin-top:12px">
        <div class="card-h">Кратчайший путь между двумя узлами</div>
        <div class="form-grid">
          <div class="form-row"><label>От (id или имя)</label><input id="pathFrom" placeholder="character:анна"></div>
          <div class="form-row"><label>До</label><input id="pathTo" placeholder="location:мост"></div>
        </div>
        <button class="btn" onclick="S.modules.chains.runPath()">Найти путь</button>
        <div id="pathOut" style="margin-top:12px"></div>
      </div>
    `;
  }

  function runTrajectory() {
    const name = document.getElementById('trajName').value.trim();
    const type = document.getElementById('trajType').value || null;
    const out = document.getElementById('trajOut');
    if (!name) { out.innerHTML = '<p class="view-sub">Укажи имя</p>'; return; }
    const seq = S.graph.algo.entityTrajectory(S.store.data().dreams || [], name, type);
    const { esc } = S.utils;
    if (!seq.length) { out.innerHTML = '<p class="view-sub">Не найдено</p>'; return; }
    out.innerHTML = `<div class="chain-path">${seq.map((d, i) => `
      ${i ? '<span class="chain-arrow">→</span>' : ''}
      <span class="chain-node" onclick="S.router.navigate('journal',{edit:'${d.id}'})" style="cursor:pointer">${esc((d.date || '') + ' ' + (d.title || '').slice(0, 20))}</span>
    `).join('')}</div>`;
  }

  function resolveNodeId(graph, raw) {
    const s = raw.trim().toLowerCase();
    if (graph.byId.has(s)) return s;
    // try type:name
    if (s.includes(':') && graph.byId.has(s)) return s;
    // search by label
    for (const n of graph.nodes) {
      if (n.label.toLowerCase() === s) return n.id;
      if (n.id.toLowerCase() === s) return n.id;
    }
    // fuzzy: contains
    for (const n of graph.nodes) {
      if (n.label.toLowerCase().includes(s)) return n.id;
    }
    return null;
  }

  function runPath() {
    const fromRaw = document.getElementById('pathFrom').value;
    const toRaw = document.getElementById('pathTo').value;
    const out = document.getElementById('pathOut');
    const graph = S.graph.engine.build(S.store.data().dreams || [], { maxEntities: 90 });
    const a = resolveNodeId(graph, fromRaw);
    const b = resolveNodeId(graph, toRaw);
    const { esc } = S.utils;
    if (!a || !b) { out.innerHTML = '<p class="view-sub">Узел не найден. Примеры: Анна, character:анна, location:мост</p>'; return; }
    const path = S.graph.algo.shortestPath(graph, a, b);
    if (!path) { out.innerHTML = '<p class="view-sub">Путь не найден</p>'; return; }
    out.innerHTML = `<div class="chain-path">${path.nodes.map((n, i) => `
      ${i ? '<span class="chain-arrow">→</span>' : ''}
      <span class="chain-node">${esc(n.label)} <small style="opacity:.6">${esc(n.type)}</small></span>
    `).join('')}<span class="chain-meta">${path.length} шагов</span></div>`;
  }

  return { render, runTrajectory, runPath };
})();
