import cherryUrl from "../assets/cherry.wav?inline";
import { preference } from "./preferences";
export const profiles = {
  Clacky: [790, 2470, 0.38, 0.012],
  Creamy: [480, 1290, 0.12, 0.019],
  Thock: [300, 940, 0.19, 0.024],
  Typewriter: [1120, 3380, 0.5, 0.031],
  Glass: [1540, 3060, 0.045, 0.055],
};
export const recordedProfile = "Cherry MX Brown";
let recording: Promise<AudioBuffer> | undefined;

function playRecording(ctx: AudioContext, kind: string) {
  recording ??= ctx.decodeAudioData(
    Uint8Array.from(atob(cherryUrl.split(",")[1]!), (c) => c.charCodeAt(0))
      .buffer,
  );
  return recording.then((buffer) => {
    const pitch =
      kind === "space"
        ? 0.71
        : kind === "enter"
          ? 0.8
          : kind === "delete"
            ? 1.09
            : 1;
    const gain = ctx.createGain();
    gain.gain.value = Number(preference("volume") ?? 45) * 0.019;
    gain.connect(ctx.destination);
    const rate = pitch * (0.97 + Math.random() * 0.06);
    const now = ctx.currentTime;
    for (const release of [false, true]) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(gain);
      source.start(
        now + (release ? (0.063 + Math.random() * 0.023) / rate : 0),
        release ? 0.105 : 0,
        release ? 0.084 : 0.105,
      );
    }
  });
}
let audio: AudioContext | undefined;
const samples = new Map<string, AudioBuffer>();
export function playKey(kind = "letter") {
  try {
    const ctx = (audio ??= new AudioContext({ latencyHint: "interactive" }));
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const profile = preference("profile") || recordedProfile;
    if (profile === recordedProfile) {
      void playRecording(ctx, kind).catch(() => {
        recording = undefined;
      });
      return;
    }
    const [base = 790, high = 2470, snap = 0.38, decay = 0.012] =
      profiles[profile as keyof typeof profiles] ?? profiles.Clacky;
    const variant = Math.floor(Math.random() * 4);
    const id = profile + kind + variant;
    let sample = samples.get(id);
    if (!sample) {
      const f =
        kind === "space"
          ? 0.63
          : kind === "enter"
            ? 0.76
            : kind === "delete"
              ? 1.26
              : 1;
      const rate = ctx.sampleRate;
      sample = ctx.createBuffer(1, Math.floor(rate * 0.24), rate);
      const data = sample.getChannelData(0);
      // Switch, impact sur la plaque, puis remontée du ressort.
      for (const [delay, gain, pitch] of [
        [0, 0.58, 1.55],
        [0.006 + variant * 0.0005, 1, 1],
        [0.059 + variant * 0.005, 0.37, 1.24],
      ] as const) {
        for (let i = Math.floor(delay * rate); i < data.length; i++) {
          const t = i / rate - delay;
          if (t < 0) continue;
          const phase = 2 * Math.PI * f * pitch * t;
          const body =
            Math.sin(base * phase) * 0.34 +
            Math.sin(phase * base * 0.43) * 0.27;
          const tick =
            Math.sin(phase * high) * 0.21 +
            Math.sin(phase * high * 1.41) * 0.11;
          data[i] =
            (data[i] ?? 0) +
            gain *
              Math.min(1, t * 9000) *
              (body * Math.exp(-t / decay) +
                tick * Math.exp(-t / (decay * 0.52)) +
                (Math.random() * 2 - 1) * snap * Math.exp(-t / 0.002));
        }
      }
      samples.set(id, sample);
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = sample;
    source.playbackRate.value = 0.965 + Math.random() * 0.07;
    gain.gain.value = Number(preference("volume") ?? 45) * 0.006;
    source.connect(gain).connect(ctx.destination);
    source.start();
  } catch {
    /* Navigateur sans sortie audio. */
  }
}
const pulses = new WeakMap<Element, Animation>();
export function typingFeedback(event: React.SyntheticEvent, sound: boolean) {
  const field = event.target;
  const input = event.nativeEvent;
  if (
    (field instanceof HTMLElement && field.closest("dialog")) ||
    !(
      field instanceof HTMLElement &&
      field.matches("textarea,input[type=text],input:not([type])")
    ) ||
    (input instanceof InputEvent &&
      (input.isComposing || input.inputType === "insertLineBreak"))
  )
    return;
  if (sound && window.AudioContext) {
    playKey(
      !(input instanceof InputEvent)
        ? "enter"
        : input.inputType.startsWith("delete")
          ? "delete"
          : input.data === " "
            ? "space"
            : "letter",
    );
  }
  if (
    document.documentElement.dataset.motion === "Minimal" ||
    !field.animate ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  if (
    (document.documentElement.dataset.motion === "Expressif" ||
      document.documentElement.dataset.typing !== "Standard") &&
    field instanceof HTMLTextAreaElement &&
    field.classList.contains("kinetik-prose-input") &&
    input instanceof InputEvent &&
    input.inputType === "insertText" &&
    input.data
  )
    revealLetter(field, input.data);
  if (sound) {
    document.querySelectorAll(".key-meter i").forEach((bar, index) => {
      pulses.get(bar)?.cancel();
      pulses.set(
        bar,
        bar.animate(
          [
            { transform: "scaleY(.5)" },
            { transform: "scaleY(" + (1.2 + Math.random()) + ")" },
            { transform: "scaleY(1)" },
          ],
          { duration: 200 + index * 24, easing: "ease-out" },
        ),
      );
    });
  }
  pulses.get(field)?.cancel();
  pulses.set(
    field,
    field.animate(
      [
        { boxShadow: "-3px 0 var(--accent)", transform: "translateY(-0.7px)" },
        { boxShadow: "-3px 0 transparent", transform: "none" },
      ],
      { duration: 240, easing: "ease-out" },
    ),
  );
}

// Mesure la dernière lettre sans modifier le contenu ni la sélection du champ.
function revealLetter(field: HTMLTextAreaElement, letter: string) {
  const end = field.selectionStart;
  if (
    !letter.trim() ||
    letter.length > 2 ||
    end > 4000 ||
    field.value.slice(end - letter.length, end) !== letter
  )
    return;
  const mirror = document.createElement("div");
  const glyph = document.createElement("span");
  const box = field.getBoundingClientRect();
  const css = getComputedStyle(field);
  mirror.setAttribute("aria-hidden", "true");
  Object.assign(mirror.style, {
    position: "fixed",
    pointerEvents: "none",
    overflow: "hidden",
    whiteSpace: "pre-wrap",
    overflowWrap: "break-word",
    visibility: "hidden",
    zIndex: "5",
    top: box.top + "px",
    left: box.left + "px",
    width: field.clientWidth + "px",
    height: field.clientHeight + "px",
    padding: css.padding,
    font: css.font,
    lineHeight: css.lineHeight,
    letterSpacing: css.letterSpacing,
    color: css.color,
  });
  glyph.textContent = letter;
  glyph.style.visibility = "visible";
  glyph.style.display = "inline-block";
  mirror.append(field.value.slice(0, end - letter.length), glyph);
  document.body.append(mirror);
  mirror.scrollTop = field.scrollTop;
  const effect = document.documentElement.dataset.typing;
  const frames: Record<string, Keyframe[]> = {
    Encre: [
      { filter: "blur(4px)", scale: 1.75 },
      { filter: "blur(0px)", opacity: 0 },
    ],
    Rebond: [
      { translate: "0 -10px" },
      { translate: "0 3px" },
      { translate: "0 0", opacity: 0 },
    ],
    Machine: [{ background: "var(--accent)", color: "#111" }, { opacity: 0 }],
    Fondu: [
      { opacity: 1, translate: "-4px 0" },
      { opacity: 0, translate: "0 0" },
    ],
  };
  const animation = glyph.animate(
    frames[effect ?? ""] ?? [
      { transform: "translateY(3px) scale(1.35)", opacity: 0.75 },
      { transform: "none", opacity: 0 },
    ],
    { duration: 240, easing: "ease-out" },
  );
  // Les onglets en arrière-plan peuvent suspendre les événements d’animation.
  window.setTimeout(() => mirror.remove(), 300);
  animation.onfinish = animation.oncancel = () => mirror.remove();
}
