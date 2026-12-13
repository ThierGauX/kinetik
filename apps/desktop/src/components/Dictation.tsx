import { useEffect, useRef, useState } from "react";
import type { Model } from "vosk-browser";
import { Mic, Square, Trash2 } from "lucide-react";
import { tr, useLanguage } from "../services/i18n";

type EngineMode = "offline" | "browser";

interface BrowserSpeechEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [alt: number]: { transcript: string };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: BrowserSpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechCtor = new () => BrowserSpeechRecognition;

function getBrowserSpeechCtor(): SpeechCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

let loading: Promise<Model> | undefined;
function loadVoice() {
  return (loading ??= import("vosk-browser")
    .then((v) =>
      v.createModel(
        new URL("/speech/vosk-model-small-fr-0.22.tar.gz", location.href).href,
        -1,
      ),
    )
    .catch((error) => {
      loading = undefined;
      throw error;
    }));
}

export function Dictation({ insert }: { insert: (text: string) => void }) {
  const [lang] = useLanguage();
  const hasBrowserSpeech = Boolean(getBrowserSpeechCtor());
  const [engine, setEngine] = useState<EngineMode>(() =>
    lang === "en" && hasBrowserSpeech ? "browser" : "offline",
  );
  const [state, setState] = useState<"idle" | "loading" | "live" | "final">(
    "idle",
  );
  const [partial, setPartial] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const recorder = useRef<{ stop: () => void; cancel: () => void } | null>(
    null,
  );
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      recorder.current?.cancel();
    };
  }, []);

  async function beginBrowserSpeech() {
    const Ctor = getBrowserSpeechCtor();
    if (!Ctor) {
      setError(
        tr(
          lang,
          "Reconnaissance navigateur indisponible sur cet appareil. Utilise le mode hors-ligne (Vosk).",
          "Browser speech recognition is unavailable here. Use offline mode (Vosk).",
        ),
      );
      return;
    }
    setError("");
    setPartial("");
    const rec = new Ctor();
    rec.lang = lang === "en" ? "en-US" : "fr-FR";
    rec.continuous = true;
    rec.interimResults = true;
    let manualStop = false;

    rec.onresult = (event) => {
      let interim = "";
      let finalChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res?.[0]?.transcript ?? "";
        if (res?.isFinal) finalChunk += transcript + " ";
        else interim += transcript;
      }
      if (finalChunk.trim()) {
        setText((prev) => [prev, finalChunk.trim()].filter(Boolean).join(" "));
      }
      setPartial(interim);
    };

    rec.onerror = (e) => {
      if (e.error !== "aborted" && e.error !== "no-speech") {
        setError(
          tr(
            lang,
            "Micro indisponible ou autorisation refusée.",
            "Microphone unavailable or permission denied.",
          ),
        );
      }
      setState("idle");
      recorder.current = null;
    };

    rec.onend = () => {
      setPartial("");
      if (manualStop || !mounted.current) {
        setState("idle");
        recorder.current = null;
      } else {
        setState("idle");
        recorder.current = null;
      }
    };

    recorder.current = {
      stop: () => {
        manualStop = true;
        setState("final");
        rec.stop();
      },
      cancel: () => {
        manualStop = true;
        rec.abort();
        recorder.current = null;
      },
    };
    try {
      rec.start();
      setState("live");
    } catch {
      setState("idle");
      setError(
        tr(
          lang,
          "Impossible de démarrer la reconnaissance vocale.",
          "Could not start voice recognition.",
        ),
      );
    }
  }

  async function beginOfflineVosk() {
    setState("loading");
    setError("");
    setPartial("");
    let stream: MediaStream | undefined;
    let ctx: AudioContext | undefined;
    const release = () => {
      stream?.getTracks().forEach((t) => t.stop());
      if (ctx && ctx.state !== "closed") void ctx.close();
    };
    try {
      const model = await loadVoice();
      if (!mounted.current) return;
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1 },
        video: false,
      });
      if (!mounted.current) {
        release();
        return;
      }
      const audio = (ctx = new AudioContext({ sampleRate: 16000 }));
      await audio.resume();
      if (!mounted.current) {
        release();
        return;
      }
      const source = audio.createMediaStreamSource(stream);
      const processor = audio.createScriptProcessor(4096, 1, 1);
      const recognizer = new model.KaldiRecognizer(audio.sampleRate);
      let finishing = false;
      const cancel = () => {
        processor.onaudioprocess = null;
        source.disconnect();
        processor.disconnect();
        release();
        recognizer.remove();
        recorder.current = null;
      };
      recognizer.on("result", (message) => {
        if (message.event !== "result") return;
        const words = message.result.text.trim();
        if (words) setText((prev) => [prev, words].filter(Boolean).join(" "));
        setPartial("");
        if (finishing) {
          cancel();
          setState("idle");
        }
      });
      recognizer.on("partialresult", (m) => {
        if (m.event === "partialresult") setPartial(m.result.partial);
      });
      recognizer.on("error", () => {
        cancel();
        setError(
          tr(lang, "Reconnaissance interrompue.", "Recognition interrupted."),
        );
        setState("idle");
      });
      processor.onaudioprocess = (e) =>
        recognizer.acceptWaveform(e.inputBuffer);
      source.connect(processor);
      processor.connect(audio.destination);
      recorder.current = {
        cancel,
        stop: () => {
          finishing = true;
          setState("final");
          processor.onaudioprocess = null;
          release();
          recognizer.retrieveFinalResult();
        },
      };
      setState("live");
    } catch {
      release();
      setState("idle");
      setError(
        tr(
          lang,
          "Dictée hors-ligne indisponible. Vérifie le microphone et son autorisation.",
          "Offline dictation unavailable. Check your microphone and permissions.",
        ),
      );
    }
  }

  const start = () => {
    if (engine === "browser") void beginBrowserSpeech();
    else void beginOfflineVosk();
  };

  return (
    <div className="voice-panel">
      <div className="voice-mode-row">
        <button
          type="button"
          aria-pressed={engine === "offline"}
          disabled={state !== "idle"}
          onClick={() => setEngine("offline")}
        >
          {tr(lang, "Hors-ligne (Vosk FR)", "Offline (Vosk FR)")}
        </button>
        <button
          type="button"
          aria-pressed={engine === "browser"}
          disabled={state !== "idle" || !hasBrowserSpeech}
          onClick={() => setEngine("browser")}
        >
          {tr(
            lang,
            "Navigateur (FR / EN)",
            "Browser Speech (FR / EN)",
          )}
        </button>
      </div>

      <p className="voice-hint">
        {engine === "offline"
          ? tr(
              lang,
              "Reconnaissance 100% locale sur cet appareil (modèle Vosk français).",
              "100% local on-device recognition (bundled French Vosk model).",
            )
          : tr(
              lang,
              "Reconnaissance instantanée via le moteur vocal du navigateur.",
              "Instant speech-to-text via your browser’s speech engine.",
            )}
      </p>

      <div className="tools voice-controls">
        <button
          type="button"
          className="primary voice-mic-btn"
          disabled={state === "loading" || state === "final"}
          onClick={() => (state === "live" ? recorder.current?.stop() : start())}
        >
          {state === "live" ? <Square size={14} /> : <Mic size={14} />}
          <span>
            {state === "live"
              ? tr(lang, "Arrêter l’écoute", "Stop listening")
              : state === "loading"
                ? tr(lang, "Préparation du modèle…", "Loading voice model…")
                : state === "final"
                  ? tr(lang, "Transcription…", "Finalizing…")
                  : tr(lang, "Démarrer le micro", "Start microphone")}
          </span>
        </button>
        {state === "live" && (
          <span className="voice-wave" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        )}
      </div>

      {error && (
        <p className="voice-error" role="alert">
          {error}
        </p>
      )}
      {partial && (
        <p className="voice-partial" aria-live="polite">
          {partial}
        </p>
      )}

      <textarea
        aria-label={tr(lang, "Transcription", "Transcript")}
        placeholder={tr(
          lang,
          "Parle au micro ou relis ton texte avant de l’insérer…",
          "Speak into your mic or edit your transcript before inserting…",
        )}
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />

      <div className="tools">
        <button
          type="button"
          className="primary"
          disabled={state !== "idle" || !text.trim()}
          onClick={() => insert(text)}
        >
          {tr(lang, "Insérer au curseur", "Insert at cursor")}
        </button>
        <button
          type="button"
          disabled={!text && !partial}
          onClick={() => {
            setText("");
            setPartial("");
          }}
        >
          <Trash2 size={13} /> {tr(lang, "Effacer", "Clear")}
        </button>
      </div>
    </div>
  );
}
