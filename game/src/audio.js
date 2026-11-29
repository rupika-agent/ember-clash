// Sound effects, all synthesised with Web Audio: no audio files, no network.
// The context is created lazily on the first user gesture (browsers block audio
// before one) and every effect is a short envelope over an oscillator or a
// filtered noise burst.

export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.5;
    master.connect(context.destination);
    return context;
  }

  /** Call from a user gesture (start key, click) so later sounds are allowed. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, freqEnd, duration, type, volume, when = 0) {
    if (!context || muted) return;
    const t0 = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, filterFreq, filterEnd, volume, type = 'lowpass', when = 0) {
    if (!context || muted) return;
    const t0 = context.currentTime + when;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t0);
    if (filterEnd !== filterFreq) filter.frequency.exponentialRampToValueAtTime(Math.max(10, filterEnd), t0 + duration);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
    source.stop(t0 + duration + 0.02);
  }

  const RECIPES = {
    // Short snap + low thump.
    jab() { noise(0.07, 1800, 500, 0.5); tone(190, 90, 0.09, 'sine', 0.55); },
    // Deeper, longer thump.
    kick() { noise(0.12, 900, 220, 0.7); tone(120, 45, 0.16, 'sine', 0.8); },
    // Metallic ping for a blocked hit.
    block() { tone(1250, 900, 0.07, 'square', 0.16); tone(2100, 1600, 0.05, 'triangle', 0.12); },
    // Rising whoosh + crackle for a projectile launch.
    special() { noise(0.28, 500, 3200, 0.45, 'bandpass'); tone(220, 660, 0.22, 'sawtooth', 0.14); },
    // Soft rising puff for a jump.
    jump() { noise(0.12, 400, 1400, 0.16, 'bandpass'); },
    // Quick air burst for a dash.
    dash() { noise(0.1, 900, 2400, 0.22, 'bandpass'); },
    // Two-note bell for round start.
    bell() { tone(880, 880, 0.5, 'sine', 0.3); tone(1318, 1318, 0.4, 'sine', 0.18, 0.02); },
    // Big low boom for a K.O.
    ko() { tone(70, 30, 0.7, 'sine', 0.9); noise(0.5, 500, 90, 0.6); tone(55, 28, 0.9, 'triangle', 0.5, 0.05); },
    // Short rising arpeggio for the match win.
    win() { tone(523, 523, 0.14, 'triangle', 0.25); tone(659, 659, 0.14, 'triangle', 0.25, 0.12); tone(784, 784, 0.3, 'triangle', 0.3, 0.24); },
  };

  return {
    unlock,
    play(name) {
      if (muted) return;
      ensure();
      const recipe = RECIPES[name];
      if (recipe) recipe();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
  };
}
