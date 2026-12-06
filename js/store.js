// Persistent state & analytics store (localStorage)
(function () {
  const STORAGE_KEY = 'focusforge_pro_v1';

  function isoDateOffset(daysAgo) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().slice(0, 10);
  }

  function createDefaultState() {
    return {
      settings: {
        focusMin: 25,
        shortMin: 5,
        longMin: 15,
        autoStartBreak: false,
        autoStartFocus: false,
        dailyGoalMin: 120,
        theme: 'obsidian',
        ambient: 'off',
        ambientVol: 0.35,
        visualEffect: 'auto',
        soundEnabled: true,
      },
      studySchedule: {
        title: 'Haftalık Ders Çalışma Programı',
        days: ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma'],
        rows: [
          { time: '16:00 - 17:00', cells: ['Matematik', 'Fizik', 'Edebiyat', 'Kimya', 'İngilizce'] },
          { time: '17:30 - 18:30', cells: ['Soru Çözümü', 'Paragraf', 'Matematik', 'Tekrar', 'Deneme'] },
        ],
      },
      pinnedTaskId: 't1',
      tasks: [
        { id: 't1', title: 'TÜBİTAK 4006 proje raporunu gözden geçir', tag: 'Okul', priority: 'high', estPomodoros: 3, donePomodoros: 1, done: false },
        { id: 't2', title: 'Matematik test çözümü (20 soru)', tag: 'Ders', priority: 'med', estPomodoros: 2, donePomodoros: 0, done: false },
        { id: 't3', title: 'Python alıştırmalarını tamamla', tag: 'Kod', priority: 'low', estPomodoros: 2, donePomodoros: 2, done: true },
      ],
      habits: [
        { id: 'h1', title: '30 dk derin odak çalışması', streak: 4, lastDoneDate: isoDateOffset(1), history: [true, false, true, true, true, true, false] },
        { id: 'h2', title: '20 dk İngilizce kelime / okuma', streak: 2, lastDoneDate: isoDateOffset(1), history: [false, true, false, false, true, true, false] },
        { id: 'h3', title: 'Günün planını yaz', streak: 5, lastDoneDate: isoDateOffset(0), history: [true, true, true, true, true, true, true] },
      ],
      flashcards: [
        { id: 'c1', deck: 'Biyoloji', front: 'NAD+ molekülünün temel görevi nedir?', back: 'Hücresel solunumda elektron taşıyıcı koenzim olarak görev yapar.' },
        { id: 'c2', deck: 'Yazılım', front: 'Pomodoro tekniğinde standart odak / mola süresi nedir?', back: '25 dakika odaklanma + 5 dakika kısa mola (her 4 turda 15 dakika uzun mola).' },
        { id: 'c3', deck: 'İngilizce', front: '"Resilience" kelimesinin anlamı nedir?', back: 'Dayanıklılık, zorluklar karşısında çabuk toparlanma gücü.' },
      ],
      notes: '# Hızlı Çalışma Notları\n\n- Odak oturumunda telefon bildirimlerini kapat.\n- Her 4 Pomodoro sonunda 15 dk uzun mola ver.\n- Zor görevi günün ilk oturumuna sabitle.',
      xp: 140,
      countdowns: [
        { id: 'cd1', title: 'TÜBİTAK Proje Teslimi', date: '2026-12-20' },
        { id: 'cd2', title: 'Dönem Sonu Sınavları', date: '2027-01-15' },
      ],
      sessions: [
        { date: isoDateOffset(6), minutes: 50 },
        { date: isoDateOffset(5), minutes: 75 },
        { date: isoDateOffset(4), minutes: 25 },
        { date: isoDateOffset(3), minutes: 100 },
        { date: isoDateOffset(2), minutes: 50 },
        { date: isoDateOffset(1), minutes: 75 },
      ],
    };
  }

  let state = load();

  function mergeState(parsed) {
    const def = createDefaultState();
    const source = parsed && typeof parsed === 'object' ? parsed : {};
    const merged = {
      ...def,
      ...source,
      settings: { ...def.settings, ...(source.settings || {}) },
    };

    if (!merged.studySchedule || typeof merged.studySchedule !== 'object' ||
        !Array.isArray(merged.studySchedule.days) || !Array.isArray(merged.studySchedule.rows)) {
      merged.studySchedule = def.studySchedule;
    }

    if (merged.xp == null || !Number.isFinite(Number(merged.xp))) {
      merged.xp = def.xp;
    } else {
      merged.xp = Math.max(0, Number(merged.xp));
    }
    if (!Array.isArray(merged.countdowns)) {
      merged.countdowns = def.countdowns;
    }

    return merged;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      return mergeState(parsed);
    } catch (_) {
      return createDefaultState();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function getState() { return state; }

  function update(mutator) {
    if (typeof mutator === 'function') {
      mutator(state);
    } else if (mutator && typeof mutator === 'object') {
      state = { ...state, ...mutator };
    }
    save();
    return state;
  }

  function addSession(minutes) {
    const today = isoDateOffset(0);
    state.sessions.push({ date: today, minutes: Math.max(1, Math.round(minutes)) });
    save();
  }

  function getTodayMinutes() {
    const today = isoDateOffset(0);
    return state.sessions
      .filter((s) => s.date === today)
      .reduce((sum, s) => sum + (s.minutes || 0), 0);
  }

  function getWeeklyData() {
    const dayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const date = isoDateOffset(i);
      const d = new Date(date + 'T12:00:00');
      const minutes = state.sessions
        .filter((s) => s.date === date)
        .reduce((sum, s) => sum + (s.minutes || 0), 0);
      out.push({ date, label: dayNames[d.getDay()], minutes });
    }
    return out;
  }

  function addXP(amount) {
    const currentXP = Number.isFinite(Number(state.xp)) ? Number(state.xp) : 0;
    const addedXP = Number(amount);
    state.xp = Math.max(0, currentXP + (Number.isFinite(addedXP) ? addedXP : 0));
    save();
    return getLevelInfo();
  }

  function getLevelInfo() {
    const titles = [
      'Odak Çırağı',
      'Derin Düşünür',
      'Akış Ustası',
      'Zaman Mimarı',
      'FocusForge Efsanesi',
    ];
    const totalXP = Math.max(0, Number.isFinite(Number(state.xp)) ? Number(state.xp) : 0);
    const level = Math.floor(totalXP / 250) + 1;
    const currentXP = totalXP % 250;

    return {
      level,
      title: titles[Math.min(level - 1, titles.length - 1)],
      currentXP,
      nextLevelXP: 250,
      progressPct: Math.round((currentXP / 250) * 100),
    };
  }

  function resetDemo() {
    state = createDefaultState();
    save();
    return state;
  }

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(str) {
    const parsed = JSON.parse(str);
    if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
      throw new Error('Geçersiz yedek dosyası');
    }
    state = mergeState(parsed);
    save();
    return state;
  }

  window.FocusStore = {
    getState,
    update,
    addSession,
    getTodayMinutes,
    getWeeklyData,
    addXP,
    getLevelInfo,
    resetDemo,
    exportJSON,
    importJSON,
  };
})();
