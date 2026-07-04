/** Calendar Module */
window.CalendarModule = {
  events: [],
  currentDate: new Date(),
  view: 'month',

  async render(container) {
    container.innerHTML = '<div class="page-loader"><div class="spinner"></div></div>';
    try {
      this.events = await Api.getEvents();
      this.renderCalendar(container);
    } catch(err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state__title">Błąd</div><div class="empty-state__text">${Utils.escapeHtml(err.message)}</div></div>`;
    }
  },

  renderCalendar(container) {
    const d = this.currentDate;
    container.innerHTML = `
      <div class="calendar-toolbar">
        <div class="calendar-nav">
          <button class="icon-btn" id="cal-prev">←</button>
          <button class="btn btn-secondary btn-sm" id="cal-today">Dziś</button>
          <button class="icon-btn" id="cal-next">→</button>
        </div>
        <div class="calendar-title">${Utils.monthNamePl(d.getMonth())} ${d.getFullYear()}</div>
        <div style="flex:1"></div>
        <div class="view-switch">
          <button class="view-switch__btn ${this.view==='month'?'active':''}" data-view="month">Miesiąc</button>
          <button class="view-switch__btn ${this.view==='week'?'active':''}" data-view="week">Tydzień</button>
          <button class="view-switch__btn ${this.view==='list'?'active':''}" data-view="lista">Lista</button>
        </div>
        <button class="btn btn-primary" id="create-event-btn">+ Wydarzenie</button>
      </div>
      <div id="cal-body"></div>
    `;

    container.querySelector('#cal-prev').onclick = () => { this.currentDate = new Date(d.getFullYear(), d.getMonth()-1, 1); this.renderCalendar(container); };
    container.querySelector('#cal-next').onclick = () => { this.currentDate = new Date(d.getFullYear(), d.getMonth()+1, 1); this.renderCalendar(container); };
    container.querySelector('#cal-today').onclick = () => { this.currentDate = new Date(); this.renderCalendar(container); };
    container.querySelector('#create-event-btn').onclick = () => this.openCreateModal();
    container.querySelectorAll('.view-switch__btn').forEach(b => {
      b.onclick = () => { this.view = b.dataset.view; this.renderCalendar(container); };
    });

    if (this.view === 'list') this.renderList(container.querySelector('#cal-body'));
    else this.renderMonth(container.querySelector('#cal-body'));
  },

  renderMonth(body) {
    const d = this.currentDate;
    const firstDay = new Date(d.getFullYear(), d.getMonth(), 1);
    const lastDay = new Date(d.getFullYear(), d.getMonth()+1, 0);
    let startDow = firstDay.getDay();
    if (startDow === 0) startDow = 7;
    startDow--;

    const days = [];
    for (let i=0; i<startDow; i++) {
      const dd = new Date(firstDay); dd.setDate(dd.getDate()-startDow+i);
      days.push({ date: dd, other: true });
    }
    for (let i=1; i<=lastDay.getDate(); i++) days.push({ date: new Date(d.getFullYear(),d.getMonth(),i), other: false });
    const remaining = 7 - (days.length % 7);
    if (remaining < 7) for (let i=1; i<=remaining; i++) days.push({ date: new Date(d.getFullYear(),d.getMonth()+1,i), other: true });

    const today = new Date();

    body.innerHTML = `
      <div class="cal-month-grid">
        ${Utils.weekdaysPl().map(w=>`<div class="cal-weekday">${w}</div>`).join('')}
        ${days.map(({ date, other }) => {
          const isToday = date.toDateString() === today.toDateString();
          const dateStr = date.toISOString().split('T')[0];
          const dayEvents = this.events.filter(e => e.start_date && e.start_date.split('T')[0] === dateStr);
          return `
            <div class="cal-day ${other?'other-month':''} ${isToday?'today':''}" data-date="${dateStr}">
              <div class="cal-day__num">${date.getDate()}</div>
              ${dayEvents.slice(0,3).map(e=>`
                <div class="cal-event-chip" style="background:${Utils.escapeHtml(e.color||'#3B82F6')}" data-event-id="${e.id}" title="${Utils.escapeHtml(e.title)}">
                  ${Utils.escapeHtml(e.title)}
                </div>`).join('')}
              ${dayEvents.length>3?`<div style="font-size:10px;color:var(--text-tertiary)">+${dayEvents.length-3} więcej</div>`:''}
            </div>`;
        }).join('')}
      </div>`;

    body.querySelectorAll('.cal-day').forEach(el => {
      el.addEventListener('click', (e) => {
        if (!e.target.classList.contains('cal-event-chip')) {
          this.openCreateModal(el.dataset.date);
        }
      });
    });
    body.querySelectorAll('.cal-event-chip').forEach(el => {
      el.addEventListener('click', (e) => { e.stopPropagation(); this.openEventDetail(el.dataset.eventId); });
    });
  },

  renderList(body) {
    const upcoming = this.events.filter(e=>new Date(e.start_date)>=new Date()).sort((a,b)=>new Date(a.start_date)-new Date(b.start_date));
    if (!upcoming.length) { body.innerHTML = `<div class="empty-state"><div class="empty-state__icon">📅</div><div class="empty-state__text">Brak nadchodzących wydarzeń</div></div>`; return; }
    body.innerHTML = `<div class="card" style="padding:0;overflow:hidden">
      <table class="data-table">
        <thead><tr><th>Wydarzenie</th><th>Data</th><th>Czas</th><th>Lokalizacja</th><th>Typ</th><th></th></tr></thead>
        <tbody>
          ${upcoming.map(e=>`<tr style="cursor:pointer" data-eid="${e.id}">
            <td><div style="display:flex;align-items:center;gap:8px"><span style="width:10px;height:10px;border-radius:50%;background:${Utils.escapeHtml(e.color||'#3B82F6')}"></span><strong>${Utils.escapeHtml(e.title)}</strong></div></td>
            <td>${Utils.formatDate(e.start_date)}</td>
            <td>${e.all_day?'Cały dzień':Utils.formatTime(e.start_date)}</td>
            <td>${Utils.escapeHtml(e.location||'-')}</td>
            <td><span class="badge badge-blue">${Utils.escapeHtml(e.type||'spotkanie')}</span></td>
            <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();CalendarModule.deleteEvent('${e.id}')">🗑️</button></td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
    body.querySelectorAll('[data-eid]').forEach(r => r.onclick = () => this.openEventDetail(r.dataset.eid));
  },

  async openEventDetail(eventId) {
    try {
      const event = await Api.getEvent(eventId);
      const overlay = Modal.open(`
        <div class="modal-header">
          <div style="display:flex;align-items:center;gap:8px;flex:1">
            <span style="width:14px;height:14px;border-radius:50%;background:${Utils.escapeHtml(event.color||'#3B82F6')}"></span>
            <div class="modal-title">${Utils.escapeHtml(event.title)}</div>
          </div>
          <button class="icon-btn modal-close-btn">✕</button>
        </div>
        <div class="modal-body">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px">
            <div><div class="field-label">Data i czas</div><div style="font-size:13.5px">${Utils.formatDateTime(event.start_date)}</div></div>
            ${event.location?`<div><div class="field-label">Lokalizacja</div><div style="font-size:13.5px">📍 ${Utils.escapeHtml(event.location)}</div></div>`:''}
          </div>
          ${event.description?`<div class="field-label">Opis</div><p style="font-size:13.5px;margin-bottom:16px">${Utils.escapeHtml(event.description)}</p>`:''}
          <div style="display:flex;gap:10px;margin-top:8px">
            <button class="btn btn-success" id="attend-btn">✅ Obecny</button>
            <button class="btn btn-secondary" id="absent-btn">❌ Nieobecny</button>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-danger-ghost" id="del-event-btn">Usuń</button>
          <button class="btn btn-secondary modal-close-btn">Zamknij</button>
        </div>
      `);
      overlay.querySelector('.modal-close-btn').onclick = () => Modal.close(overlay);
      overlay.querySelector('#attend-btn').onclick = async () => { await Api.setAttendance(eventId,'present'); Toast.success('Zaznaczono obecność'); Modal.close(overlay); };
      overlay.querySelector('#absent-btn').onclick = async () => { await Api.setAttendance(eventId,'absent'); Toast.info('Zaznaczono nieobecność'); Modal.close(overlay); };
      overlay.querySelector('#del-event-btn').onclick = () => { Modal.close(overlay); this.deleteEvent(eventId); };
    } catch(err) { Toast.error(err.message); }
  },

  openCreateModal(dateStr = null) {
    const today = dateStr || new Date().toISOString().split('T')[0];
    const overlay = Modal.open(`
      <div class="modal-header"><div class="modal-title">Nowe wydarzenie</div><button class="icon-btn modal-close-btn">✕</button></div>
      <div class="modal-body">
        <div class="field"><label class="field-label">Tytuł *</label><input class="field-input" id="ce-title"></div>
        <div class="field"><label class="field-label">Opis</label><textarea class="field-textarea" id="ce-desc" style="min-height:70px"></textarea></div>
        <div class="field-row">
          <div class="field"><label class="field-label">Typ</label><select class="field-input" id="ce-type">
            <option value="meeting">Spotkanie</option><option value="session">Sesja</option><option value="duty">Dyżur</option><option value="event">Wydarzenie</option><option value="vote">Głosowanie</option>
          </select></div>
          <div class="field"><label class="field-label">Kolor</label>
            <div class="color-swatches">
              ${['#3B82F6','#10B981','#EF4444','#F59E0B','#8B5CF6','#EC4899'].map(c=>`<div class="color-swatch" style="background:${c}" data-color="${c}"></div>`).join('')}
            </div>
          </div>
        </div>
        <div class="field-row">
          <div class="field"><label class="field-label">Data rozpoczęcia *</label><input type="datetime-local" class="field-input" id="ce-start" value="${today}T09:00"></div>
          <div class="field"><label class="field-label">Data zakończenia</label><input type="datetime-local" class="field-input" id="ce-end" value="${today}T10:00"></div>
        </div>
        <div class="field"><label class="field-label">Lokalizacja</label><input class="field-input" id="ce-location"></div>
        <div class="field"><label class="field-label">Komisja</label><select class="field-input" id="ce-commission">
          <option value="">Brak</option>${State.commissions.map(c=>`<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`).join('')}
        </select></div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-secondary modal-close-btn">Anuluj</button>
        <button class="btn btn-primary" id="ce-save-btn">Utwórz</button>
      </div>
    `);

    let selectedColor = '#3B82F6';
    overlay.querySelector('.color-swatches').querySelectorAll('.color-swatch').forEach(sw => {
      sw.onclick = () => { overlay.querySelectorAll('.color-swatch').forEach(s=>s.classList.remove('selected')); sw.classList.add('selected'); selectedColor = sw.dataset.color; };
    });
    overlay.querySelector('.color-swatch').classList.add('selected');
    overlay.querySelectorAll('.modal-close-btn').forEach(b => b.onclick = () => Modal.close(overlay));
    overlay.querySelector('#ce-save-btn').onclick = async () => {
      const title = overlay.querySelector('#ce-title').value.trim();
      if (!title) { Toast.error('Tytuł jest wymagany'); return; }
      try {
        await Api.createEvent({ title, description: overlay.querySelector('#ce-desc').value, type: overlay.querySelector('#ce-type').value, start_date: overlay.querySelector('#ce-start').value, end_date: overlay.querySelector('#ce-end').value || null, location: overlay.querySelector('#ce-location').value, color: selectedColor, commission_id: overlay.querySelector('#ce-commission').value || null });
        Toast.success('Wydarzenie dodane');
        this.events = await Api.getEvents();
        Modal.close(overlay);
        this.renderCalendar(document.getElementById('content'));
      } catch(err) { Toast.error(err.message); }
    };
  },

  async deleteEvent(eventId) {
    Modal.confirm('Usuń wydarzenie', 'Czy na pewno chcesz usunąć to wydarzenie?', async () => {
      try { await Api.deleteEvent(eventId); this.events = this.events.filter(e=>e.id!==eventId); this.renderCalendar(document.getElementById('content')); Toast.success('Wydarzenie usunięte'); } catch(err) { Toast.error(err.message); }
    });
  }
};
