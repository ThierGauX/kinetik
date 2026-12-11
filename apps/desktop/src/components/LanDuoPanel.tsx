import { useId, useState } from "react";
import type { AsyncState, LanSessionStatus } from "@kinetik/shared";
import {
  Download,
  ExternalLink,
  Eye,
  KeyRound,
  MessageSquare,
  RefreshCw,
  Send,
  Share2,
  Upload,
  UserPlus,
  Users,
  Wifi,
} from "lucide-react";

interface LanDuoPanelProps {
  readonly lanState: AsyncState<LanSessionStatus>;
  readonly followingPeerId: string | null;
  readonly onFollowPeer: (peerId: string | null, blockId?: string | null) => void;
  readonly onRefreshLan: () => void;
  readonly onRegeneratePin: () => void;
  readonly onSimulateAubin: () => void;
  readonly onPairWithPin: (pin: string, displayName: string) => void;
  readonly onSendChat: (text: string) => void;
  readonly onUploadSharedFile: (file: File) => void;
  readonly getDownloadUrl: (fileId: string) => string;
}

export function LanDuoPanel({
  lanState,
  followingPeerId,
  onFollowPeer,
  onRefreshLan,
  onRegeneratePin,
  onSimulateAubin,
  onPairWithPin,
  onSendChat,
  onUploadSharedFile,
  getDownloadUrl,
}: LanDuoPanelProps) {
  const [joinPin, setJoinPin] = useState("");
  const [joinName, setJoinName] = useState("Aubin");
  const [chatInput, setChatInput] = useState("");

  const pinInputId = useId();
  const nameInputId = useId();
  const chatInputId = useId();

  if (lanState.status === "loading" || lanState.status === "idle") {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-24 animate-pulse rounded-xl bg-elevated" />
        <div className="h-32 animate-pulse rounded-xl bg-elevated" />
      </div>
    );
  }

  if (lanState.status === "error") {
    return (
      <div
        role="alert"
        className="rounded-xl border border-status-err/40 bg-elevated p-4 text-xs"
      >
        <p className="font-semibold text-status-err">{lanState.title}</p>
        <p className="mt-1 text-text-secondary">{lanState.message}</p>
        <button
          type="button"
          onClick={onRefreshLan}
          className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 font-semibold text-accent-fg"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Activer le radar LAN</span>
        </button>
      </div>
    );
  }

  const lan = lanState.data;

  return (
    <div className="space-y-5 text-xs">
      {/* 1. Carte Session Hôte, Code PIN & Lien Web Live */}
      <section
        aria-labelledby="lan-session-heading"
        className="space-y-2.5 rounded-xl border border-accent/40 bg-accent-soft p-3.5"
      >
        <div className="flex items-center justify-between">
          <h3
            id="lan-session-heading"
            className="flex items-center gap-1.5 font-semibold text-text-primary"
          >
            <Wifi className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Session LAN Active</span>
          </h3>
          <span className="rounded bg-panel px-1.5 py-0.5 font-mono text-[10px] text-accent">
            rev #{lan.documentRevision}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border-subtle bg-panel px-3 py-2">
          <span className="flex items-center gap-1.5 text-text-secondary">
            <KeyRound className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Code PIN :</span>
          </span>
          <div className="flex items-center gap-2">
            <strong className="font-mono text-sm tracking-widest text-accent">
              {lan.pinCode}
            </strong>
            <button
              type="button"
              onClick={onRegeneratePin}
              title="Générer un nouveau code PIN"
              aria-label="Régénérer le code PIN LAN"
              className="rounded p-1 text-text-muted hover:bg-elevated hover:text-text-primary"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        <a
          href={lan.liveWebUrl}
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-lg border border-border-subtle bg-panel px-3 py-2 text-text-primary transition hover:border-accent"
        >
          <span className="truncate font-mono text-[11px]">{lan.liveWebUrl}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
        </a>
      </section>

      {/* 2. Collaborateurs connectés & Mode "Suivre Aubin" */}
      <section aria-labelledby="lan-collabs-heading" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3
            id="lan-collabs-heading"
            className="flex items-center gap-1.5 font-semibold tracking-wider text-text-secondary uppercase"
          >
            <Users className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Collaborateurs ({lan.collaborators.length})</span>
          </h3>
          <button
            type="button"
            onClick={onSimulateAubin}
            className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-elevated px-2 py-1 text-[11px] font-medium text-accent transition hover:border-accent"
            title="Connecter un curseur Duo Aubin pour tester en direct"
          >
            <UserPlus className="h-3 w-3" aria-hidden="true" />
            <span>Connecter Aubin</span>
          </button>
        </div>

        <ul className="space-y-1.5">
          {lan.collaborators.map((collab) => {
            const isSelf = collab.peerId === lan.peerId;
            const isFollowed = followingPeerId === collab.peerId;
            return (
              <li
                key={collab.peerId}
                className="flex items-center justify-between rounded-xl border border-border-subtle bg-elevated px-3 py-2"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: collab.color }}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold text-text-primary">
                      {collab.displayName} {isSelf ? "(Toi)" : ""}
                    </p>
                    <p className="font-mono text-[10px] text-text-muted">
                      {collab.activeBlockId
                        ? `Bloc actif : ${collab.activeBlockId.slice(0, 12)}`
                        : "En lecture"}
                    </p>
                  </div>
                </div>

                {!isSelf && (
                  <button
                    type="button"
                    aria-pressed={isFollowed}
                    onClick={() =>
                      onFollowPeer(
                        isFollowed ? null : collab.peerId,
                        collab.activeBlockId
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                      isFollowed
                        ? "bg-accent text-accent-fg"
                        : "border border-border-subtle bg-panel text-text-secondary hover:border-accent"
                    }`}
                  >
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    <span>{isFollowed ? "Suivi actif" : "Suivre"}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        {/* Appairage rapide par code PIN */}
        <details className="rounded-xl border border-border-subtle bg-elevated/60 p-2.5">
          <summary className="cursor-pointer font-medium text-text-secondary">
            Appairer un nouveau pair avec le code PIN
          </summary>
          <div className="mt-2.5 space-y-2">
            <div>
              <label htmlFor={nameInputId} className="block text-[11px] text-text-muted">
                Prénom du pair
              </label>
              <input
                id={nameInputId}
                type="text"
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border-subtle bg-panel px-2.5 py-1 text-xs text-text-primary"
              />
            </div>
            <div className="flex gap-1.5">
              <label htmlFor={pinInputId} className="sr-only">
                Code PIN à 6 chiffres
              </label>
              <input
                id={pinInputId}
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Code PIN (ex. 482910)"
                value={joinPin}
                onChange={(e) => setJoinPin(e.target.value)}
                className="w-full rounded-lg border border-border-subtle bg-panel px-2.5 py-1 font-mono text-xs text-text-primary"
              />
              <button
                type="button"
                onClick={() => {
                  if (joinPin.trim()) {
                    onPairWithPin(joinPin.trim(), joinName);
                    setJoinPin("");
                  }
                }}
                className="rounded-lg bg-accent px-3 py-1 font-semibold text-accent-fg"
              >
                OK
              </button>
            </div>
          </div>
        </details>
      </section>

      {/* 3. AirDrop LAN : Partage de fichiers éclair */}
      <section aria-labelledby="lan-airdrop-heading" className="space-y-2">
        <div className="flex items-center justify-between">
          <h3
            id="lan-airdrop-heading"
            className="flex items-center gap-1.5 font-semibold tracking-wider text-text-secondary uppercase"
          >
            <Share2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>AirDrop LAN ({lan.sharedFiles.length})</span>
          </h3>

          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-[11px] font-semibold text-accent-fg transition hover:opacity-90">
            <Upload className="h-3 w-3" aria-hidden="true" />
            <span>Envoyer</span>
            <input
              type="file"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  onUploadSharedFile(f);
                  e.target.value = "";
                }
              }}
            />
          </label>
        </div>

        {lan.sharedFiles.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border-subtle p-3 text-center text-[11px] text-text-muted">
            Envoyez un dataset <code>.csv</code>, une image ou un <code>.ipynb</code> à
            vitesse LAN.
          </p>
        ) : (
          <ul className="max-h-28 space-y-1 overflow-y-auto">
            {lan.sharedFiles.map((file) => (
              <li
                key={file.id}
                className="flex items-center justify-between rounded-lg border border-border-subtle bg-elevated px-2.5 py-1.5"
              >
                <div className="truncate pr-2">
                  <p className="truncate font-medium text-text-primary">
                    {file.filename}
                  </p>
                  <p className="text-[10px] text-text-muted">
                    par {file.sender} • {(file.sizeBytes / 1024).toFixed(1)} Ko
                  </p>
                </div>
                <a
                  href={getDownloadUrl(file.id)}
                  download={file.filename}
                  aria-label={`Télécharger ${file.filename}`}
                  className="rounded-md border border-border-subtle bg-panel p-1.5 text-accent hover:border-accent"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4. Mini-Chat LAN temps réel */}
      <section aria-labelledby="lan-chat-heading" className="space-y-2">
        <h3
          id="lan-chat-heading"
          className="flex items-center gap-1.5 font-semibold tracking-wider text-text-secondary uppercase"
        >
          <MessageSquare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
          <span>Chat Duo LAN</span>
        </h3>

        <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-border-subtle bg-elevated/65 p-2.5">
          {lan.chatMessages.map((msg) => (
            <div key={msg.id} className="text-[11px] leading-snug">
              <strong style={{ color: msg.color }}>{msg.author} : </strong>
              <span className="text-text-primary">{msg.text}</span>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (chatInput.trim()) {
              onSendChat(chatInput);
              setChatInput("");
            }
          }}
          className="flex gap-1.5"
        >
          <label htmlFor={chatInputId} className="sr-only">
            Message pour le chat LAN
          </label>
          <input
            id={chatInputId}
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Écrire à Aubin sur le LAN…"
            className="w-full rounded-lg border border-border-subtle bg-elevated px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted"
          />
          <button
            type="submit"
            aria-label="Envoyer le message LAN"
            className="rounded-lg bg-accent px-2.5 py-1.5 text-accent-fg transition hover:opacity-90"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
}
