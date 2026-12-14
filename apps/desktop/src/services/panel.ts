import type { PointerEvent } from "react";
export function movePanel(e: PointerEvent<HTMLElement>) {
  if (e.button !== 0) return;
  const panel = e.currentTarget.closest<HTMLElement>("[data-panel]");
  if (!panel) return;
  const rect = panel.getBoundingClientRect();
  const dx = e.clientX - rect.left,
    dy = e.clientY - rect.top;
  const handle = e.currentTarget;
  handle.setPointerCapture(e.pointerId);
  const move = (event: globalThis.PointerEvent) => {
    Object.assign(panel.style, {
      left:
        Math.max(
          0,
          Math.min(innerWidth - panel.offsetWidth, event.clientX - dx),
        ) + "px",
      top:
        Math.max(
          0,
          Math.min(innerHeight - panel.offsetHeight, event.clientY - dy),
        ) + "px",
      margin: "0",
      translate: "none",
      bottom: "auto",
      right: "auto",
    });
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener(
    "lostpointercapture",
    () => handle.removeEventListener("pointermove", move),
    { once: true },
  );
}
