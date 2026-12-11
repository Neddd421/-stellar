window.S = window.S || {};
S.modules = S.modules || {};
S.modules.sleep = (() => {
  function minsBetween(a, b) {
    if (!a || !b) return null;
    const [ah, am] = a.split(':').map(Number);
    const [bh, bm] = b.split(':').map(Number);
    let m = (bh * 60 + bm) - (ah * 60 + am);
    if (m <= 0) m += 24 * 60;
    return m <= 24 * 60 ? m : null;
  }
  function render(el) {
    const { esc, today, uid } = S.utils;
    const logs = [...(S.store.data().sleepLogs || [])].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    el.innerHTML = `
      <div class="view-head"><div>
        <div class="view-title">Журнал сна</div>
        <div class="view-sub">Отбой, засыпание, подъём, пробуждения, качество. Связка с дневником снов по дате.</div>
      </div></div>
      <div class="card" style="margin-bottom:14px">
        <form onsubmit="return S.modules.sleep.save(event)">
          <div class="form-grid">
            <div class="form-row"><label>Дата утра</label><input type="date" id="slDate" value="${today()}"></div>
            <div class="form-row"><label>Пробуждения (раз)</label><input type="number" id="slWakeN" min="0" max="20" value="0"></div>
          </div>
          <div class="form-grid">
            <div class="form-row"><label>Лёг в постель</label><input type="time" id="slBed" value="23:30"></div>
            <div class="form-row"><label>Заснул</label><input type="time" id="slOnset" value="00:00"></div>
          </div>
          <div class="form-grid">
            <div class="form-row"><label>Подъём</label><input type="time" id="slWake" value="07:00"></div>
            <div class="form-row"><label>Качество сна 1–10</label><input type="number" id="slQual" min="1" max="10" value="6"></div>
          </div>
          <div class="form-grid">
            <div class="form-row"><label>Восстановление 1–10</label><input type="number" id="slRest" min="1" max="10" value="6"></div>
            <div class="form-row"><label>Энергия утром 1–10</label><input type="number" id="slEnergy" min="1" max="10" value="6"></div>
          </div>
          <div class="form-row"><label>Заметки</label><textarea id="slNotes" rows="2"></textarea></div>
          <button class="btn btn-primary" type="submit">Сохранить ночь</button>
        </form>
      </div>
      <div class="card">
        <div class="card-h">История · ${logs.length}</div>
        ${logs.map(l => {
          const dreams = (S.store.data().dreams || []).filter(d => d.date === l.date);
          return `<div class="list-item" style="cursor:default">
            <div style="display:flex;justify-content:space-between"><h3>${esc(l.date)}</h3>
            <span class="tag">${esc(l.durationLabel || '')}</span></div>
            <p>постель ${esc(l.bedTime||'—')} · сон ${esc(l.onset||'—')} · подъём ${esc(l.wakeTime||'—')} · пробуждений ${l.awakenings||0}</p>
            <p>качество ${l.quality??'—'}/10 · восстановление ${l.rest??'—'}/10 · энергия ${l.energy??'—'}/10</p>
            ${dreams.length ? `<p class="view-sub">Снов в этот день: ${dreams.map(d=>esc(d.title||'без названия')).join('; ')}</p>` : ''}
            <button class="btn btn-sm btn-danger" onclick="S.modules.sleep.remove('${l.id}')">Удалить</button>
          </div>`;
        }).join('') || '<div class="empty">Нет записей сна</div>'}
      </div>`;
  }
  function save(e) {
    e.preventDefault();
    const { uid, toast, $ } = S.utils;
    const bed = $('slBed').value, onset = $('slOnset').value, wake = $('slWake').value;
    const mins = minsBetween(onset || bed, wake);
    if (mins == null) { toast('Проверь время'); return false; }
    S.store.updateData(data => {
      data.sleepLogs.unshift({
        id: uid(),
        date: $('slDate').value,
        bedTime: bed, onset, wakeTime: wake,
        minutes: mins,
        durationLabel: `${Math.floor(mins/60)} ч ${mins%60} мин`,
        awakenings: Number($('slWakeN').value)||0,
        quality: Number($('slQual').value),
        rest: Number($('slRest').value),
        energy: Number($('slEnergy').value),
        notes: $('slNotes').value.trim()
      });
    });
    toast('Ночь сохранена');
    S.router.navigate('sleep');
    return false;
  }
  function remove(id) {
    if (!confirm('Удалить?')) return;
    S.store.updateData(data => { data.sleepLogs = data.sleepLogs.filter(x => x.id !== id); });
    S.router.navigate('sleep');
  }
  return { render, save, remove };
})();
