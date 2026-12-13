import { useEffect, useRef, useState } from "react";
import type { Model } from "vosk-browser";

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
  async function begin() {
    setState("loading");
    setError("");
    setPartial("");
    let stream: MediaStream | undefined, ctx: AudioContext | undefined;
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
        setError("Reconnaissance interrompue.");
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
        "Dictée indisponible. Vérifiez le microphone, son autorisation et le modèle français.",
      );
    }
  }
  return (
    <>
      <p>
        Français · reconnaissance sur cet appareil. Le son reste en mémoire
        pendant la dictée.
      </p>
      <div className="tools">
        <button
          className="primary"
          disabled={state === "loading" || state === "final"}
          onClick={() =>
            state === "live" ? recorder.current?.stop() : void begin()
          }
        >
          {state === "live"
            ? "Arrêter"
            : state === "loading"
              ? "Préparation du modèle…"
              : state === "final"
                ? "Transcription…"
                : "Démarrer le micro"}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      <p aria-live="polite">{partial}</p>
      <textarea
        aria-label="Transcription"
        placeholder="Relisez votre texte avant de l’insérer…"
        rows={5}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="tools">
        <button
          disabled={state !== "idle" || !text.trim()}
          onClick={() => insert(text)}
        >
          Insérer au curseur
        </button>
      </div>
    </>
  );
}
