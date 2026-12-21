import { useEffect, useId, useState } from "react";
import { KeyRound, Link2, X } from "lucide-react";

interface P2PPairModalProps {
  readonly open: boolean;
  readonly initialHost?: string;
  readonly initialPort?: number;
  readonly busy?: boolean;
  readonly error?: string | null;
  readonly onClose: () => void;
  readonly onSubmit: (params: { host: string; port: number; pin: string; displayName: string }) => void;
}

export function P2PPairModal({
  open,
  initialHost = "",
  initialPort = 8765,
  busy = false,
  error = null,
  onClose,
  onSubmit,
}: P2PPairModalProps) {
  const [host, setHost] = useState(initialHost);
  const [port, setPort] = useState(String(initialPort));
  const [pin, setPin] = useState("");
  const [displayName, setDisplayName] = useState("Gauthier");

  const titleId = useId();
  const hostId = useId();
  const portId = useId();
  const pinId = useId();
  const nameId = useId();

  useEffect(() => {
    if (open) {
      setHost(initialHost);
      setPort(String(initialPort));
      setPin("");
    }
  }, [open, initialHost, initialPort]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="kp2p-modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="kp2p-modal">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="kp2p-header-badge" aria-hidden="true">
              <Link2 size={15} />
            </span>
            <div>
              <h2 id={titleId} className="m-0 text-sm font-bold tracking-[-0.02em]">
                Connecter un PC Kinetik
              </h2>
              <p className="m-0 font-mono text-[10px] tracking-[0.08em] text-ink-muted uppercase">
                Appairage chiffré PIN · HMAC-SHA256
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre d'appairage"
            className="kp2p-close-btn"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsedPort = Number.parseInt(port, 10) || 8765;
            if (!host.trim() || !pin.trim()) return;
            onSubmit({
              host: host.trim(),
              port: parsedPort,
              pin: pin.trim(),
              displayName: displayName.trim() || "Gauthier",
            });
          }}
          className="mt-4 flex flex-col gap-3 text-xs"
        >
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label htmlFor={hostId} className="block font-mono text-[10px] tracking-[0.06em] text-ink-muted uppercase">
                Adresse IP / Hôte
              </label>
              <input
                id={hostId}
                type="text"
                required
                placeholder="192.168.1.42"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                className="kp2p-input mt-1 w-full font-mono"
              />
            </div>
            <div>
              <label htmlFor={portId} className="block font-mono text-[10px] tracking-[0.06em] text-ink-muted uppercase">
                Port
              </label>
              <input
                id={portId}
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="kp2p-input mt-1 w-full font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor={nameId} className="block font-mono text-[10px] tracking-[0.06em] text-ink-muted uppercase">
              Ton nom affiché
            </label>
            <input
              id={nameId}
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="kp2p-input mt-1 w-full"
            />
          </div>

          <div>
            <label htmlFor={pinId} className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.06em] text-ink-muted uppercase">
              <KeyRound size={12} aria-hidden="true" />
              <span>Code PIN à 6 chiffres du PC distant</span>
            </label>
            <input
              id={pinId}
              type="text"
              required
              inputMode="numeric"
              maxLength={6}
              placeholder="482910"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="kp2p-input mt-1 w-full py-2.5 text-center font-mono text-lg font-extrabold tracking-[0.38em]"
            />
          </div>

          {error && (
            <p role="alert" className="kp2p-error m-0">
              {error}
            </p>
          )}

          <div className="mt-1 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="kp2p-btn">
              Annuler
            </button>
            <button
              type="submit"
              disabled={busy || pin.length !== 6 || !host.trim()}
              className="kp2p-btn kp2p-btn-volt"
            >
              {busy ? "Connexion…" : "Appairer & Connecter"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
