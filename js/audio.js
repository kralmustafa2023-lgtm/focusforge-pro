// Web Audio API synthesized chimes & ambient soundscapes (zero external assets)
(function () {
  let ctx = null;
  let ambientNodes = [];
  let masterGain = null;
  let currentMode = 'off';
  let currentVol = 0.35;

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

  function stopAmbient() {
    if (masterGain && ctx) {
      try {
        masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
      } catch (_) {}
    }
    const toStop = ambientNodes;
    ambientNodes = [];
    setTimeout(() => {
      toStop.forEach((n) => {
        try { if (n.stop) n.stop(); } catch (_) {}
        try { if (n.disconnect) n.disconnect(); } catch (_) {}
      });
    }, 180);
  }

  function createNoiseBuffer(audioCtx, seconds, type) {
    const len = Math.floor(audioCtx.sampleRate * seconds);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'brown') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.2;
      } else {
        data[i] = white * 0.5;
      }
    }
    return buf;
  }

  function setAmbient(mode, volume) {
    currentMode = mode || 'off';
    if (typeof volume === 'number') currentVol = Math.max(0, Math.min(1, volume));
    stopAmbient();
    if (currentMode === 'off') return;

    const audioCtx = ensureCtx();
    if (!audioCtx) return;

    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.001, audioCtx.currentTime);
    masterGain.gain.setTargetAtTime(currentVol * 0.65, audioCtx.currentTime, 0.25);
    masterGain.connect(audioCtx.destination);
    ambientNodes.push(masterGain);

    if (currentMode === 'rain' || currentMode === 'brown' || currentMode === 'cafe') {
      const src = audioCtx.createBufferSource();
      src.buffer = createNoiseBuffer(audioCtx, 4, currentMode === 'brown' ? 'brown' : 'white');
      src.loop = true;

      const filter = audioCtx.createBiquadFilter();
      if (currentMode === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 0.7;
      } else if (currentMode === 'brown') {
        filter.type = 'lowpass';
        filter.frequency.value = 340;
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 620;
      }

      src.connect(filter);
      filter.connect(masterGain);
      src.start();
      ambientNodes.push(src, filter);
    } else if (currentMode === 'binaural') {
      const merger = audioCtx.createChannelMerger(2);
      const oscL = audioCtx.createOscillator();
      const oscR = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      gain.gain.value = 0.22;

      oscL.type = 'sine';
      oscR.type = 'sine';
      oscL.frequency.value = 200;
      oscR.frequency.value = 214; // 14 Hz Beta focus wave

      oscL.connect(merger, 0, 0);
      oscR.connect(merger, 0, 1);
      merger.connect(gain);
      gain.connect(masterGain);

      oscL.start();
      oscR.start();
      ambientNodes.push(oscL, oscR, merger, gain);
    }
  }

  function setVolume(volume) {
    currentVol = Math.max(0, Math.min(1, volume));
    if (masterGain && ctx && currentMode !== 'off') {
      masterGain.gain.setTargetAtTime(currentVol * 0.65, ctx.currentTime, 0.08);
    }
  }

  function playChime(type) {
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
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
      const peak = type === 'click' ? 0.06 : 0.18;
      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(peak, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + dur);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + dur + 0.02);
    });
  }

  window.FocusAudio = { playChime, setAmbient, setVolume };
})();
