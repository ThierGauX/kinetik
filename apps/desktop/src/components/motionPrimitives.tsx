import { useEffect, useRef, useState, type ReactNode } from "react";

import { reducedMotion } from "../services/preferences";
export function SpringBlock({
  children,
  className = "",
  delayMs = 0,
  ariaLabel,
}: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly delayMs?: number;
  readonly ariaLabel?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (reducedMotion() || !el || typeof el.animate !== "function") return;
    const animation = el.animate(
      [
        { opacity: 0, transform: "translate3d(0, 14px, 0) scale(0.985)" },
        { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
      ],
      {
        duration: 380,
        delay: delayMs,
        easing: "cubic-bezier(0.22, 1.25, 0.36, 1)",
        fill: "backwards",
      },
    );
    return () => animation.cancel();
  }, [delayMs]);

  return (
    <section ref={ref} aria-label={ariaLabel} className={className}>
      {children}
    </section>
  );
}

export function SpringModal({
  isOpen,
  onBackdropClick,
  children,
}: {
  readonly isOpen: boolean;
  readonly onBackdropClick: () => void;
  readonly children: ReactNode;
}) {
  const [rendered, setRendered] = useState(isOpen);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      return undefined;
    }
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!reducedMotion() && panel && typeof panel.animate === "function") {
      const fade = backdrop?.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 150,
        easing: "ease-out",
        fill: "forwards",
      });
      const anim = panel.animate(
        [
          { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
          { opacity: 0, transform: "translate3d(0, -10px, 0) scale(0.96)" },
        ],
        { duration: 150, easing: "ease-in", fill: "forwards" },
      );
      anim.onfinish = () => setRendered(false);
      return () => {
        fade?.cancel();
        anim.cancel();
      };
    }
    setRendered(false);
    return undefined;
  }, [isOpen]);

  useEffect(() => {
    if (!rendered || !isOpen || reducedMotion()) return;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    const fade = backdrop?.animate?.([{ opacity: 0 }, { opacity: 1 }], {
      duration: 180,
      easing: "ease-out",
      fill: "forwards",
    });
    const entrance = panel?.animate?.(
      [
        { opacity: 0, transform: "translate3d(0, -14px, 0) scale(0.95)" },
        { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
      ],
      {
        duration: 320,
        easing: "cubic-bezier(0.22, 1.3, 0.36, 1)",
        fill: "forwards",
      },
    );
    return () => {
      fade?.cancel();
      entrance?.cancel();
    };
  }, [rendered, isOpen]);

  if (!rendered) return null;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-20 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onBackdropClick();
        }
      }}
    >
      <div ref={panelRef} className="w-full max-w-xl">
        {children}
      </div>
    </div>
  );
}
