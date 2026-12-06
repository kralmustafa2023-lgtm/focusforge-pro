// FocusForge Pro Main Controller — SVG Icon System, View Transitions & Chrono-Dial FX
(function () {
  const Store = window.FocusStore;
  const Audio = window.FocusAudio;
  const Pro = window.FocusPro;
  const AI = window.FocusAI;
  const FX = window.FocusFX;

  const CIRCUMFERENCE = 2 * Math.PI * 114;
  const VIEW_TITLES = {
    focus: 'Odak Stüdyosu',
    tasks: 'Görevler & Plan',
    study: 'Kartlar & Notlar',
    ai: 'AI & PDF Stüdyo',
    habits: 'Günlük Alışkanlıklar',
    analytics: 'Analiz & Rozetler',
  };

  let timerMode = 'focus';
  let remainingSec = 25 * 60;
  let totalSec = 25 * 60;
  let running = false;
  let tickId = null;
  let completedCycle = 0;
  let taskFilter = 'all';
  let cardIndex = 0;
  let breathCtrl = null;

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function setUseHref(svgEl, symbolId) {
    if (!svgEl) return;
    const use = svgEl.querySelector('use');
    if (use) use.setAttribute('href', '#' + symbolId);
  }

  function showToast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.hidden = true; }, 2800);
  }

  function formatSec(sec) {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = Math.floor(sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function getModeSeconds(mode) {
    const s = Store.getState().settings;
    if (mode === 'short') return s.shortMin * 60;
    if (mode === 'long') return s.longMin * 60;
    return s.focusMin * 60;
  }

  function setMode(mode, autoRun) {
    pauseTimer();
    timerMode = mode;
    totalSec = getModeSeconds(mode);
    remainingSec = totalSec;
    $$('.mode-tab').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    renderTimer();
    if (autoRun) startTimer();
  }

  function renderTimer() {
    $('#timerDisplay').textContent = formatSec(remainingSec);
    document.title = running
      ? `${formatSec(remainingSec)} • FocusForge Pro`
      : 'FocusForge Pro — Deep Work & Study OS';

    const progress = totalSec > 0 ? (totalSec - remainingSec) / totalSec : 0;
    $('#timerRing').style.strokeDashoffset = (CIRCUMFERENCE * (1 - progress)).toFixed(2);
    if (FX) FX.updateDial(progress);

    const card = $('#chronoCard');
    if (card) card.classList.toggle('is-running', running);

    setUseHref($('#playPauseIcon'), running ? 'ico-pause' : 'ico-play');
    $('#startPauseLabel').textContent = running ? 'Duraklat' : 'Başlat';
    $('#timerStateLabel').textContent = running
      ? (timerMode === 'focus' ? 'Derin odak oturumu aktif' : 'Dinlenme molası aktif')
      : 'Hazır • Space ile başlat';

    const dots = $('#sessionDots');
    dots.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const d = document.createElement('span');
      d.className = 's-dot' + (i < (completedCycle % 4) ? ' done' : '');
      dots.appendChild(d);
    }
  }

  function startTimer() {
    if (running) return;
    running = true;
    const s = Store.getState().settings;
    if (s.soundEnabled) Audio.playChime('click');
    if (FX) FX.setAtmosphere({ running: true });
    tickId = setInterval(() => {
      if (remainingSec > 0) {
        remainingSec--;
        renderTimer();
      } else {
        completePhase();
      }
    }, 1000);
    renderTimer();
  }

  function pauseTimer() {
    running = false;
    if (tickId) {
      clearInterval(tickId);
      tickId = null;
    }
    if (FX) FX.setAtmosphere({ running: false });
    renderTimer();
  }

  function completePhase() {
    pauseTimer();
    const st = Store.getState();
    const s = st.settings;

    if (timerMode === 'focus') {
      Store.addSession(s.focusMin);
      const earnedXP = Math.max(10, s.focusMin * 2);
      if (Store.addXP) Store.addXP(earnedXP);
      completedCycle++;
      if (st.pinnedTaskId) {
        Store.update((draft) => {
          const t = draft.tasks.find((x) => x.id === draft.pinnedTaskId);
          if (t) t.donePomodoros = (t.donePomodoros || 0) + 1;
        });
      }
      if (s.soundEnabled) Audio.playChime('focus-end');
      if (FX) FX.celebrate($('#chronoDialWrap'));
      if (Pro) Pro.sendNotification('Odak Oturumu Tamamlandı!', `${s.focusMin} dk (+${earnedXP} XP) kazandın.`);
      showToast(`Harika! ${s.focusMin} dk odak tamamlandı (+${earnedXP} XP).`);
      const nextMode = completedCycle % 4 === 0 ? 'long' : 'short';
      renderAll();
      setMode(nextMode, s.autoStartBreak);
    } else {
      if (s.soundEnabled) Audio.playChime('break-end');
      if (Pro) Pro.sendNotification('Mola Bitti!', 'Yeni odak oturumu için hazırız.');
      showToast('Mola bitti! Yeni odak oturumuna hazırız.');
      renderAll();
      setMode('focus', s.autoStartFocus);
    }
  }

  function switchView(viewName) {
    const apply = () => {
      $$('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.view === viewName));
      $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewName}`));
      $('#viewTitle').textContent = VIEW_TITLES[viewName] || 'FocusForge Pro';
    };
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(apply);
    } else {
      apply();
    }
  }

  function applyTheme(theme) {
    const map = { indigo: 'neon', paper: 'daylight' };
    const normalized = map[theme] || theme || 'obsidian';
    document.documentElement.setAttribute('data-theme', normalized);
    $$('.theme-pill').forEach((b) => b.classList.toggle('active', b.dataset.themeBtn === normalized));
    Store.update((d) => { d.settings.theme = normalized; });
    if (FX) setTimeout(() => FX.refreshThemeRGB(), 30);
  }

  function toggleZenMode() {
    const shell = $('#appShell');
    const on = shell.classList.toggle('zen-mode');
    $('#toggleZenBtn').classList.toggle('active', on);
    if (on) switchView('focus');
    showToast(on ? 'Zen Modu aktif (çıkmak için F)' : 'Normal görünüme dönüldü');
  }

  function renderGoalXPAndBanner() {
    const st = Store.getState();
    const todayMin = Store.getTodayMinutes();
    const goal = st.settings.dailyGoalMin || 120;
    const pct = Math.min(100, Math.round((todayMin / goal) * 100));
    $('#sidebarGoalText').textContent = `${todayMin} / ${goal} dk`;
    $('#sidebarGoalBar').style.width = `${pct}%`;

    if (Store.getLevelInfo) {
      const lv = Store.getLevelInfo();
      $('#levelTitle').textContent = `Sv. ${lv.level} • ${lv.title}`;
      $('#xpText').textContent = `${lv.currentXP} XP`;
      $('#xpBar').style.width = `${lv.progressPct}%`;
    }

    const pinned = st.tasks.find((t) => t.id === st.pinnedTaskId);
    $('#activeTaskBanner').textContent = pinned ? `Odak Görevi: ${pinned.title}` : 'Sabitlenmiş görev yok';
    setUseHref($('#soundIconUse'), st.settings.soundEnabled ? 'ico-bell' : 'ico-bell-off');
  }

  function createTaskRow(task, compact) {
    const st = Store.getState();
    const row = document.createElement('div');
    row.className = 'task-row' + (task.done ? ' is-done' : '') + (st.pinnedTaskId === task.id ? ' pinned' : '');

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!task.done;
    cb.setAttribute('aria-label', task.title);
    cb.addEventListener('change', () => {
      Store.update((d) => {
        const x = d.tasks.find((i) => i.id === task.id);
        if (x) x.done = cb.checked;
      });
      if (cb.checked) {
        if (Store.addXP) Store.addXP(20);
        if (FX) FX.celebrate(cb);
      }
      renderAll();
    });

    const title = document.createElement('span');
    title.className = 'task-title';
    title.textContent = task.title;

    const pBadge = document.createElement('span');
    pBadge.className = `tag-pill mono-num p-${task.priority || 'med'}`;
    pBadge.textContent = `${task.donePomodoros || 0}/${task.estPomodoros || 1} tur`;

    const pinBtn = document.createElement('button');
    pinBtn.className = 'btn-secondary btn-sm inline-ico';
    if (st.pinnedTaskId === task.id) {
      if (FX) pinBtn.appendChild(FX.svgIcon('ico-pin'));
      const s = document.createElement('span');
      s.textContent = 'Sabit';
      pinBtn.appendChild(s);
    } else {
      pinBtn.textContent = 'Odakla';
    }
    pinBtn.addEventListener('click', () => {
      Store.update((d) => { d.pinnedTaskId = d.pinnedTaskId === task.id ? null : task.id; });
      renderAll();
    });

    row.append(cb, title, pBadge, pinBtn);

    if (!compact) {
      if (task.tag) {
        const tag = document.createElement('span');
        tag.className = 'tag-pill';
        tag.textContent = task.tag;
        row.insertBefore(tag, pBadge);
      }
      const delBtn = document.createElement('button');
      delBtn.className = 'btn-danger btn-sm';
      delBtn.setAttribute('aria-label', 'Görevi Sil');
      if (FX) delBtn.appendChild(FX.svgIcon('ico-x'));
      else delBtn.textContent = 'Sil';
      delBtn.addEventListener('click', () => {
        Store.update((d) => {
          d.tasks = d.tasks.filter((i) => i.id !== task.id);
          if (d.pinnedTaskId === task.id) d.pinnedTaskId = null;
        });
        renderAll();
      });
      row.appendChild(delBtn);
    }
    return row;
  }

  function renderTasks() {
    const st = Store.getState();
    const mini = $('#focusTaskList');
    mini.innerHTML = '';
    const activeTasks = st.tasks.filter((t) => !t.done).slice(0, 3);
    if (!activeTasks.length) {
      const empty = document.createElement('div');
      empty.className = 'muted-sm';
      empty.textContent = 'Tüm görevler tamamlandı!';
      mini.appendChild(empty);
    } else {
      activeTasks.forEach((t) => mini.appendChild(createTaskRow(t, true)));
    }

    const full = $('#fullTaskList');
    full.innerHTML = '';
    const filtered = st.tasks.filter((t) => {
      if (taskFilter === 'active') return !t.done;
      if (taskFilter === 'done') return t.done;
      return true;
    });
    $('#taskSummaryCount').textContent = `${filtered.length} görev`;
    filtered.forEach((t) => full.appendChild(createTaskRow(t, false)));
  }

  function renderCountdowns() {
    const list = $('#countdownList');
    if (!list) return;
    const cds = Store.getState().countdowns || [];
    list.innerHTML = '';
    if (!cds.length) {
      const empty = document.createElement('div');
      empty.className = 'muted-sm';
      empty.textContent = 'Henüz hedef eklenmedi.';
      list.appendChild(empty);
      return;
    }
    cds.forEach((c) => {
      const days = Pro ? Pro.getDaysLeft(c.date) : 0;
      const row = document.createElement('div');
      row.className = 'countdown-row';

      const titleSpan = document.createElement('span');
      titleSpan.textContent = c.title;

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.gap = '8px';
      right.style.alignItems = 'center';

      const daysSpan = document.createElement('span');
      daysSpan.className = 'cd-days';
      daysSpan.textContent = days > 0 ? `${days} gün` : days === 0 ? 'Bugün!' : 'Geçti';

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-danger btn-sm';
      delBtn.setAttribute('aria-label', 'Hedefi Sil');
      if (FX) delBtn.appendChild(FX.svgIcon('ico-x'));
      else delBtn.textContent = 'Sil';
      delBtn.addEventListener('click', () => {
        Store.update((d) => { d.countdowns = (d.countdowns || []).filter((x) => x.id !== c.id); });
        renderCountdowns();
      });

      right.append(daysSpan, delBtn);
      row.append(titleSpan, right);
      list.appendChild(row);
    });
  }

  function renderFlashcard() {
    const cards = Store.getState().flashcards;
    const stage = $('#flashcardStage');
    stage.classList.remove('flipped');

    if (!cards.length) {
      $('#cardCounter').textContent = '0 / 0';
      $('#cardDeckBadge').textContent = '-';
      $('#cardFrontText').textContent = 'Henüz kart eklenmedi.';
      $('#cardBackText').textContent = '-';
      return;
    }
    if (cardIndex >= cards.length) cardIndex = 0;
    if (cardIndex < 0) cardIndex = cards.length - 1;
    const c = cards[cardIndex];
    $('#cardCounter').textContent = `${cardIndex + 1} / ${cards.length}`;
    $('#cardDeckBadge').textContent = c.deck || 'Genel';
    $('#cardFrontText').textContent = c.front;
    $('#cardBackText').textContent = c.back;
  }

  function renderHabits() {
    const habits = Store.getState().habits;
    const list = $('#habitList');
    list.innerHTML = '';
    const today = new Date().toISOString().slice(0, 10);

    habits.forEach((h) => {
      const row = document.createElement('div');
      row.className = 'habit-row';

      const left = document.createElement('div');
      const titleEl = document.createElement('strong');
      titleEl.textContent = h.title;
      const streakEl = document.createElement('div');
      streakEl.className = 'muted-sm inline-ico';
      streakEl.style.justifyContent = 'flex-start';
      if (FX) streakEl.appendChild(FX.svgIcon('ico-flame'));
      const stText = document.createElement('span');
      stText.textContent = `${h.streak || 0} gün seri`;
      streakEl.appendChild(stText);
      left.append(titleEl, streakEl);

      const right = document.createElement('div');
      right.className = 'habit-right';

      const days = document.createElement('div');
      days.className = 'habit-days';
      (h.history || [false, false, false, false, false, false, false]).forEach((on) => {
        const dot = document.createElement('span');
        dot.className = 'h-day' + (on ? ' on' : '');
        days.appendChild(dot);
      });

      const doneToday = h.lastDoneDate === today;
      const btn = document.createElement('button');
      btn.className = doneToday ? 'btn-secondary btn-sm' : 'btn-primary btn-sm';
      btn.textContent = doneToday ? 'Bugün Tamam' : 'Tamamla';
      btn.addEventListener('click', () => {
        if (doneToday) return;
        Store.update((d) => {
          const item = d.habits.find((x) => x.id === h.id);
          if (item) {
            item.lastDoneDate = today;
            item.streak = (item.streak || 0) + 1;
            const hist = Array.isArray(item.history) ? item.history.slice(1) : [false, false, false, false, false, false];
            hist.push(true);
            item.history = hist;
          }
        });
        if (Store.addXP) Store.addXP(15);
        if (FX) FX.celebrate(btn);
        showToast('Alışkanlık serisi güncellendi (+15 XP)!');
        renderAll();
      });

      const del = document.createElement('button');
      del.className = 'btn-danger btn-sm';
      del.setAttribute('aria-label', 'Alışkanlığı Sil');
      if (FX) del.appendChild(FX.svgIcon('ico-x'));
      else del.textContent = 'Sil';
      del.addEventListener('click', () => {
        Store.update((d) => { d.habits = d.habits.filter((x) => x.id !== h.id); });
        renderAll();
      });

      right.append(days, btn, del);
      row.append(left, right);
      list.appendChild(row);
    });
  }

  function renderAnalyticsAndBadges() {
    const st = Store.getState();
    const weekly = Store.getWeeklyData();
    const todayMin = Store.getTodayMinutes();
    const weekMin = weekly.reduce((s, d) => s + d.minutes, 0);
    const doneTasks = st.tasks.filter((t) => t.done).length;
    const bestStreak = st.habits.reduce((m, h) => Math.max(m, h.streak || 0), 0);

    $('#statTodayMin').textContent = `${todayMin} dk`;
    $('#statWeekMin').textContent = `${weekMin} dk`;
    $('#statDoneTasks').textContent = `${doneTasks}`;
    $('#statBestStreak').textContent = `${bestStreak} gün`;

    const chart = $('#weeklyChart');
    chart.innerHTML = '';
    const maxVal = Math.max(30, ...weekly.map((d) => d.minutes));
    weekly.forEach((d) => {
      const col = document.createElement('div');
      col.className = 'bar-col';
      const pct = Math.max(4, Math.round((d.minutes / maxVal) * 100));

      const val = document.createElement('span');
      val.className = 'bar-val';
      val.textContent = String(d.minutes);

      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.height = `${pct}%`;

      const lbl = document.createElement('span');
      lbl.className = 'bar-lbl';
      lbl.textContent = d.label;

      col.append(val, fill, lbl);
      chart.appendChild(col);
    });

    if (Pro && Pro.getBadges) {
      const badges = Pro.getBadges(st);
      const unlockedCount = badges.filter((b) => b.unlocked).length;
      $('#badgeCountLabel').textContent = `${unlockedCount} / ${badges.length} açıldı`;
      const grid = $('#badgesGrid');
      grid.innerHTML = '';
      badges.forEach((b) => {
        const card = document.createElement('div');
        card.className = 'badge-card' + (b.unlocked ? ' unlocked' : '');

        const iconWrap = document.createElement('div');
        iconWrap.className = 'badge-icon-wrap';
        if (FX && String(b.icon).startsWith('ico-')) {
          iconWrap.appendChild(FX.svgIcon(b.icon));
        } else {
          iconWrap.textContent = b.icon;
        }

        const title = document.createElement('strong');
        title.textContent = b.title;

        const desc = document.createElement('span');
        desc.className = 'muted-sm';
        desc.textContent = b.desc;

        card.append(iconWrap, title, desc);
        grid.appendChild(card);
      });
    }
  }

  function renderNotes() {
    const notes = Store.getState().notes || '';
    if ($('#quickNoteArea').value !== notes) $('#quickNoteArea').value = notes;
    if ($('#fullNoteArea').value !== notes) $('#fullNoteArea').value = notes;
  }

  function renderAIStatus() {
    if (!AI) return;
    const hasKey = !!AI.getApiKey();
    const badge = $('#groqStatusBadge');
    if (badge) badge.textContent = hasKey ? 'Groq AI Aktif' : 'Yerel Mod (Key Yok)';
  }

  function renderSchedule() {
    const thead = $('#schedHead');
    const tbody = $('#schedBody');
    if (!thead || !tbody) return;
    const sched = Store.getState().studySchedule || { days: ['Pazartesi', 'Salı'], rows: [] };
    thead.innerHTML = '';
    tbody.innerHTML = '';

    const hr = document.createElement('tr');
    const timeTh = document.createElement('th');
    timeTh.textContent = 'Saat';
    hr.appendChild(timeTh);

    (sched.days || []).forEach((day, di) => {
      const th = document.createElement('th');
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'sched-cell-input';
      inp.value = day;
      inp.setAttribute('aria-label', `Gün ${di + 1}`);
      inp.style.fontWeight = '700';
      inp.addEventListener('input', () => {
        Store.update((d) => { if (d.studySchedule?.days) d.studySchedule.days[di] = inp.value; });
      });
      th.appendChild(inp);
      hr.appendChild(th);
    });

    const actTh = document.createElement('th');
    actTh.textContent = '';
    hr.appendChild(actTh);
    thead.appendChild(hr);

    (sched.rows || []).forEach((row, ri) => {
      const tr = document.createElement('tr');
      const timeTd = document.createElement('td');
      const timeInp = document.createElement('input');
      timeInp.type = 'text';
      timeInp.className = 'sched-cell-input sched-time-input';
      timeInp.value = row.time || '';
      timeInp.setAttribute('aria-label', `Saat dilimi ${ri + 1}`);
      timeInp.addEventListener('input', () => {
        Store.update((d) => { if (d.studySchedule?.rows?.[ri]) d.studySchedule.rows[ri].time = timeInp.value; });
      });
      timeTd.appendChild(timeInp);
      tr.appendChild(timeTd);

      (sched.days || []).forEach((_, ci) => {
        const td = document.createElement('td');
        const cellInp = document.createElement('input');
        cellInp.type = 'text';
        cellInp.className = 'sched-cell-input';
        cellInp.value = (row.cells && row.cells[ci]) || '';
        cellInp.setAttribute('aria-label', `Ders hücresi ${ri + 1}-${ci + 1}`);
        cellInp.addEventListener('input', () => {
          Store.update((d) => {
            const target = d.studySchedule?.rows?.[ri];
            if (target) {
              target.cells = target.cells || [];
              target.cells[ci] = cellInp.value;
            }
          });
        });
        td.appendChild(cellInp);
        tr.appendChild(td);
      });

      const delTd = document.createElement('td');
      const delBtn = document.createElement('button');
      delBtn.className = 'btn-danger btn-sm';
      delBtn.setAttribute('aria-label', 'Satırı Sil');
      if (FX) delBtn.appendChild(FX.svgIcon('ico-x'));
      else delBtn.textContent = 'Sil';
      delBtn.addEventListener('click', () => {
        Store.update((d) => {
          if (d.studySchedule?.rows) d.studySchedule.rows.splice(ri, 1);
        });
        renderSchedule();
      });
      delTd.appendChild(delBtn);
      tr.appendChild(delTd);
      tbody.appendChild(tr);
    });
  }

  function renderAll() {
    renderGoalXPAndBanner();
    renderTasks();
    renderCountdowns();
    renderFlashcard();
    renderHabits();
    renderAnalyticsAndBadges();
    renderNotes();
    renderAIStatus();
    renderSchedule();
  }

  const COMMANDS = [
    { name: 'Odak Zamanlayıcıyı Başlat / Duraklat', key: 'Space', run: () => (running ? pauseTimer() : startTimer()) },
    { name: 'Zen Tam Ekran Modu Aç / Kapat', key: 'F', run: toggleZenMode },
    { name: 'Görünüm: Odak & Zamanlayıcı', key: '1', run: () => switchView('focus') },
    { name: 'Görünüm: Görevler & Plan', key: '2', run: () => switchView('tasks') },
    { name: 'Görünüm: Kartlar & Notlar', key: '3', run: () => switchView('study') },
    { name: 'Görünüm: AI & PDF Stüdyo', key: '4', run: () => switchView('ai') },
    { name: 'Görünüm: Alışkanlıklar', key: '5', run: () => switchView('habits') },
    { name: 'Görünüm: Analiz & Rozetler', key: '6', run: () => switchView('analytics') },
    { name: 'Ortam Sesi: Yağmur Akustiği', key: '', run: () => setAmbientUI('rain') },
    { name: 'Ortam Sesi: 14Hz Beta Odak', key: '', run: () => setAmbientUI('binaural') },
    { name: 'Ortam Sesi: Kapat', key: '', run: () => setAmbientUI('off') },
    { name: 'Görsel Efekt: Sese Göre', key: '', run: () => setVisualEffectUI('auto') },
    { name: 'Görsel Efekt: Yağmur', key: '', run: () => setVisualEffectUI('rain') },
    { name: 'Görsel Efekt: Kar Yağışı', key: '', run: () => setVisualEffectUI('snow') },
    { name: 'Görsel Efekt: Ateşböcekleri', key: '', run: () => setVisualEffectUI('fireflies') },
    { name: 'Görsel Efekt: Yıldız Kayması', key: '', run: () => setVisualEffectUI('stars') },
    { name: 'Görsel Efekt: Kapat', key: '', run: () => setVisualEffectUI('off') },
    { name: 'Tema: Arc Dark (Obsidian)', key: '', run: () => applyTheme('obsidian') },
    { name: 'Tema: Neon Studio', key: '', run: () => applyTheme('neon') },
    { name: 'Tema: Daylight Editorial', key: '', run: () => applyTheme('daylight') },
    { name: 'Tema: Emerald Zen', key: '', run: () => applyTheme('emerald') },
  ];

  function setAmbientUI(mode) {
    $('#ambientSelect').value = mode;
    const vol = parseFloat($('#ambientVol').value);
    Store.update((d) => { d.settings.ambient = mode; });
    Audio.setAmbient(mode, vol);
    if (FX) FX.setAtmosphere({ ambient: mode });
  }

  function setVisualEffectUI(effect) {
    const sel = $('#fxSelect');
    if (sel) sel.value = effect;
    Store.update((d) => { d.settings.visualEffect = effect; });
    if (FX) FX.setAtmosphere({ visualEffect: effect });
  }

  function openCmdPalette() {
    $('#cmdModal').hidden = false;
    $('#cmdInput').value = '';
    renderCmdList('');
    $('#cmdInput').focus();
  }

  function renderCmdList(q) {
    const list = $('#cmdList');
    list.innerHTML = '';
    const query = q.trim().toLowerCase();
    COMMANDS.filter((c) => c.name.toLowerCase().includes(query)).forEach((c) => {
      const btn = document.createElement('button');
      btn.className = 'cmd-item';
      const left = document.createElement('span');
      left.textContent = c.name;
      const right = document.createElement('span');
      right.className = 'muted-sm mono-num';
      right.textContent = c.key;
      btn.append(left, right);
      btn.addEventListener('click', () => {
        $('#cmdModal').hidden = true;
        c.run();
      });
      list.appendChild(btn);
    });
  }

  function renderGeneratedQuiz(questions) {
    const out = $('#aiOutputArea');
    out.innerHTML = '';
    if (!questions || !questions.length) {
      const msg = document.createElement('div');
      msg.className = 'muted-sm';
      msg.textContent = 'Quiz oluşturulamadı.';
      out.appendChild(msg);
      return;
    }
    questions.forEach((q, idx) => {
      const box = document.createElement('div');
      box.className = 'quiz-q';

      const qTitle = document.createElement('strong');
      qTitle.textContent = `${idx + 1}. ${q.question}`;
      box.appendChild(qTitle);

      const exp = document.createElement('div');
      exp.className = 'muted-sm';
      exp.hidden = true;

      (q.options || []).forEach((opt, oi) => {
        const btn = document.createElement('button');
        btn.className = 'quiz-opt';
        btn.textContent = opt;
        btn.addEventListener('click', () => {
          box.querySelectorAll('.quiz-opt').forEach((b, bi) => {
            b.disabled = true;
            if (bi === q.answerIndex) b.classList.add('correct');
            else if (bi === oi) b.classList.add('wrong');
          });
          if (oi === q.answerIndex && FX) FX.celebrate(btn);
          exp.textContent = q.explanation || (oi === q.answerIndex ? 'Doğru cevap!' : 'Yanlış cevap.');
          exp.hidden = false;
        });
        box.appendChild(btn);
      });

      box.appendChild(exp);
      out.appendChild(box);
    });
  }

  function bindAIEvents() {
    if (!AI) return;
    $('#saveGroqKeyBtn').addEventListener('click', () => {
      const val = $('#groqKeyInput').value.trim();
      if (!val) return showToast('Lütfen bir Groq API anahtarı girin.');
      AI.setApiKey(val);
      $('#groqKeyInput').value = '';
      renderAIStatus();
      showToast('Groq API anahtarı yalnızca tarayıcına kaydedildi.');
    });

    $('#clearGroqKeyBtn').addEventListener('click', () => {
      AI.clearApiKey();
      renderAIStatus();
      showToast('Groq API anahtarı silindi.');
    });

    $('#pdfFileInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      $('#pdfFileName').textContent = `Okunuyor: ${file.name}...`;
      $('#aiStatusLabel').textContent = 'Dosya taranıyor...';
      try {
        const text = await AI.extractTextFromFile(file);
        $('#aiSourceText').value = text;
        $('#pdfFileName').textContent = `Yüklendi: ${file.name} (${text.length} karakter)`;
        $('#aiStatusLabel').textContent = 'Metin hazır';
        showToast('Dosya başarıyla tarandı!');
      } catch (err) {
        $('#pdfFileName').textContent = 'Dosya okunamadı';
        $('#aiStatusLabel').textContent = 'Hata';
        showToast('Hata: ' + err.message);
      }
    });

    $('#aiGenCardsBtn').addEventListener('click', async () => {
      const text = $('#aiSourceText').value.trim();
      if (!text) return showToast('Önce bir PDF yükle veya metin yapıştır.');
      $('#aiStatusLabel').textContent = 'Kartlar üretiliyor...';
      try {
        const cards = await AI.generateFlashcards(text, 6);
        Store.update((d) => {
          cards.forEach((c, i) => {
            d.flashcards.push({ id: `ai_${Date.now()}_${i}`, deck: c.deck || 'AI Deste', front: c.front, back: c.back });
          });
        });
        renderAll();
        const out = $('#aiOutputArea');
        out.innerHTML = '';
        const info = document.createElement('strong');
        info.textContent = `${cards.length} yeni bilgi kartı "Kartlar & Not" sekmesine eklendi!`;
        out.appendChild(info);
        cards.forEach((c) => {
          const item = document.createElement('div');
          item.className = 'quiz-q';
          const f = document.createElement('strong');
          f.textContent = c.front;
          const b = document.createElement('span');
          b.className = 'muted-sm';
          b.textContent = c.back;
          item.append(f, b);
          out.appendChild(item);
        });
        $('#aiStatusLabel').textContent = 'Tamamlandı';
        if (FX) FX.celebrate($('#aiGenCardsBtn'));
        showToast(`${cards.length} bilgi kartı eklendi!`);
      } catch (err) {
        $('#aiStatusLabel').textContent = 'Hata';
        showToast('Hata: ' + err.message);
      }
    });

    $('#aiGenSummaryBtn').addEventListener('click', async () => {
      const text = $('#aiSourceText').value.trim();
      if (!text) return showToast('Önce bir PDF yükle veya metin yapıştır.');
      $('#aiStatusLabel').textContent = 'Özet çıkarılıyor...';
      try {
        const summary = await AI.generateSummary(text);
        const out = $('#aiOutputArea');
        out.innerHTML = '';
        const pre = document.createElement('div');
        pre.style.whiteSpace = 'pre-wrap';
        pre.textContent = summary;
        out.appendChild(pre);
        $('#aiStatusLabel').textContent = 'Tamamlandı';
      } catch (err) {
        $('#aiStatusLabel').textContent = 'Hata';
        showToast('Hata: ' + err.message);
      }
    });

    $('#aiGenQuizBtn').addEventListener('click', async () => {
      const text = $('#aiSourceText').value.trim();
      if (!text) return showToast('Önce bir PDF yükle veya metin yapıştır.');
      $('#aiStatusLabel').textContent = 'Quiz hazırlanıyor...';
      try {
        const quiz = await AI.generateQuiz(text, 5);
        renderGeneratedQuiz(quiz);
        $('#aiStatusLabel').textContent = 'Quiz hazır';
      } catch (err) {
        $('#aiStatusLabel').textContent = 'Hata';
        showToast('Hata: ' + err.message);
      }
    });

    $('#schedAddRowBtn')?.addEventListener('click', () => {
      Store.update((d) => {
        const s = d.studySchedule;
        if (!s) return;
        s.rows.push({ time: '19:00 - 20:00', cells: s.days.map(() => '') });
      });
      renderSchedule();
    });

    $('#schedAddColBtn')?.addEventListener('click', () => {
      Store.update((d) => {
        const s = d.studySchedule;
        if (!s) return;
        s.days.push('Yeni Gün');
        s.rows.forEach((r) => { r.cells = r.cells || []; r.cells.push(''); });
      });
      renderSchedule();
    });

    $('#schedSaveBtn')?.addEventListener('click', () => {
      Store.update((d) => { d.studySchedule = d.studySchedule; });
      showToast('Ders çalışma tablosu kalıcı olarak kaydedildi!');
    });

    $('#schedCsvBtn')?.addEventListener('click', () => {
      const s = Store.getState().studySchedule;
      if (!s) return;
      const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const lines = [
        ['Saat', ...(s.days || [])].map(esc).join(';'),
        ...(s.rows || []).map((r) => [r.time || '', ...(r.cells || [])].map(esc).join(';')),
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `ders-programi-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
      showToast('Tablo Excel/CSV olarak indirildi!');
    });

    $('#schedPrintBtn')?.addEventListener('click', () => {
      window.print();
    });

    $('#aiCoachBtn')?.addEventListener('click', async () => {
      if (!AI || !AI.generateWeeklyCoachReport) return showToast('AI modülü yüklenemedi.');
      const btn = $('#aiCoachBtn');
      const lbl = $('#aiCoachLabel');
      const out = $('#aiCoachOutput');
      btn.disabled = true;
      if (lbl) lbl.textContent = 'Analiz ediliyor...';
      try {
        const st = Store.getState();
        const weeklyData = Store.getWeeklyData();
        const stats = {
          todayMin: Store.getTodayMinutes(),
          weekMin: weeklyData.reduce((s, d) => s + d.minutes, 0),
          dailyGoalMin: st.settings.dailyGoalMin || 120,
          weeklyData,
          completedTasks: st.tasks.filter((t) => t.done).length,
          totalTasks: st.tasks.length,
          bestStreak: st.habits.reduce((m, h) => Math.max(m, h.streak || 0), 0),
          levelInfo: Store.getLevelInfo ? Store.getLevelInfo() : null,
        };
        const report = await AI.generateWeeklyCoachReport(stats);
        out.textContent = report;
        out.style.color = 'var(--text)';
        showToast('Haftalık AI koç raporu hazır!');
      } catch (err) {
        showToast('Hata: ' + err.message);
      } finally {
        btn.disabled = false;
        if (lbl) lbl.textContent = 'Haftalık Analiz Al';
      }
    });

    $('#schedGenBtn')?.addEventListener('click', async () => {
      const prompt = $('#schedPromptInput').value.trim();
      if (!prompt) return showToast('Lütfen tablo için isteğini yaz veya mikrofonla konuş.');
      if (!AI || !AI.generateStudySchedule) return showToast('AI modülü yüklenemedi.');
      const btn = $('#schedGenBtn');
      const lbl = $('#schedGenLabel');
      btn.disabled = true;
      if (lbl) lbl.textContent = 'Hazırlanıyor...';
      try {
        const cur = Store.getState().studySchedule;
        const nextSched = await AI.generateStudySchedule(prompt, cur);
        Store.update((d) => { d.studySchedule = nextSched; });
        renderSchedule();
        $('#schedPromptInput').value = '';
        if (FX) FX.celebrate(btn);
        showToast('Tablo oluşturuldu ve kaydedildi!');
      } catch (err) {
        showToast('Hata: ' + err.message);
      } finally {
        btn.disabled = false;
        if (lbl) lbl.textContent = 'AI ile Oluştur / Düzenle';
      }
    });

    $('#schedVoiceBtn')?.addEventListener('click', () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return showToast('Tarayıcın sesli dikteyi desteklemiyor; yazarak isteyebilirsin.');
      const rec = new SR();
      const lbl = $('#schedVoiceLabel');
      rec.lang = 'tr-TR';
      rec.interimResults = false;
      if (lbl) lbl.textContent = 'Dinliyor...';
      rec.onresult = (ev) => {
        const text = ev.results?.[0]?.[0]?.transcript || '';
        if (text) $('#schedPromptInput').value = text;
        showToast('Ses alındı! "AI ile Oluştur" butonuna bas.');
      };
      rec.onerror = () => showToast('Mikrofon dinlenemedi.');
      rec.onend = () => { if (lbl) lbl.textContent = 'Konuş'; };
      rec.start();
    });
  }

  function bindEvents() {
    $$('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    $$('[data-jump]').forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.jump)));
    $$('.theme-pill').forEach((btn) => btn.addEventListener('click', () => applyTheme(btn.dataset.themeBtn)));
    $$('.mode-tab').forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode, false)));

    $('#startPauseBtn').addEventListener('click', () => (running ? pauseTimer() : startTimer()));
    $('#resetTimerBtn').addEventListener('click', () => setMode(timerMode, false));
    $('#skipTimerBtn').addEventListener('click', () => setMode(timerMode === 'focus' ? 'short' : 'focus', false));
    $('#toggleZenBtn').addEventListener('click', toggleZenMode);

    $('#toggleNotifyBtn').addEventListener('click', () => {
      if (!Pro) return;
      Pro.requestNotifyPermission().then((res) => {
        showToast(res === 'granted' ? 'Masaüstü bildirimleri aktif!' : 'Bildirim izni: ' + res);
      });
    });

    if (Pro && Pro.createBreathingController) {
      breathCtrl = Pro.createBreathingController(
        (tick) => {
          $('#breathPhase').textContent = `${tick.label} (${tick.secondsLeft} sn)`;
          $('#breathCircle').style.transform = `scale(${tick.scale})`;
        },
        () => { $('#breathingBox').hidden = true; }
      );
      $('#breathingToggleBtn').addEventListener('click', () => {
        if (breathCtrl.isRunning()) {
          breathCtrl.stop();
          $('#breathingBox').hidden = true;
        } else {
          $('#breathingBox').hidden = false;
          breathCtrl.start();
        }
      });
    }

    $('#addCountdownBtn').addEventListener('click', () => {
      const title = window.prompt('Hedef adı (örn: YKS / Final):');
      if (!title || !title.trim()) return;
      const date = window.prompt('Hedef tarih (YYYY-AA-GG):', new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
      if (!date) return;
      Store.update((d) => {
        d.countdowns = d.countdowns || [];
        d.countdowns.push({ id: 'cd_' + Date.now(), title: title.trim(), date: date.trim() });
      });
      renderCountdowns();
    });

    $('#ambientSelect').addEventListener('change', (e) => setAmbientUI(e.target.value));
    $('#fxSelect')?.addEventListener('change', (e) => setVisualEffectUI(e.target.value));
    $('#ambientVol').addEventListener('input', (e) => {
      const vol = parseFloat(e.target.value);
      Store.update((d) => { d.settings.ambientVol = vol; });
      Audio.setVolume(vol);
    });

    $('#toggleSoundBtn').addEventListener('click', () => {
      Store.update((d) => { d.settings.soundEnabled = !d.settings.soundEnabled; });
      renderGoalXPAndBanner();
    });

    $('#openSettingsBtn').addEventListener('click', () => {
      const s = Store.getState().settings;
      $('#setFocusMin').value = s.focusMin;
      $('#setShortMin').value = s.shortMin;
      $('#setLongMin').value = s.longMin;
      $('#setGoalMin').value = s.dailyGoalMin;
      $('#setAutoBreak').checked = !!s.autoStartBreak;
      $('#setAutoFocus').checked = !!s.autoStartFocus;
      $('#settingsModal').hidden = false;
    });
    $('#closeSettingsBtn').addEventListener('click', () => { $('#settingsModal').hidden = true; });
    $('#settingsForm').addEventListener('submit', (e) => {
      e.preventDefault();
      Store.update((d) => {
        d.settings.focusMin = Math.max(1, parseInt($('#setFocusMin').value, 10) || 25);
        d.settings.shortMin = Math.max(1, parseInt($('#setShortMin').value, 10) || 5);
        d.settings.longMin = Math.max(5, parseInt($('#setLongMin').value, 10) || 15);
        d.settings.dailyGoalMin = Math.max(15, parseInt($('#setGoalMin').value, 10) || 120);
        d.settings.autoStartBreak = $('#setAutoBreak').checked;
        d.settings.autoStartFocus = $('#setAutoFocus').checked;
      });
      $('#settingsModal').hidden = true;
      setMode(timerMode, false);
      renderAll();
      showToast('Ayarlar kaydedildi.');
    });

    $('#taskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = $('#taskTitleInput').value.trim();
      if (!title) return;
      const tag = $('#taskTagInput').value.trim();
      const priority = $('#taskPriorityInput').value;
      const est = Math.max(1, parseInt($('#taskEstInput').value, 10) || 1);
      Store.update((d) => {
        d.tasks.unshift({ id: 't_' + Date.now(), title, tag, priority, estPomodoros: est, donePomodoros: 0, done: false });
      });
      $('#taskTitleInput').value = '';
      $('#taskTagInput').value = '';
      renderAll();
    });
    $$('.filter-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        taskFilter = btn.dataset.taskFilter;
        $$('.filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
        renderTasks();
      });
    });

    const onNoteInput = (e) => {
      const val = e.target.value;
      Store.update((d) => { d.notes = val; });
      renderNotes();
    };
    $('#quickNoteArea').addEventListener('input', onNoteInput);
    $('#fullNoteArea').addEventListener('input', onNoteInput);
    $('#copyNotesBtn').addEventListener('click', () => {
      navigator.clipboard?.writeText($('#fullNoteArea').value).then(() => showToast('Notlar panoya kopyalandı!'));
    });

    const toggleFlip = () => $('#flashcardStage').classList.toggle('flipped');
    $('#flashcardStage').addEventListener('click', toggleFlip);
    $('#flashcardStage').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); toggleFlip(); }
    });
    $('#flipCardBtn').addEventListener('click', toggleFlip);
    $('#prevCardBtn').addEventListener('click', () => { cardIndex--; renderFlashcard(); });
    $('#nextCardBtn').addEventListener('click', () => { cardIndex++; renderFlashcard(); });
    $('#cardForm').addEventListener('submit', (e) => {
      e.preventDefault();
      Store.update((d) => {
        d.flashcards.push({
          id: 'c_' + Date.now(),
          deck: $('#cardDeckInput').value.trim(),
          front: $('#cardFrontInput').value.trim(),
          back: $('#cardBackInput').value.trim(),
        });
      });
      cardIndex = Store.getState().flashcards.length - 1;
      e.target.reset();
      renderAll();
      showToast('Yeni bilgi kartı eklendi.');
    });

    $('#habitForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = $('#habitTitleInput').value.trim();
      if (!title) return;
      Store.update((d) => {
        d.habits.push({ id: 'h_' + Date.now(), title, streak: 0, lastDoneDate: '', history: [false, false, false, false, false, false, false] });
      });
      $('#habitTitleInput').value = '';
      renderHabits();
    });

    $('#exportBtn').addEventListener('click', () => {
      const blob = new Blob([Store.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `focusforge-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });
    $('#importInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          Store.importJSON(reader.result);
          applyTheme(Store.getState().settings.theme);
          setMode('focus', false);
          renderAll();
          showToast('Yedek başarıyla yüklendi!');
        } catch (err) {
          showToast('Hata: ' + err.message);
        }
      };
      reader.readAsText(file);
    });
    $('#resetDataBtn').addEventListener('click', () => {
      Store.resetDemo();
      applyTheme(Store.getState().settings.theme);
      setMode('focus', false);
      renderAll();
      showToast('Demo verilerine sıfırlandı.');
    });

    $('#openCmdPalette').addEventListener('click', openCmdPalette);
    $('#cmdInput').addEventListener('input', (e) => renderCmdList(e.target.value));
    $('#cmdModal').addEventListener('click', (e) => { if (e.target.id === 'cmdModal') $('#cmdModal').hidden = true; });
    $('#settingsModal').addEventListener('click', (e) => { if (e.target.id === 'settingsModal') $('#settingsModal').hidden = true; });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCmdPalette();
        return;
      }
      if (e.key === 'Escape') {
        $('#cmdModal').hidden = true;
        $('#settingsModal').hidden = true;
        return;
      }
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space') { e.preventDefault(); running ? pauseTimer() : startTimer(); }
      else if (e.key.toLowerCase() === 'r') setMode(timerMode, false);
      else if (e.key.toLowerCase() === 'f') toggleZenMode();
      else if (e.key === '1') switchView('focus');
      else if (e.key === '2') switchView('tasks');
      else if (e.key === '3') switchView('study');
      else if (e.key === '4') switchView('ai');
      else if (e.key === '5') switchView('habits');
      else if (e.key === '6') switchView('analytics');
    });

    bindAIEvents();
  }

  function init() {
    if (FX) FX.init();
    const s = Store.getState().settings;
    applyTheme(s.theme || 'obsidian');
    $('#ambientVol').value = s.ambientVol ?? 0.35;
    if ($('#fxSelect')) $('#fxSelect').value = s.visualEffect || 'auto';
    if (FX) FX.setAtmosphere({ ambient: s.ambient || 'off', visualEffect: s.visualEffect || 'auto' });
    totalSec = getModeSeconds('focus');
    remainingSec = totalSec;

    // Daily motivation quote from Codex's FocusQuotes module
    if (window.FocusQuotes) {
      let qIdx = 0;
      const showQuote = (q) => {
        if (!q) return;
        const el = $('#quoteText');
        if (el) el.textContent = q.author ? `"${q.text}" — ${q.author}` : q.text;
      };
      showQuote(window.FocusQuotes.getDaily());
      $('#nextQuoteBtn')?.addEventListener('click', () => {
        qIdx++;
        showQuote(window.FocusQuotes.getNext(qIdx));
      });
    }

    bindEvents();
    renderAll();
    renderTimer();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
