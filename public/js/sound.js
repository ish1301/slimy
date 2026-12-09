export function createSound() {
  let ctx = null;
  let pulseAt = 0;

  function audio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, duration, type, gainValue) {
    const context = audio();
    if (!context) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function noise(duration, gainValue) {
    const context = audio();
    if (!context) return;
    const count = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, count, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < count; i += 1) data[i] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1200;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start(now);
  }

  function play(name) {
    if (name === "bite") tone(520, 0.09, "sine", 0.08);
    else if (name === "prey") tone(740, 0.1, "triangle", 0.07);
    else if (name === "hiss") noise(0.16, 0.05);
    else if (name === "power") tone(880, 0.12, "square", 0.04);
    else if (name === "die") tone(180, 0.28, "sawtooth", 0.05);
  }

  function pulse(shock, now) {
    if (shock <= 0) {
      pulseAt = 0;
      return;
    }
    if (now < pulseAt) return;
    const gap = 0.22 + (shock / 5) * 0.4;
    pulseAt = now + gap;
    tone(96, 0.07, "sine", 0.06);
  }

  return {
    unlock() {
      audio();
    },
    play,
    pulse,
  };
}
