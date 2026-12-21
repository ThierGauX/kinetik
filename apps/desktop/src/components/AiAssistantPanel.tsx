import { useEffect, useRef, useState } from "react";
import { Globe, ArrowUp, ArrowUpRight, BookOpen, Check, Copy, List, Plus, Sparkles, X, GraduationCap } from "lucide-react";
import type { KinetikDocument, RagCitation } from "@kinetik/shared";
import { engineClient, type WikiResult } from "../services/engineClient";
import { tr, useLanguage } from "../services/i18n";
import "../styles/assistant.css";

type Turn = { wiki?: WikiResult; question: string; answer?: string; sources?: readonly RagCitation[]; error?: string };
const threads = new Map<string, Turn[]>();

export function DocumentAssistant({ doc, open, close }: {
  doc: KinetikDocument;
  open: (id: string, block: string) => void;
  close: () => void;
}) {
  const [lang] = useLanguage();
  const t = (fr: string, en: string) => tr(lang, fr, en);
  const [turns, setTurns] = useState(() => threads.get(doc.id) ?? []);
  const [online, setOnline] = useState(false);
  const [phase, setPhase] = useState("");
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(-1);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);
  const busy = !!last && !last.error && !last.answer;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    input.current?.focus();
    return () => el.close();
  }, []);
  useEffect(() => {
    log.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [turns]);

  function save(next: Turn[]) {
    setTurns(next);
    if (!doc.pinCode) threads.set(doc.id, next);
  }

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy) return;
    const past = last?.error ? turns.slice(0, -1) : turns;
    const pending = [...past, { question }];
    setPhase(t("Lancement du modèle", "Starting the model"));
    setTurns(pending);
    setDraft("");
    setCopied(-1);
    try {
      const { ready } = await engineClient.warmup();
      if (!ready) {
        save([...past, { question, error: t("Qwen est indisponible. Vérifie Ollama.", "Qwen is unavailable. Check Ollama.") }]);
        return;
      }
      let wiki: WikiResult | undefined;
      if (online) {
        setPhase(t("Recherche sur Wikipédia", "Searching Wikipedia"));
        wiki = await engineClient.wikipedia(question).catch(() => ({ pages: [], unavailable: true }));
      }
      setPhase(t("Interprétation de la question et rédaction", "Reading your question and writing"));
      const extracts = wiki?.pages.map(page => page.title + " — " + page.extract).join("\n");
      const history = past.slice(-3).map(x => x.question + "\n" + x.answer).join("\n");
      const result = await engineClient.chatWithAi(question, doc, false, history, extracts);
      if (result.providerUnavailable || !result.reply) {
        save([...past, { question, error: t("Qwen est indisponible. Vérifie qu’Ollama fonctionne.", "Qwen is unavailable. Check that Ollama is running.") }]);
      } else {
        save([...past, { question, answer: result.reply, wiki, sources: result.citations }]);
      }
    } catch {
      save([...past, { question, error: t("Le moteur Kinetik ne répond pas.", "Kinetik is not responding.") }]);
    }
  }

  const actions = [
    [List, t("Résumer le cours", "Summarize"), t("Résume ce document en trois points clés.", "Summarize this document in three points.")],
    [BookOpen, t("Expliquer une notion", "Explain a concept"), t("Explique simplement la notion principale avec un exemple.", "Explain the main concept with an example.")],
    [GraduationCap, t("Me faire réviser", "Quiz me"), t("Pose-moi une question sur ce cours et attends ma réponse.", "Ask one question about this document and wait for my answer.")],
  ] as const;

  return <dialog className="ka" ref={dialog} aria-label="Assistant" onCancel={close}
    onClick={e => { if (e.target === dialog.current) close(); }}>
    <section>
      <header><Sparkles size={18}/><strong>Assistant</strong>
        <small>Qwen 2.5 · 3B</small>
        <button disabled={busy || !turns.length} aria-label={t("Nouvelle discussion", "New chat")}
          title={t("Nouvelle discussion", "New chat")} onClick={() => { save([]); setDraft(""); input.current?.focus(); }}><Plus/></button>
        <button aria-label={t("Fermer", "Close")} onClick={close}><X/></button>
      </header>
      <div className="ka-doc"><BookOpen size={15}/><span>{doc.title}</span></div>
      <div className="ka-log" ref={log} role="log">
        {!turns.length && <div className="ka-start">
          <div className="ka-mark"><Sparkles size={29}/></div>
          <h2>{t("On travaille sur quoi ?", "What are we working on?")}</h2>
          <p>{t("Pose une question sur ce document ou choisis une action.", "Ask about this document or choose an action.")}</p>
          {actions.map(([Icon, title, prompt]) => <button key={title} onClick={() => void ask(prompt)}>
            <Icon/>{title}<ArrowUpRight/>
          </button>)}
        </div>}
        {turns.map(({question, answer, error, wiki, sources}, i) => <article key={i}>
          <div className="ka-question">{question}</div>
          {answer ? <>
            <div className="ka-answer">{answer.split(/(\*\*[^*]+\*\*)/g).map((part,k) =>
              k % 2 ? <strong key={k}>{part.slice(2,-2)}</strong> : part)}</div>
            <button className="ka-copy" onClick={async () => {
              try { await navigator.clipboard.writeText(answer); setCopied(i); }
              catch { setCopied(-2-i); }
            }}>{copied === i ? <Check/> : <Copy/>}{copied === i ? t("Copié","Copied") : copied === -2-i ? t("Copie impossible","Copy failed") : t("Copier","Copy")}</button>
            {wiki && <div className="ka-references">
              <small>{wiki.unavailable ? t("Wikipédia indisponible · Réponse locale", "Wikipedia unavailable · Local answer")
                : wiki.pages.length ? t("Wikipédia · Articles consultés", "Wikipedia · Pages consulted")
                : t("Aucun article trouvé · Réponse locale", "No articles found · Local answer")}</small>
              {wiki.pages.map(page => <a key={page.id} href={`https://fr.wikipedia.org/?curid=${page.id}`}
                target="_blank" rel="noopener noreferrer"><Globe size={14}/>{page.title}<ArrowUpRight size={14}/></a>)}
            </div>}
            {!!sources?.length && <details><summary>{t("Passages associés","Related passages")} · {sources.length}</summary>
              {sources.map((s,k) => <button key={k} disabled={!s.documentId || !s.blockId}
                onClick={() => open(s.documentId!, s.blockId!)}><strong>{s.sourceTitle}</strong> {s.excerpt}</button>)}
            </details>}
          </> : error ? <div role="alert">{error}<button onClick={() => void ask(question)}>{t("Réessayer","Retry")}</button></div>
            : <div className="ka-wait" role="status"><i/><i/><i/><span key={phase}>{phase}</span></div>}
        </article>)}
      </div>
      <div className="ka-web">
        <button aria-pressed={online} disabled={busy} onClick={() => setOnline(!online)}>
          <Globe/>{t("Wikipédia","Wikipedia")} {online && <Check/>}
        </button>
        {online && <small>{t("Seuls les mots-clés de ta question sont envoyés à Wikipédia.", "Only your question keywords are sent to Wikipedia.")}</small>}
      </div>
      <form onSubmit={e => { e.preventDefault(); void ask(draft); }}>
        <textarea ref={input} rows={2} placeholder={t("Écris ta question…","Ask a question…")} aria-label="Message"
          value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault(); void ask(draft);
          } }}/>
        <button disabled={busy || !draft.trim()} aria-label={t("Envoyer","Send")}><ArrowUp/></button>
      </form>
      <footer>{t("Modèle local · Vérifie les informations importantes.","Local model · Check important facts.")}</footer>
    </section>
  </dialog>;
}
