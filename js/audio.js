// Web Audio API synthesized chimes & ambient soundscapes (mobile-safe unlock + clear gain)
(function () {
  let ctx = null;
  let ambientNodes = [];
  let masterGain = null;
  let currentMode = 'off';
  let currentVol = 0.5;
  let unlockBound = false;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  // Unlock AudioContext on first mobile touch/click gesture
  function bindMobileUnlock() {
    if (unlockBound || typeof document === 'undefined') return;
    unlockBound = true;
    const unlock = () => {
      const c = ensureCtx();
      if (c && c.state === 'suspended') {
        c.resume().catch(() => {});
      }
      if (c && c.state === 'running') {
        document.removeEventListener('touchstart', unlock, true);
        document.removeEventListener('pointerdown', unlock, true);
        document.removeEventListener('click', unlock, true);
      }
    };
    document.addEventListener('touchstart', unlock, true);
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('click', unlock, true);
  }
  bindMobileUnlock();

  function stopAmbient() {
    if (masterGain && ctx) {
      try {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.06);
      } catch (_) {}
    }
    const toStop = ambientNodes;
    ambientNodes = [];
    masterGain = null;
    setTimeout(() => {
      toStop.forEach((n) => {
        try { if (n.stop) n.stop(); } catch (_) {}
        try { if (n.disconnect) n.disconnect(); } catch (_) {}
      });
    }, 160);
  }

  function createNoiseBuffer(audioCtx, seconds, type) {
    const len = Math.floor(audioCtx.sampleRate * seconds);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'brown') {
        lastOut = (lastOut + 0.025 * white) / 1.025;
        data[i] = Math.max(-1, Math.min(1, lastOut * 3.8));
      } else {
        data[i] = white * 0.85;
      }
    }
    return buf;
  }

  function startNodes(audioCtx, mode) {
    const gainNode = audioCtx.createGain();
    gainNode.gain.setValueAtTime(0.001, audioCtx.currentTime);
    gainNode.gain.setTargetAtTime(Math.max(0.05, currentVol), audioCtx.currentTime, 0.18);
    gainNode.connect(audioCtx.destination);
    masterGain = gainNode;
    ambientNodes.push(gainNode);

    if (mode === 'rain' || mode === 'brown' || mode === 'cafe') {
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(audioCtx, 4, mode === 'brown' ? 'brown' : 'white');
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      if (mode === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1250;
        filter.Q.value = 0.55;
      } else if (mode === 'brown') {
        filter.type = 'lowpass';
        filter.frequency.value = 420;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 780;
      }

      src.connect(filter);
      filter.connect(gainNode);
      src.start(0);
      ambientNodes.push(src, filter);
    } else if (mode === 'binaural') {
      const merger = audioCtx.createChannelMerger(2);
      const oscL = audioCtx.createOscillator();
      const oscR = audioCtx.createOscillator();
      const subGain = audioCtx.createGain();
      subGain.gain.value = 0.35;

      oscL.type = 'sine';
      oscR.type = 'sine';
      oscL.frequency.value = 200;
      oscR.frequency.value = 214;

      oscL.connect(merger, 0, 0);
      oscR.connect(merger, 0, 1);
      merger.connect(subGain);
      subGain.connect(gainNode);

      oscL.start(0);
      oscR.start(0);
      ambientNodes.push(oscL, oscR, merger, subGain);
    }
  }

  function setAmbient(mode, volume) {
    currentMode = mode || 'off';
    if (typeof volume === 'number' && !Number.isNaN(volume)) {
      currentVol = Math.max(0, Math.min(1, volume));
    }
    stopAmbient();
    if (currentMode === 'off') return;

    const audioCtx = ensureCtx();
    if (!audioCtx) return;

    const targetMode = currentMode;
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().then(() => {
        if (currentMode === targetMode) startNodes(audioCtx, targetMode);
      }).catch(() => {
        if (currentMode === targetMode) startNodes(audioCtx, targetMode);
      });
    } else {
      startNodes(audioCtx, targetMode);
    }
  }

  function setVolume(volume) {
    if (typeof volume !== 'number' || Number.isNaN(volume)) return;
    currentVol = Math.max(0, Math.min(1, volume));
    if (masterGain && ctx && currentMode !== 'off') {
      masterGain.gain.setTargetAtTime(Math.max(0.01, currentVol), ctx.currentTime, 0.06);
    }
  }

  function playChime(type) {
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    const trigger = () => {
      const now = audioCtx.currentTime;
      const notes = type === 'focus-end'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'break-end'
          ? [440, 554.37, 659.25]
          : [680];

      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type === 'click' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.11);

        const dur = type === 'click' ? 0.05 : 0.45;
        const peak = type === 'click' ? 0.09 : 0.24;
        gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
        gain.gain.exponentialRampToValueAtTime(peak, now + idx * 0.11 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + dur);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.11);
        osc.stop(now + idx * 0.11 + dur + 0.02);
      });
    };
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().then(trigger).catch(() => {});
    } else {
      trigger();
    }
  }

  window.FocusAudio = { playChime, setAmbient, setVolume };
})();
