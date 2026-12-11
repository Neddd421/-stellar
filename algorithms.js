/**
 * Graph algorithms for cognitive chains, paths, motifs, communities
 */
window.S = window.S || {};
S.graph = S.graph || {};
S.graph.algo = (() => {

  /** Weighted shortest path (Dijkstra) between two node ids */
  function shortestPath(graph, startId, endId) {
    const { adj, byId } = graph;
    if (!adj.has(startId) || !adj.has(endId)) return null;
    const dist = new Map();
    const prev = new Map();
    const pq = []; // [dist, id]
    adj.forEach((_, id) => dist.set(id, Infinity));
    dist.set(startId, 0);
    pq.push([0, startId]);
    while (pq.length) {
      pq.sort((a, b) => a[0] - b[0]);
      const [d, u] = pq.shift();
      if (d !== dist.get(u)) continue;
      if (u === endId) break;
      const neighbors = adj.get(u) || new Map();
      neighbors.forEach((w, v) => {
        // invert weight: stronger co-occurrence = shorter path
        const cost = 1 / Math.max(0.05, w);
        const nd = d + cost;
        if (nd < dist.get(v)) {
          dist.set(v, nd);
          prev.set(v, u);
          pq.push([nd, v]);
        }
      });
    }
    if (!prev.has(endId) && startId !== endId) return null;
    const path = [];
    let cur = endId;
    while (cur !== undefined) {
      path.push(cur);
      if (cur === startId) break;
      cur = prev.get(cur);
    }
    path.reverse();
    if (path[0] !== startId) return null;
    return {
      nodes: path.map(id => byId.get(id)),
      ids: path,
      length: path.length - 1,
      cost: dist.get(endId)
    };
  }

  /**
   * Find meaningful chains: sequences of dreams linked by shared entities,
   * optionally anchored by a seed entity or dream.
   */
  function findDreamChains(graph, options = {}) {
    const {
      minLength = 2,
      maxLength = 6,
      maxResults = 20,
      seedId = null,
      onlyDreams = true,
      maxExpansions = 2500,
      branchFactor = 4
    } = options;
    const { nodes, adj, byId } = graph;
    const dreamNodes = nodes.filter(n => n.type === 'dream');
    const results = [];
    const seen = new Set();

    function pathKey(ids) {
      return ids.join('>');
    }

    const starts = seedId ? [seedId] : dreamNodes.map(n => n.id).slice(0, 40);
    let expansions = 0;

    starts.forEach(start => {
      if (!adj.has(start) || expansions >= maxExpansions) return;
      const queue = [[start]];
      while (queue.length && expansions < maxExpansions) {
        const path = queue.shift();
        expansions++;
        if (path.length > maxLength) continue;
        if (path.length >= minLength) {
          let score = 0;
          for (let i = 0; i < path.length - 1; i++) {
            score += (adj.get(path[i])?.get(path[i + 1]) || 0);
          }
          score /= Math.max(1, path.length - 1);
          const key = pathKey(path);
          const rkey = pathKey([...path].reverse());
          if (!seen.has(key) && !seen.has(rkey)) {
            seen.add(key);
            const nodeList = path.map(id => byId.get(id)).filter(Boolean);
            const dreamOnly = onlyDreams ? nodeList.filter(n => n.type === 'dream') : nodeList;
            if ((onlyDreams ? dreamOnly.length : nodeList.length) >= minLength) {
              results.push({
                ids: path,
                nodes: nodeList,
                dreams: nodeList.filter(n => n.type === 'dream'),
                score,
                length: onlyDreams ? dreamOnly.length : nodeList.length
              });
            }
          }
        }
        if (path.length >= maxLength) continue;
        const last = path[path.length - 1];
        const neighbors = adj.get(last) || new Map();
        const sorted = [...neighbors.entries()].sort((a, b) => b[1] - a[1]).slice(0, branchFactor);
        sorted.forEach(([next]) => {
          if (path.includes(next)) return;
          queue.push([...path, next]);
        });
      }
    });

    results.sort((a, b) => b.score - a.score || b.length - a.length);
    return results.slice(0, maxResults);
  }

  /**
   * Motif: recurring entity triples (A-B-C) that co-occur across multiple dreams
   */
  function findMotifs(dreams, options = {}) {
    const { minSupport = 2, maxMotifs = 25 } = options;
    const tripleCount = new Map();
    const engine = S.graph.engine;

    dreams.forEach(d => {
      const ents = engine.entityBag(d).map(e => e.id).sort();
      for (let i = 0; i < ents.length; i++) {
        for (let j = i + 1; j < ents.length; j++) {
          for (let k = j + 1; k < ents.length; k++) {
            const key = ents[i] + '||' + ents[j] + '||' + ents[k];
            if (!tripleCount.has(key)) tripleCount.set(key, { key, members: [ents[i], ents[j], ents[k]], count: 0, dreams: [] });
            const m = tripleCount.get(key);
            m.count++;
            m.dreams.push(d.id);
          }
        }
      }
    });

    return [...tripleCount.values()]
      .filter(m => m.count >= minSupport)
      .sort((a, b) => b.count - a.count)
      .slice(0, maxMotifs)
      .map(m => ({
        ...m,
        labels: m.members.map(id => {
          const parts = id.split(':');
          return { type: parts[0], name: parts.slice(1).join(':') };
        })
      }));
  }

  /**
   * Simple label-propagation community detection on the graph
   */
  function communities(graph, iterations = 12) {
    const { nodes, adj } = graph;
    const label = new Map();
    nodes.forEach((n, i) => label.set(n.id, i));
    for (let it = 0; it < iterations; it++) {
      const order = nodes.map(n => n.id).sort(() => Math.random() - 0.5);
      order.forEach(id => {
        const neigh = adj.get(id);
        if (!neigh || !neigh.size) return;
        const votes = new Map();
        neigh.forEach((w, v) => {
          const lab = label.get(v);
          votes.set(lab, (votes.get(lab) || 0) + w);
        });
        let best = label.get(id), bestW = -1;
        votes.forEach((w, lab) => { if (w > bestW) { bestW = w; best = lab; } });
        label.set(id, best);
      });
    }
    const groups = new Map();
    label.forEach((lab, id) => {
      if (!groups.has(lab)) groups.set(lab, []);
      groups.get(lab).push(id);
    });
    return [...groups.values()]
      .filter(g => g.length >= 2)
      .sort((a, b) => b.length - a.length)
      .map((ids, i) => ({
        id: 'c' + i,
        size: ids.length,
        nodes: ids.map(id => graph.byId.get(id)).filter(Boolean)
      }));
  }

  /**
   * Entity trajectory: ordered list of dreams where an entity appears
   */
  function entityTrajectory(dreams, entityName, entityType = null) {
    const name = entityName.toLowerCase();
    return dreams
      .filter(d => {
        const bag = S.graph.engine.entityBag(d);
        return bag.some(e => e.name.toLowerCase() === name && (!entityType || e.type === entityType));
      })
      .slice()
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }

  /**
   * Bridge entities: high betweenness approximation (sample of shortest paths)
   */
  function bridgeEntities(graph, sample = 40) {
    const entityIds = graph.nodes.filter(n => n.type !== 'dream').map(n => n.id);
    if (entityIds.length < 3) return [];
    const scores = new Map(entityIds.map(id => [id, 0]));
    const picks = entityIds.slice().sort(() => Math.random() - 0.5).slice(0, Math.min(sample, entityIds.length));
    for (let i = 0; i < picks.length; i++) {
      for (let j = i + 1; j < picks.length; j++) {
        const path = shortestPath(graph, picks[i], picks[j]);
        if (!path || path.ids.length < 3) continue;
        path.ids.slice(1, -1).forEach(id => {
          if (scores.has(id)) scores.set(id, scores.get(id) + 1);
        });
      }
    }
    return [...scores.entries()]
      .map(([id, score]) => ({ id, score, node: graph.byId.get(id) }))
      .filter(x => x.score > 0 && x.node)
      .sort((a, b) => b.score - a.score);
  }

  return {
    shortestPath,
    findDreamChains,
    findMotifs,
    communities,
    entityTrajectory,
    bridgeEntities
  };
})();
