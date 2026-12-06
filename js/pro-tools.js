// Pro utilities exposed for the app without ES modules.
(function (root) {
  'use strict';

  function getBadges(state) {
    const data = state && typeof state === 'object' ? state : {};
    const sessions = Array.isArray(data.sessions) ? data.sessions : [];
    const tasks = Array.isArray(data.tasks) ? data.tasks : [];
    const habits = Array.isArray(data.habits) ? data.habits : [];
    const flashcards = Array.isArray(data.flashcards) ? data.flashcards : [];

    const totalFocusMinutes = sessions.reduce((total, session) => {
      const minutes = Number(session && session.minutes);
      return total + (Number.isFinite(minutes) ? Math.max(0, minutes) : 0);
    }, 0);
    const completedTasks = tasks.filter((task) => task && task.done).length;
    const bestStreak = Math.max(
      Number.isFinite(Number(data.streak)) ? Number(data.streak) : 0,
      ...habits.map((habit) => {
        const streak = Number(habit && habit.streak);
        return Number.isFinite(streak) ? streak : 0;
      }),
    );

    return [
      {
        id: 'first_focus',
        icon: 'ico-target',
        title: 'İlk Odak',
        desc: 'İlk odak oturumunu tamamla.',
        unlocked: sessions.length >= 1,
      },
      {
        id: 'century_club',
        icon: 'ico-award',
        title: 'Yüz Dakika Kulübü',
        desc: 'Toplam 100 dakika odaklan.',
        unlocked: totalFocusMinutes >= 100,
      },
      {
        id: 'task_crusher',
        icon: 'ico-check',
        title: 'Görev Ustası',
        desc: 'En az 3 görevi tamamla.',
        unlocked: completedTasks >= 3,
      },
      {
        id: 'habit_master',
        icon: 'ico-flame',
        title: 'Alışkanlık Ustası',
        desc: 'En az 5 günlük seri yakala.',
        unlocked: bestStreak >= 5,
      },
      {
        id: 'card_scholar',
        icon: 'ico-layers',
        title: 'Kart Bilgesi',
        desc: 'En az 5 bilgi kartı oluştur.',
        unlocked: flashcards.length >= 5,
      },
    ];
  }

  function requestNotifyPermission() {
    try {
      if (!root.Notification) return Promise.resolve('unsupported');
      if (root.Notification.permission === 'granted') return Promise.resolve('granted');
      if (root.Notification.permission === 'denied') return Promise.resolve('denied');
      return Promise.resolve(root.Notification.requestPermission()).catch(() => 'denied');
    } catch (_) {
      return Promise.resolve('denied');
    }
  }

  function sendNotification(title, body) {
    try {
      if (!root.Notification || root.Notification.permission !== 'granted') return null;
      return new root.Notification(title || 'FocusForge Pro', { body: body || '' });
    } catch (_) {
      return null;
    }
  }

  function getDaysLeft(dateStr) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!match) return 0;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const targetUTC = Date.UTC(year, month - 1, day);
    const target = new Date(targetUTC);
    if (
      target.getUTCFullYear() !== year ||
      target.getUTCMonth() !== month - 1 ||
      target.getUTCDate() !== day
    ) {
      return 0;
    }

    const today = new Date();
    const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.round((targetUTC - todayUTC) / 86400000);
  }

  function createBreathingController(onTick, onStop) {
    const phases = [
      { phase: 'inhale', label: 'Al', scale: 1.25, seconds: 4 },
      { phase: 'hold', label: 'Tut', scale: 1.25, seconds: 7 },
      { phase: 'exhale', label: 'Ver', scale: 1, seconds: 8 },
    ];
    let timerId = null;
    let running = false;
    let phaseIndex = 0;
    let secondsLeft = phases[0].seconds;

    function tick() {
      if (typeof onTick !== 'function') return;
      const current = phases[phaseIndex];
      try {
        onTick({
          phase: current.phase,
          label: current.label,
          scale: current.scale,
          secondsLeft,
        });
      } catch (_) {}
    }

    function start() {
      if (running) return;
      running = true;
      phaseIndex = 0;
      secondsLeft = phases[phaseIndex].seconds;
      tick();
      if (!running) return;

      timerId = root.setInterval(() => {
        if (secondsLeft > 1) {
          secondsLeft -= 1;
        } else {
          phaseIndex = (phaseIndex + 1) % phases.length;
          secondsLeft = phases[phaseIndex].seconds;
        }
        tick();
      }, 1000);
    }

    function stop() {
      if (!running) return;
      running = false;
      if (timerId !== null) {
        root.clearInterval(timerId);
        timerId = null;
      }
      if (typeof onStop === 'function') {
        try { onStop(); } catch (_) {}
      }
    }

    return {
      start,
      stop,
      isRunning: () => running,
    };
  }

  root.FocusPro = {
    getBadges,
    requestNotifyPermission,
    sendNotification,
    getDaysLeft,
    createBreathingController,
  };
})(typeof window !== 'undefined' ? window : globalThis);
