// Generated sound only: short WebAudio blips and thuds, no audio files. The context is created
// lazily on the first user gesture (browsers refuse sound before one) and every call is guarded,
// so a muted or blocked context can never break the game. M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensureContext() {
    if (context !== null) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, type, gain, slideTo) {
    if (muted) return;
    const ctx = ensureContext();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      const now = ctx.currentTime;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + seconds);
      amp.gain.setValueAtTime(gain, now);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + seconds);
    } catch {
      // Sound is decoration: never let it take the game down.
    }
  }

  function noise(seconds, gain, filterFreq) {
    if (muted) return;
    const ctx = ensureContext();
    if (ctx === null) return;
    try {
      if (ctx.state === 'suspended') ctx.resume();
      const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const amp = ctx.createGain();
      amp.gain.value = gain;
      source.connect(filter);
      filter.connect(amp);
      amp.connect(ctx.destination);
      source.start();
    } catch {
      // Same rule as tone(): decoration only.
    }
  }

  return {
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** Play a named effect: swing, gather, craft, eat, cook, hurt, kill, day, night, over. */
    play(name) {
      if (name === 'swing') noise(0.08, 0.05, 1800);
      else if (name === 'gather') { tone(520, 0.09, 'triangle', 0.08, 780); noise(0.05, 0.04, 2400); }
      else if (name === 'craft') { tone(392, 0.1, 'triangle', 0.09); tone(587, 0.14, 'triangle', 0.07); }
      else if (name === 'eat') tone(300, 0.12, 'sine', 0.09, 190);
      else if (name === 'cook') tone(660, 0.16, 'sine', 0.08, 880);
      else if (name === 'hurt') { tone(150, 0.16, 'sawtooth', 0.1, 80); noise(0.1, 0.07, 700); }
      else if (name === 'kill') { tone(220, 0.12, 'square', 0.07, 110); noise(0.12, 0.06, 900); }
      else if (name === 'day') { tone(523, 0.14, 'sine', 0.07); tone(784, 0.2, 'sine', 0.06); }
      else if (name === 'night') tone(196, 0.4, 'sine', 0.08, 147);
      else if (name === 'over') tone(330, 0.6, 'sine', 0.09, 110);
    },
  };
}
