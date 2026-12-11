/**
 * DREAMSPACE Character Memory + Location Memory
 * Phase 6: find similar descriptions across dreams, propose matches,
 * never auto-merge. User confirms / rejects / creates new.
 */
window.S = window.S || {};
S.dreamscape = S.dreamscape || {};
S.dreamscape.memory = (() => {
  'use strict';

  function norm(value) {
    return String(value ?? '')
      .toLocaleLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokens(value) {
    return norm(value).split(' ').filter(t => t.length > 2);
  }

  function jaccard(a, b) {
    const A = new Set(tokens(a));
    const B = new Set(tokens(b));
    if (!A.size || !B.size) return 0;
    let inter = 0;
    A.forEach(t => { if (B.has(t)) inter++; });
    return inter / (A.size + B.size - inter);
  }

  function collectCharacters(dreams) {
    const map = new Map();
    (dreams || []).forEach(dream => {
      const list = dream.characters || [];
      const arr = Array.isArray(list) ? list : String(list).split(',').map(s => s.trim()).filter(Boolean);
      arr.forEach(name => {
        const key = norm(name);
        if (!key) return;
        const row = map.get(key) || {
          id: 'char_' + key.slice(0, 40).replace(/\s+/g, '_'),
          name,
          appearances: [],
          dreamIds: [],
          descriptions: []
        };
        if (!row.dreamIds.includes(dream.id)) row.dreamIds.push(dream.id);
        row.appearances.push({
          dreamId: dream.id,
          date: dream.date || null,
          title: dream.title || '',
          snippet: String(dream.plot || dream.description || '').slice(0, 240)
        });
        if (dream.characterDetails && dream.characterDetails[name]) {
          row.descriptions.push(String(dream.characterDetails[name]));
        }
        map.set(key, row);
      });
    });
    return [...map.values()].sort((a, b) => b.dreamIds.length - a.dreamIds.length);
  }

  function collectLocations(dreams) {
    const map = new Map();
    (dreams || []).forEach(dream => {
      const list = dream.locations || dream.location || [];
      const arr = Array.isArray(list) ? list : String(list).split(',').map(s => s.trim()).filter(Boolean);
      arr.forEach(name => {
        const key = norm(name);
        if (!key) return;
        const row = map.get(key) || {
          id: 'loc_' + key.slice(0, 40).replace(/\s+/g, '_'),
          name,
          appearances: [],
          dreamIds: [],
          notes: []
        };
        if (!row.dreamIds.includes(dream.id)) row.dreamIds.push(dream.id);
        row.appearances.push({
          dreamId: dream.id,
          date: dream.date || null,
          title: dream.title || '',
          snippet: String(dream.plot || dream.description || '').slice(0, 240)
        });
        map.set(key, row);
      });
    });
    return [...map.values()].sort((a, b) => b.dreamIds.length - a.dreamIds.length);
  }

  /**
   * Propose possible matches for a new description against existing memory.
   * Never auto-merges. Returns suggestions with score for user decision.
   */
  function proposeCharacterMatches(description, existingCharacters, threshold = 0.28) {
    const desc = String(description || '');
    if (!desc.trim()) return [];
    return (existingCharacters || [])
      .map(c => {
        const score = Math.max(
          jaccard(desc, c.name),
          ...(c.descriptions || []).map(d => jaccard(desc, d)),
          ...(c.appearances || []).map(a => jaccard(desc, a.snippet || ''))
        );
        return { character: c, score };
      })
      .filter(x => x.score >= threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }

  function proposeLocationMatches(description, existingLocations, threshold = 0.28) {
    const desc = String(description || '');
    if (!desc.trim()) return [];
    return (existingLocations || [])
      .map(l => {
        const score = Math.max(
          jaccard(desc, l.name),
          ...(l.notes || []).map(n => jaccard(desc, n)),
          ...(l.appearances || []).map(a => jaccard(desc, a.snippet || ''))
        );
        return { location: l, score };
      })
      .filter(x => x.score >= threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }

  /**
   * User decisions are stored in settings / dream records; this helper
   * records a confirmed link without mutating the original text.
   */
  function recordDecision(storeUpdate, decision) {
    // decision: { type: 'character'|'location', action: 'confirm'|'reject'|'create', from, to, at }
    if (typeof storeUpdate !== 'function' || !decision) return;
    storeUpdate(data => {
      data.memoryDecisions = data.memoryDecisions || [];
      data.memoryDecisions.unshift({
        ...decision,
        id: 'md_' + Date.now().toString(36),
        at: new Date().toISOString()
      });
      data.memoryDecisions = data.memoryDecisions.slice(0, 500);
    });
  }

  return {
    collectCharacters,
    collectLocations,
    proposeCharacterMatches,
    proposeLocationMatches,
    recordDecision,
    jaccard
  };
})();
