// FocusForge Pro — Reactive Atmosphere, Swiss Chrono-Dial & Spotlight FX Engine
(function (root) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reducedMotionQuery = root.matchMedia
    ? root.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  let canvas = null;
  let ctx = null;
  let waveCanvas = null;
  let waveCtx = null;
  let wavePhase = 0;
  let width = 0;
  let height = 0;
  let rafId = null;
  let particles = [];
  let sparks = [];
  let meteors = [];
  let binauralPhase = 0;
  let fxTick = 0;
  let ambientMode = 'off';
  let visualEffect = 'auto';
  let timerRunning = false;
  let particleRGB = '99, 102, 241';
  let dialTickEls = [];
  let pointerX = -999;
  let pointerY = -999;

  function svgIcon(symbolId, extraClass) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', extraClass ? 'ico ' + extraClass : 'ico');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#' + symbolId);
    svg.appendChild(use);
    return svg;
  }

  function refreshThemeRGB() {
    const val = getComputedStyle(document.documentElement).getPropertyValue('--particle-rgb').trim();
    if (val) particleRGB = val;
  }

  function initDialTicks() {
    const group = document.getElementById('dialTicks');
    if (!group) return;
    group.innerHTML = '';
    dialTickEls = [];
    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2;
      const isMajor = i % 5 === 0;
      const rInner = isMajor ? 124 : 126.5;
      const rOuter = isMajor ? 133 : 131;
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', (140 + rInner * Math.cos(angle)).toFixed(2));
      line.setAttribute('y1', (140 + rInner * Math.sin(angle)).toFixed(2));
      line.setAttribute('x2', (140 + rOuter * Math.cos(angle)).toFixed(2));
      line.setAttribute('y2', (140 + rOuter * Math.sin(angle)).toFixed(2));
      if (isMajor) line.setAttribute('class', 'major');
      group.appendChild(line);
      dialTickEls.push(line);
    }
  }

  function updateDial(progress) {
    const clamped = Math.max(0, Math.min(1, progress || 0));
    const litCount = Math.round(clamped * 60);
    for (let i = 0; i < dialTickEls.length; i++) {
      dialTickEls[i].classList.toggle('lit', i < litCount && clamped > 0);
    }
    const orb = document.getElementById('ringOrb');
    if (orb) {
      const angle = clamped * Math.PI * 2;
      orb.setAttribute('cx', (140 + 114 * Math.cos(angle)).toFixed(2));
      orb.setAttribute('cy', (140 + 114 * Math.sin(angle)).toFixed(2));
    }
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(root.devicePixelRatio || 1, 2);
    width = root.innerWidth;
    height = root.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedParticles() {
    const count = width < 640 ? 28 : 56;
    particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: 1 + Math.random() * 2.0,
        a: 0.14 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
        len: 10 + Math.random() * 14,
      });
    }
  }

  function resolveEffectMode() {
    if (visualEffect && visualEffect !== 'auto') return visualEffect;
    if (ambientMode === 'rain') return 'rain';
    if (ambientMode === 'brown') return 'snow';
    if (ambientMode === 'binaural') return 'binaural';
    if (ambientMode === 'cafe') return 'fireflies';
    return 'dust';
  }

  function celebrate(originEl) {
    if (reducedMotionQuery.matches || !canvas) return;
    let ox = width * 0.5;
    let oy = height * 0.45;
    if (originEl && originEl.getBoundingClientRect) {
      const rect = originEl.getBoundingClientRect();
      ox = rect.left + rect.width / 2;
      oy = rect.top + rect.height / 2;
    }
    const palette = ['#6366f1', '#22d3ee', '#10b981', '#f59e0b', '#ec4899'];
    for (let i = 0; i < 28; i++) {
      const ang = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.25;
      const spd = 2.2 + Math.random() * 4.4;
      sparks.push({
        x: ox,
        y: oy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 1.2,
        life: 1,
        decay: 0.018 + Math.random() * 0.014,
        color: palette[i % palette.length],
        size: 2 + Math.random() * 2.5,
      });
    }
    ensureLoop();
  }

  function stepFrame() {
    rafId = null;
    if (!ctx || document.hidden || reducedMotionQuery.matches) return;

    fxTick += 1;
    ctx.clearRect(0, 0, width, height);
    const mode = resolveEffectMode();

    if (mode === 'binaural') {
      binauralPhase += 0.018;
      const cx = width * 0.5;
      const cy = height * 0.48;
      for (let k = 0; k < 3; k++) {
        const radius = 90 + ((binauralPhase * 45 + k * 90) % 270);
        const alpha = Math.max(0, 0.12 * (1 - radius / 360));
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${particleRGB}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    const speedMul = timerRunning ? 1.35 : 0.85;
    if (mode !== 'off') {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = p.x - pointerX;
        const dy = p.y - pointerY;
        const d2 = dx * dx + dy * dy;
        if (d2 < 3600 && d2 > 4) {
          const dist = Math.sqrt(d2);
          p.x += (dx / dist) * 1.1;
          if (mode === 'snow' || mode === 'fireflies') p.y += (dy / dist) * 0.5;
        }

        if (mode === 'rain') {
          p.x -= 1.1 * speedMul;
          p.y += (6.2 + p.r * 1.4) * speedMul;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 1.8, p.y - p.len);
          ctx.strokeStyle = `rgba(147, 197, 253, ${(p.a * 0.95).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
          if (p.y > height - 4) {
            p.y = -14;
            p.x = Math.random() * width;
          }
        } else if (mode === 'snow') {
          p.x += (Math.sin(fxTick * 0.03 + p.phase) * 0.45 + 0.15) * speedMul;
          p.y += (0.85 + p.r * 0.55) * speedMul;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(241, 245, 249, ${(p.a * 1.1).toFixed(3)})`;
          ctx.fill();
        } else if (mode === 'fireflies') {
          p.x += (p.vx + Math.sin(fxTick * 0.02 + p.phase) * 0.35) * speedMul;
          p.y += (p.vy + Math.cos(fxTick * 0.018 + p.phase) * 0.35) * speedMul;
          const pulse = 0.4 + 0.6 * ((Math.sin(fxTick * 0.06 + p.phase) + 1) * 0.5);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1.2 + pulse * 0.9), 0, Math.PI * 2);
          ctx.fillStyle = i % 2 === 0
            ? `rgba(250, 204, 21, ${(p.a * pulse * 1.2).toFixed(3)})`
            : `rgba(52, 211, 153, ${(p.a * pulse * 1.1).toFixed(3)})`;
          ctx.fill();
        } else if (mode === 'stars') {
          const tw = 0.35 + 0.65 * ((Math.sin(fxTick * 0.05 + p.phase) + 1) * 0.5);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.7 + tw * 0.5), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${particleRGB}, ${(p.a * tw * 1.25).toFixed(3)})`;
          ctx.fill();
        } else {
          p.x += p.vx * speedMul;
          p.y += p.vy * speedMul;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${particleRGB}, ${p.a.toFixed(3)})`;
          ctx.fill();
        }

        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
        if (p.y < -16) p.y = height + 12;
        if (p.y > height + 12) p.y = -12;
      }

      if (mode === 'stars' && Math.random() < 0.025 && meteors.length < 2) {
        meteors.push({
          x: width * (0.25 + Math.random() * 0.7),
          y: Math.random() * height * 0.35,
          vx: -8 - Math.random() * 5,
          vy: 4 + Math.random() * 4,
          life: 1,
        });
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.x += m.vx;
        m.y += m.vy;
        m.life -= 0.04;
        if (m.life <= 0) {
          meteors.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * 3, m.y - m.vy * 3);
        ctx.strokeStyle = `rgba(125, 211, 252, ${(m.life * 0.65).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }

    // Celebration sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.11;
      s.life -= s.decay;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Live Audio Waveform Visualizer inside Hero Bento Tile
    if (waveCtx && waveCanvas) {
      const w = waveCanvas.width;
      const h = waveCanvas.height;
      waveCtx.clearRect(0, 0, w, h);
      const bars = 32;
      const gap = 4;
      const barW = Math.max(3, (w - gap * (bars - 1)) / bars);
      const active = timerRunning || ambientMode !== 'off';
      wavePhase += active ? 0.08 : 0.02;
      for (let i = 0; i < bars; i++) {
        const centerDist = 1 - Math.abs((i - (bars - 1) / 2) / ((bars - 1) / 2));
        const amp = active
          ? (0.25 + 0.75 * centerDist) * (0.45 + 0.55 * Math.abs(Math.sin(wavePhase + i * 0.42)))
          : 0.14 + 0.08 * Math.abs(Math.sin(wavePhase + i * 0.3));
        const bh = Math.max(4, amp * (h - 4));
        const x = i * (barW + gap);
        const y = (h - bh) / 2;
        waveCtx.fillStyle = `rgba(${particleRGB}, ${(active ? 0.45 + 0.45 * centerDist : 0.22).toFixed(2)})`;
        waveCtx.fillRect(x, y, barW, bh);
      }
    }

    ensureLoop();
  }

  function ensureLoop() {
    if (rafId !== null || document.hidden || reducedMotionQuery.matches) return;
    rafId = root.requestAnimationFrame(stepFrame);
  }

  function setAtmosphere(state) {
    if (state && typeof state.ambient === 'string') ambientMode = state.ambient;
    if (state && typeof state.visualEffect === 'string') visualEffect = state.visualEffect;
    if (state && typeof state.running === 'boolean') timerRunning = state.running;
    refreshThemeRGB();
    ensureLoop();
  }

  function initSpotlights() {
    document.addEventListener('pointermove', (e) => {
      if (reducedMotionQuery.matches) return;
      pointerX = e.clientX;
      pointerY = e.clientY;
      const card = e.target && e.target.closest ? e.target.closest('.spotlight-card') : null;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(0)}px`);
      card.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(0)}px`);
    }, { passive: true });
  }

  function init() {
    initDialTicks();
    initSpotlights();
    waveCanvas = document.getElementById('audioWaveCanvas');
    if (waveCanvas) {
      waveCanvas.width = 340;
      waveCanvas.height = 36;
      waveCtx = waveCanvas.getContext('2d');
    }
    canvas = document.getElementById('ambientCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    refreshThemeRGB();
    resizeCanvas();
    seedParticles();
    root.addEventListener('resize', () => {
      resizeCanvas();
      seedParticles();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) ensureLoop();
    });
    ensureLoop();
  }

  root.FocusFX = {
    init,
    svgIcon,
    updateDial,
    celebrate,
    setAtmosphere,
    refreshThemeRGB,
  };
})(typeof window !== 'undefined' ? window : globalThis);
