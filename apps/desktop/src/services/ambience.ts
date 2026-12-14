// Short overlapping filtered noise layers, generated locally after a user gesture.
export const ambiences = [
  "Pluie",
  "Café",
  "Forêt",
  "Bibliothèque",
  "Bruit blanc",
] as const;
type Ambience = (typeof ambiences)[number];
let context: AudioContext | undefined;
let main: GainNode | undefined;
let pulse: number | undefined;
let selected: Ambience | undefined;
let level = 25;
export const soundscape = () => ({ selected, level });
export function mix(value: number) {
  level = value;
  if (main)
    main.gain.setTargetAtTime(level / 100, main.context.currentTime, 0.08);
}
export function ambient(name?: Ambience) {
  if (pulse) clearInterval(pulse);
  if (context) {
    const old = context;
    main?.gain.setTargetAtTime(0, old.currentTime, 0.03);
    setTimeout(() => void old.close(), 180);
  }
  context = undefined;
  main = undefined;
  selected = name;
  if (!name) return;
  const ctx = (context = new AudioContext());
  const bus = (main = ctx.createGain());
  bus.connect(ctx.destination);
  bus.gain.value = 0;
  mix(level);
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  function noise(hz: number, gain: number, duration = 0) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      amp = ctx.createGain();
    src.buffer = buffer;
    src.loop = true;
    filter.type = hz ? "bandpass" : "allpass";
    filter.frequency.value = hz;
    src.connect(filter).connect(amp).connect(bus);
    amp.gain.value = gain;
    src.start(0, Math.random() * 3);
    if (duration) {
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      src.stop(ctx.currentTime + duration);
    }
  }
  const [freq, gain] = (
    {
      Pluie: [2700, 0.35],
      Café: [460, 0.56],
      Forêt: [710, 0.26],
      Bibliothèque: [180, 0.24],
      "Bruit blanc": [0, 0.09],
    } as const
  )[name];
  noise(freq, gain);
  if (!freq) return;
  pulse = window.setInterval(
    () => {
      if (name === "Forêt") {
        const osc = ctx.createOscillator(),
          amp = ctx.createGain(),
          now = ctx.currentTime;
        osc.frequency.value = 1750 + Math.random() * 1000;
        osc.frequency.linearRampToValueAtTime(3100, now + 0.12);
        amp.gain.value = 0;
        amp.gain.linearRampToValueAtTime(0.028, now + 0.025);
        amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
        osc.connect(amp).connect(bus);
        osc.start();
        osc.stop(now + 0.22);
      } else if (name === "Pluie")
        noise(1100 + Math.random() * 4000, 0.18, 0.09);
      else if (name === "Café") noise(250 + Math.random() * 800, 0.32, 0.6);
      else noise(2100, 0.09, 0.38);
    },
    name === "Pluie"
      ? 83
      : name === "Café"
        ? 275
        : name === "Forêt"
          ? 3200
          : 5800,
  );
}
