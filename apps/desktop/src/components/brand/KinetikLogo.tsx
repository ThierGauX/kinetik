import "./brand.css";

export interface KinetikLogoProps {
  readonly variant?: "mark" | "full";
  readonly theme?: "light" | "dark" | "volt" | "auto";
  readonly size?: number;
  readonly animated?: boolean;
  readonly className?: string;
  readonly ariaLabel?: string;
}

/**
 * Logo officiel Kinetik dessiné par Aubin (BR-02 / BR-04 / BR-14).
 * Animation d'entrée 450ms cubic-bezier(0.22, 1, 0.36, 1) avec fallback fixe
 * via `@media (prefers-reduced-motion: reduce)`.
 */
export function KinetikLogo({
  variant = "mark",
  theme = "dark",
  size = 28,
  animated = false,
  className = "",
  ariaLabel = "Kinetik",
}: KinetikLogoProps) {
  const palette =
    theme === "light"
      ? { bg: "#F5F4EE", fg: "#0B0C0A" }
      : theme === "volt"
        ? { bg: "#E3FF36", fg: "#0B0C0A" }
        : theme === "auto"
          ? { bg: "var(--surface-subtle, #171815)", fg: "var(--text-primary, #E3FF36)" }
          : { bg: "#171815", fg: "#E3FF36" };

  const animClass = animated ? "kinetik-brand-mark-animated" : "";

  if (variant === "full") {
    const height = size;
    const width = Math.round((size * 152) / 40);
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 152 40"
        width={width}
        height={height}
        role="img"
        aria-label={ariaLabel}
        className={`kinetik-logo kinetik-logo-full ${animClass} ${className}`}
      >
        <rect width="152" height="40" rx="8" fill={theme === "dark" ? "#0B0C0A" : "#E3FF36"} />
        <g fill={theme === "dark" ? "#E3FF36" : "#0B0C0A"}>
          <path d="M3 5h8v30H3zM15 16 26 5h12L23 20h-8zM15 23h9l12 12H24l-9-9z" />
        </g>
        <g fill={theme === "dark" ? "#F5F4EE" : "#0B0C0A"} transform="translate(1)">
          <path d="M46 9h4.4v14l6-8h5l-6.2 7.8L62 31h-5.5l-6.1-7.7V31H46zm18 6h4.4v16H64zm0-6h4.4v3.7H64zm8 6h4.1v2.2c1.2-1.6 3-2.5 5-2.5 3.9 0 6.2 2.4 6.2 6.5V31h-4.4v-9.1c0-2.3-.9-3.4-2.8-3.4-2.2 0-3.7 1.6-3.7 4V31H72z" />
          <path
            fillRule="evenodd"
            d="M106 24H94.1c.4 2.4 2 3.8 4.6 3.8 1.9 0 3.6-.6 5.2-1.8l1.5 2.9a11.1 11.1 0 0 1-7 2.5c-5.3 0-8.7-3.2-8.7-8.2 0-5.1 3.4-8.5 8.3-8.5 5 0 8 3.2 8 8.3zm-11.9-2.9h7.5c-.2-2-1.5-3.2-3.6-3.2-2 0-3.5 1.1-3.9 3.2z"
          />
          <path d="M110 11h4.4v4h5v3.5h-5v6.7c0 1.7.7 2.5 2.2 2.5.8 0 1.7-.2 2.6-.7l.8 3.2a10 10 0 0 1-4.5 1.1c-3.7 0-5.5-1.9-5.5-5.5v-7.3h-2.8V15h2.8zm12 4h4.4v16H122zm0-6h4.4v3.7H122zm8 0h4.4v14l6-8h5l-6.2 7.8L146 31h-5.5l-6.1-7.7V31H130z" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      width={size}
      height={size}
      role="img"
      aria-label={ariaLabel}
      className={`kinetik-logo kinetik-logo-mark ${animClass} ${className}`}
    >
      <rect width="40" height="40" rx="8" fill={palette.bg} />
      <g fill={palette.fg}>
        <path d="M3 5h8v30H3zM15 16 26 5h12L23 20h-8zM15 23h9l12 12H24l-9-9z" />
      </g>
    </svg>
  );
}
