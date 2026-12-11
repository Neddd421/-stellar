/** STELLAR 1.7 scoring engine. Descriptive indices, not a clinical sleep-quality score. */
window.S = window.S || {};
S.analytics = S.analytics || {};
S.analytics.score = (() => {
  const AXES = [
    { id: 'visual', label: 'Визуальная детализация', short: 'Визуал', icon: '◈', metrics: ['m1','m3','m4','m5','m6','m23','m29','m32','m38'] },
    { id: 'sensory', label: 'Сенсорная насыщенность', short: 'Сенсорика', icon: '✧', metrics: ['m7','m8','m9','m10','m21','m36','m91','m92','m93','m94'] },
    { id: 'lucidity', label: 'Осознанность', short: 'Осознанность', icon: '◎', metrics: ['m12','m19','m30','m98','m99'] },
    { id: 'control', label: 'Контроль и агентность', short: 'Контроль', icon: '⌘', metrics: ['m13','m14','m15','m35','m39','m87','m88','m89','m100'] },
    { id: 'memory', label: 'Воспоминание и память', short: 'Память', icon: '▤', metrics: ['m2','m20','m40','m41'] },
    { id: 'emotion', label: 'Эмоциональная интенсивность', short: 'Эмоции', icon: '♡', metrics: ['m11'] },
    { id: 'immersion', label: 'Погружение и целостность мира', short: 'Погружение', icon: '◉', metrics: ['m16','m18','m25','m28','m33','m42','m44','m46'] }
  ];
  const metricValue = (dream, id) => {
    const item = dream?.metrics?.[id];
    if (!item || item.na || item.val == null || item.val === '') return null;
    const n = Number(item.val);
    return Number.isFinite(n) ? Math.max(1, Math.min(10, n)) : null;
  };
  const to100 = n => Math.round(((n - 1) / 9) * 100);
  function axis(dream, def) {
    const values = def.metrics.map(id => metricValue(dream, id)).filter(v => v != null);
    if (!values.length) return { ...def, score: null, mean: null, count: 0, total: def.metrics.length, coverage: 0 };
    const mean = values.reduce((a,b) => a+b, 0) / values.length;
    return { ...def, score: to100(mean), mean, count: values.length, total: def.metrics.length, coverage: Math.round(values.length / def.metrics.length * 100) };
  }
  function dream(d) {
    const axes = AXES.map(a => axis(d, a));
    const available = axes.filter(a => a.score != null);
    const score = available.length >= 3 ? Math.round(available.reduce((s,a) => s+a.score, 0) / available.length) : null;
    const filled = axes.reduce((s,a) => s+a.count, 0);
    const possible = AXES.reduce((s,a) => s+a.metrics.length, 0);
    return { score, axes, availableAxes: available.length, totalAxes: AXES.length, filled, possible, coverage: Math.round(filled / possible * 100), label: label(score) };
  }
  function label(score) {
    if (score == null) return 'Недостаточно данных';
    if (score >= 85) return 'Очень высокая выраженность';
    if (score >= 70) return 'Высокая выраженность';
    if (score >= 55) return 'Умеренно высокая';
    if (score >= 40) return 'Средняя выраженность';
    if (score >= 25) return 'Умеренно низкая';
    return 'Низкая выраженность';
  }
  function aggregate(dreams) {
    const rows = (dreams || []).map(d => ({ dream: d, result: dream(d) })).filter(x => x.result.score != null);
    const axisStats = AXES.map(def => {
      const vals = rows.map(x => x.result.axes.find(a => a.id === def.id)).filter(a => a && a.score != null);
      return { ...def, score: vals.length ? Math.round(vals.reduce((s,a)=>s+a.score,0)/vals.length) : null, count: vals.length };
    });
    const values = rows.map(x => x.result.score);
    const mean = values.length ? Math.round(values.reduce((a,b)=>a+b,0)/values.length) : null;
    return { count: rows.length, mean, axes: axisStats, rows, best: rows.slice().sort((a,b)=>b.result.score-a.result.score)[0] || null, lowest: rows.slice().sort((a,b)=>a.result.score-b.result.score)[0] || null };
  }
  function legacy16(d) {
    const vals = Array.from({length:16},(_,i)=>metricValue(d,'m'+(i+1))).filter(v=>v!=null);
    return vals.length ? to100(vals.reduce((a,b)=>a+b,0)/vals.length) : null;
  }
  return { AXES, metricValue, axis, dream, label, aggregate, legacy16, to100, version:'1.7' };
})();
if (S.analytics.versions) S.analytics.versions.register('dream-score','1.7',d=>S.analytics.score.dream(d),{description:'Исходная семимерная шкала STELLAR 1.7; сохранена без изменения',stable:true});
