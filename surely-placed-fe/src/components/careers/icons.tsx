/** Line icons used on the careers pages (24×24 viewBox, stroke = currentColor unless given). */

type P = { size?: number; stroke?: string; width?: number };

const base = (size: number, stroke: string, width: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke,
  strokeWidth: width,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
});

export function IcBriefcase({ size = 16, stroke = "currentColor", width = 2 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <rect x="3" y="7" width="18" height="13" rx="2" />
      <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

export function IcPeople({ size = 16, stroke = "currentColor", width = 2 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <circle cx="8" cy="8" r="3" />
      <circle cx="16" cy="8" r="3" />
      <path d="M2 20c0-3 2.7-5 6-5s6 2 6 5" />
      <path d="M14 15.3c.6-.2 1.3-.3 2-.3 3.3 0 6 2 6 5" />
    </svg>
  );
}

export function IcBolt({ size = 16, stroke = "currentColor", width = 2 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
    </svg>
  );
}

export function IcArrowRight({ size = 18, stroke = "currentColor", width = 2 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function IcArrowLeft({ size = 18, stroke = "currentColor", width = 2 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <path d="M19 12H5M11 18l-6-6 6-6" />
    </svg>
  );
}

export function IcSpark({ size = 26, stroke = "currentColor", width = 2 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
    </svg>
  );
}

export function IcChart({ size = 22, stroke = "currentColor", width = 2 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </svg>
  );
}

export function IcCheck({ size = 18, stroke = "currentColor", width = 2.4 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
}

export function IcExternal({ size = 18, stroke = "currentColor", width = 2 }: P) {
  return (
    <svg {...base(size, stroke, width)}>
      <path d="M14 4h6v6M20 4l-9 9" />
      <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
    </svg>
  );
}
