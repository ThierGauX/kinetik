import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowUpRight, BookOpen, Search, X } from "lucide-react";
import { engineClient, type WikiResult } from "../services/engineClient";
import { tr, useLanguage } from "../services/i18n";
import "../styles/assistant.css";

export function WikipediaDrawer({ close }: { close: () => void }) {
  const [lang] = useLanguage();
  const t = (fr: string, en: string) => tr(lang, fr, en);
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [result, setResult] = useState<WikiResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<WikiResult["pages"][number] | null>(null);
  const [article, setArticle] = useState<Awaited<ReturnType<typeof engineClient.wikipediaArticle>> | null>(null);
  const reader = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    input.current?.focus();
    return () => el.close();
  }, []);

  async function read(page: WikiResult["pages"][number]) {
    const id = ++requestId.current;
    setSelected(page);
    setArticle(null);
    const response = await engineClient.wikipediaArticle(page.id).catch(() => ({ unavailable: true } as const));
    if (requestId.current === id) setArticle(response);
  }

  useEffect(() => {
    if (selected) reader.current?.focus();
  }, [selected]);

  async function search(text: string) {
    const term = text.trim();
    if (!term || busy) return;
    setSubmitted(term);
    setResult(null);
    setBusy(true);
    try {
      setResult(await engineClient.wikipedia(term, true));
    } catch {
      setResult({ pages: [], unavailable: true });
    } finally {
      setBusy(false);
    }
  }

  return <dialog className="ka wiki-drawer" ref={dialog} aria-label="Wikipédia"
    onCancel={close} onClick={e => { if (e.target === dialog.current) close(); }}>
    <section>
      <header><BookOpen size={18}/><strong>Wikipédia</strong>
        <small>{t("Recherche en ligne", "Online search")}</small>
        <button aria-label={t("Fermer", "Close")} onClick={close}><X/></button>
      </header>
      {selected && <button className="wiki-back" onClick={() => {
        requestId.current++;
        setSelected(null);
        requestAnimationFrame(() => dialog.current?.querySelector<HTMLButtonElement>(
          `[data-wiki-id="${selected.id}"]`
        )?.focus());
      }}><ArrowLeft/>{t("Retour aux résultats", "Back to results")}</button>}
      {selected && <div className="wiki-content wiki-reader" ref={reader} tabIndex={-1}>
        <h2>{selected.title}</h2>
        {!article ? <div className="ka-wait" role="status"><i/><i/><i/>{t("Chargement de l’article", "Loading article")}</div>
          : "unavailable" in article ? <div role="alert">
            <p>{t("Impossible de charger l’article.", "Could not load the article.")}</p>
            <button onClick={() => void read(selected)}>{t("Réessayer", "Retry")}</button>
          </div> : <ArticleText text={article.text} contentsLabel={t("Sommaire", "Contents")} />}

        <a href={`https://fr.wikipedia.org/?curid=${selected.id}`} target="_blank" rel="noopener noreferrer">
          {t("Source · Wikipédia", "Source · Wikipedia")}
        </a>
      </div>}
      <div className="wiki-content" hidden={!!selected}>
        {!result && !busy && <div className="ka-start">
          <div className="ka-mark"><BookOpen size={29}/></div>
          <h2>{t("Qu’as-tu envie de découvrir ?", "What would you like to discover?")}</h2>
          <p>{t("Explore les articles de Wikipédia en français directement depuis ton espace de travail.", "Explore French Wikipedia from your workspace.")}</p>
          <p className="wiki-hint">{t("Par exemple", "For example")}</p>
          {["Prisme optique", "Marie Curie", "Photosynthèse"].map(term =>
            <button type="button" key={term} onClick={() => { setQuery(term); void search(term); }}>
              <Search/>{term}<ArrowUpRight/>
            </button>)}
        </div>}
        {busy && <div className="ka-wait" role="status"><i/><i/><i/>
          {t("Recherche des articles", "Searching articles")}</div>}
        {result && <div className="wiki-results" aria-live="polite">
          <h2>{t("Résultats", "Results")} <span>· {submitted}</span></h2>
          {result.unavailable ? <div role="alert">
            <p>{t("Wikipédia est momentanément indisponible.", "Wikipedia is temporarily unavailable.")}</p>
            <button onClick={() => void search(submitted)}>{t("Réessayer", "Retry")}</button>
          </div> : result.pages.length === 0 ? <p>{t("Aucun article trouvé. Essaie une autre recherche.", "No articles found. Try another search.")}</p>
            : result.pages.map(page => <button type="button" key={page.id} data-wiki-id={page.id} className="wiki-card"
              onClick={() => void read(page)}>
              <span><BookOpen size={16}/> Wikipédia <ArrowUpRight size={16}/></span>
              <strong>{page.title}</strong><p>{page.extract}</p>
              <small>{t("Lire l’article", "Read article")} </small>
            </button>)}
        </div>}
      </div>
      {!selected && <form onSubmit={e => { e.preventDefault(); void search(query); }}>
        <input ref={input} value={query} onChange={e => setQuery(e.target.value)}
          placeholder={t("Rechercher sur Wikipédia…", "Search Wikipedia…")}
          aria-label={t("Rechercher sur Wikipédia", "Search Wikipedia")} />
        <button disabled={busy || !query.trim()} aria-label={t("Rechercher", "Search")}><Search/></button>
      </form>}
      <footer>{t("Recherche sur Wikipédia en français · Connexion Internet requise", "French Wikipedia · Internet connection required")}</footer>
    </section>
  </dialog>;
}


function ArticleText({ text, contentsLabel }: { text: string; contentsLabel: string }) {
  const sections: { title: string; depth: number; paragraphs: string[] }[] = [
    { title: "", depth: 0, paragraphs: [] },
  ];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^(={2,6})\s*(.*?)\s*\1$/);
    if (heading) sections.push({ title: heading[2] ?? "", depth: heading[1]?.length ?? 2, paragraphs: [] });
    else sections.at(-1)?.paragraphs.push(line);
  }

  return <article className="wiki-article">
    {sections.length > 1 && <details className="wiki-toc">
      <summary>{contentsLabel} <span>{sections.length - 1}</span></summary>
      <nav aria-label={contentsLabel}>
        {sections.slice(1).map(({ title, depth }, index) =>
          <button type="button" key={index} className={depth > 2 ? "wiki-subentry" : undefined}
            onClick={event => {
              const article = event.currentTarget.closest("article");
              const heading = article?.querySelector<HTMLElement>(`[data-wiki-section="${index + 1}"]`);
              heading?.focus();
              heading?.scrollIntoView({ block: "start" });
            }}>{title}</button>)}
      </nav>
    </details>}
    {sections.map(({ title, depth, paragraphs }, index) => {
      const Heading = depth > 2 ? "h4" : "h3";
      return <div key={index} className={depth > 2 ? "wiki-subsection" : "wiki-section"}>
        {title && <Heading tabIndex={-1} data-wiki-section={index}>{title}</Heading>}
        {paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)}
      </div>;
    })}
  </article>;
}
