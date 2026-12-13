import { preference, remember as persist } from "./preferences";
export function savedCaret(
  id: string,
): { block: string; offset: number; field: number } | null {
  try {
    return JSON.parse(preference("caret." + id) || "null");
  } catch {
    return null;
  }
}
import { useLayoutEffect, useRef } from "react";
import type { KinetikDocument } from "@kinetik/shared";

type Field = HTMLInputElement | HTMLTextAreaElement;
const editable = "textarea:not(:disabled), input[type=text]:not(:disabled)";
const rowOf = (field: Element) =>
  field.closest<HTMLElement>("[data-element]")?.dataset.element;

export function useDocumentCaret(
  doc: KinetikDocument | null,
  active: string | null,
  enabled: boolean,
  select: (id: string | null) => void,
) {
  const sheet = useRef<HTMLDivElement>(null);
  const last = useRef<Field | null>(null);
  const position = useRef<number | null>(null);
  const id = doc?.id;
  const type = doc?.blocks.find((b) => b.id === active)?.type;
  const first = doc?.blocks.find(
    (b) => b.type !== "divider" && b.type !== "checklist",
  )?.id;

  useLayoutEffect(() => {
    last.current = null;
    position.current = null;
  }, [id]);

  useLayoutEffect(() => {
    const root = sheet.current;
    if (!enabled || !root) return;
    let frame = 0;
    const saved = id && !last.current ? savedCaret(id) : null;
    function storeCaret() {
      const el = document.activeElement;
      if (
        !root ||
        !id ||
        !(
          el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
        ) ||
        !root.contains(el) ||
        !el.matches(editable)
      )
        return;
      const row = el.closest<HTMLElement>("[data-element]");
      if (!row) return;
      persist(
        "caret." + id,
        JSON.stringify({
          block: row.dataset.element,
          offset: el.selectionStart ?? 0,
          field: Array.from(row.querySelectorAll("textarea,input")).indexOf(el),
        }),
      );
    }
    function restore(force = false) {
      if (
        !root?.isConnected ||
        document.querySelector("dialog[open], [role=menu]")
      )
        return;
      const focused = document.activeElement;
      if (!force && focused !== document.body && focused !== null) return;
      const previous = last.current;
      const current =
        type === "divider" || type === "checklist" ? first : (active ?? first);
      let field: Field | null = null;
      if (
        previous &&
        root.contains(previous) &&
        !previous.disabled &&
        (!active || rowOf(previous) === active)
      )
        field = previous;
      else if (current) {
        const row = root.querySelector<HTMLElement>(
          `[data-element="${CSS.escape(current)}"]`,
        );
        const prior =
          saved?.block === current
            ? row?.querySelectorAll<Field>("textarea,input")[saved.field]
            : null;
        if (prior && !prior.disabled) position.current = saved!.offset;
        field =
          (prior && !prior.disabled ? prior : null) ??
          row?.querySelector<Field>("tbody input:not(:disabled)") ??
          row?.querySelector<Field>(editable) ??
          null;
        if (
          !field &&
          row?.querySelector("[tabindex='0']") &&
          current !== active
        ) {
          select(current);
          return;
        }
      }
      field ??=
        root.querySelector<Field>("[data-empty-sheet]") ??
        root.querySelector<Field>("#doc-sheet-title");
      if (!field) return;
      const start = position.current;
      position.current = null;
      field.focus({ preventScroll: previous === field });
      if (start !== null) field.setSelectionRange(start, start);
      else if (field !== previous && field.matches(".kinetik-prose-input"))
        field.setSelectionRange(field.value.length, field.value.length);
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => restore());
    }
    function remember(event: FocusEvent) {
      const target = event.target;
      if (
        !(
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLInputElement
        ) ||
        !target.matches(editable)
      )
        return;
      last.current = target;
      select(rowOf(target) ?? null);
    }
    function click(event: MouseEvent) {
      const button = (event.target as Element)?.closest("button");
      if (
        !button ||
        button.closest("dialog") ||
        button.getAttribute("aria-expanded") === "true"
      )
        return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (
          document.activeElement === button ||
          document.activeElement === document.body
        )
          restore(true);
      });
    }
    function key(event: KeyboardEvent) {
      if (
        event.target === document.body &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        event.key !== "Tab"
      )
        restore();
    }
    root.addEventListener("focusin", remember);
    document.addEventListener("selectionchange", storeCaret);
    root.addEventListener("input", storeCaret);
    window.addEventListener("pagehide", storeCaret);
    document.addEventListener("focusout", schedule);
    document.addEventListener("click", click);
    document.addEventListener("keydown", key, true);
    window.addEventListener("focus", schedule);
    const observer = new MutationObserver((records) => {
      if (
        records.some((r) =>
          Array.from(r.removedNodes).some(
            (node) =>
              node instanceof HTMLDialogElement ||
              (node instanceof Element && node.querySelector("dialog")),
          ),
        )
      ) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() =>
          restore(document.activeElement instanceof HTMLButtonElement),
        );
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const focused = document.activeElement;
    const inField =
      focused && root.contains(focused) && focused.matches(editable);
    if (
      !inField ||
      (active && rowOf(focused) !== active) ||
      position.current !== null
    )
      restore(true);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      root.removeEventListener("focusin", remember);
      document.removeEventListener("selectionchange", storeCaret);
      root.removeEventListener("input", storeCaret);
      window.removeEventListener("pagehide", storeCaret);
      document.removeEventListener("focusout", schedule);
      document.removeEventListener("click", click);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("focus", schedule);
    };
  }, [enabled, id, active, type, first, select]);
  return { sheet, position };
}
