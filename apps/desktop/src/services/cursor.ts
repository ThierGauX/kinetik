import { reducedMotion } from "./preferences";
// Leave the native caret in charge of IME, selections and accessibility.
export function followCaret() {
  const glow = document.createElement("i");
  glow.className = "cursor-trail";
  glow.setAttribute("aria-hidden", "true");
  document.body.append(glow);
  let frame = 0,
    timer = 0;
  function paint() {
    const field = document.activeElement;
    if (
      !(field instanceof HTMLTextAreaElement) ||
      !field.matches(".kinetik-prose-input") ||
      field.selectionStart !== field.selectionEnd ||
      field.selectionStart > 10000 ||
      reducedMotion() ||
      document.documentElement.dataset.smooth !== "true"
    ) {
      glow.style.opacity = "0";
      return;
    }
    const css = getComputedStyle(field),
      box = field.getBoundingClientRect();
    const mirror = document.createElement("div"),
      marker = document.createElement("span");
    Object.assign(mirror.style, {
      position: "fixed",
      left: "0",
      top: "0",
      visibility: "hidden",
      whiteSpace: "pre-wrap",
      overflowWrap: "break-word",
      padding: css.padding,
      font: css.font,
      lineHeight: css.lineHeight,
      letterSpacing: css.letterSpacing,
      width: field.clientWidth + "px",
      textAlign: css.textAlign,
    });
    marker.textContent = field.value.slice(field.selectionStart) || "\u200b";
    mirror.append(field.value.slice(0, field.selectionStart), marker);
    document.body.append(mirror);
    const pos = marker.getClientRects()[0];
    mirror.remove();
    if (!pos) return;
    glow.style.height = pos.height + "px";
    glow.style.transform =
      "translate(" +
      (box.left + pos.left - field.scrollLeft) +
      "px," +
      (box.top + pos.top - field.scrollTop) +
      "px)";
    glow.style.opacity = ".85";
    clearTimeout(timer);
    timer = window.setTimeout(() => (glow.style.opacity = "0"), 420);
  }
  function schedule() {
    if (document.documentElement.dataset.smooth !== "true") return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  }
  document.addEventListener("selectionchange", schedule);
  document.addEventListener("focusin", schedule);
  window.addEventListener("scroll", schedule, true);
  return () => {
    glow.remove();
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    document.removeEventListener("selectionchange", schedule);
    document.removeEventListener("focusin", schedule);
    window.removeEventListener("scroll", schedule, true);
  };
}
