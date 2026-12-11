/** STELLAR core utilities */
window.S = window.S || {};
S.utils = (() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  const today = () => new Date().toISOString().slice(0, 10);
  const toast = (msg, ms = 2800) => {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => { try { t.remove(); } catch (_) { if (t.parentNode) t.parentNode.removeChild(t); } }, ms);
  };
  const splitList = (val) => {
    if (Array.isArray(val)) return val.map(x => String(x).trim()).filter(Boolean);
    if (typeof val === 'string') return val.split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
    return [];
  };
  const STOP = new Set('это как что или для при мне было быть который которая которое this that with from have were they then the and you your about into над под при уже еще очень если когда чтобы себя меня а и в на не по с о из у к да но же ли бы то все'.split(' '));
  const tokens = (text) => String(text || '').toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOP.has(w));
  const vectorize = (s) => {
    const t = tokens(s), m = {};
    t.forEach(w => { m[w] = (m[w] || 0) + 1; });
    const norm = Math.sqrt(Object.values(m).reduce((a, b) => a + b * b, 0)) || 1;
    Object.keys(m).forEach(k => { m[k] /= norm; });
    return m;
  };
  const cosine = (a, b) => {
    let s = 0;
    Object.keys(a).forEach(k => { s += (a[k] || 0) * (b[k] || 0); });
    return s;
  };
  function getPeriod() {
    return (S.store && S.store.period && S.store.period()) || { from: '', to: '' };
  }
  function inPeriod(dateStr) {
    if (!dateStr) return true;
    const p = getPeriod();
    if (p.from && dateStr < p.from) return false;
    if (p.to && dateStr > p.to) return false;
    return true;
  }
  function filterByPeriod(items, dateKey = 'date') {
    return (items || []).filter(x => inPeriod(x[dateKey]));
  }
  function normalizeTag(t) {
    return String(t || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }
  function dedupeTags(list) {
    const seen = new Set();
    const out = [];
    (list || []).forEach(t => {
      const n = normalizeTag(t);
      if (!n || seen.has(n)) return;
      seen.add(n);
      out.push(String(t).trim());
    });
    return out;
  }

  return {
    $, esc, uid, today, toast, splitList, tokens, vectorize, cosine, STOP,
    getPeriod, inPeriod, filterByPeriod, normalizeTag, dedupeTags
  };
})();
