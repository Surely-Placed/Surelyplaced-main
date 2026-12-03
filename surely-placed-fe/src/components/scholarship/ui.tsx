/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

export const schMedia = {
  spLogo: "/media/scholarship/surely-placed-logo.svg",
  prepnDark: "/media/scholarship/prepn-logo.svg",
  prepnWhite: "/media/scholarship/prepn-logo-white.svg",
  prepnIcon: "/media/scholarship/prepn-icon.svg",
  dubaiCoworking: "/media/76ad126b49b442c3169464d1280c6b8c.webp",
} as const;

/**
 * Dashed violet "to confirm" tag. Renders `value` once it is confirmed (not null), otherwise
 * the tag with `label`. Pass `""` to hide the tag once a value exists elsewhere on the page.
 */
export function Tbc({ value, label, style }: { value?: ReactNode; label: ReactNode; style?: CSSProperties }) {
  if (value !== null && value !== undefined) return <>{value}</>;
  return (
    <span className="tbc" title="Needs your input" style={style}>
      {label}
    </span>
  );
}

/** "Surely Placed | powered by prepn.ai" lockup. */
export function Lockup({ href, stack = false, sm = false }: { href: string; stack?: boolean; sm?: boolean }) {
  return (
    <Link className={stack ? "lock stack" : "lock"} href={href} aria-label="Surely Placed, powered by Prepn.ai">
      <img className={sm ? "splogo sm" : "splogo"} src={schMedia.spLogo} alt="Surely Placed" width={sm ? 78 : 96} height={sm ? 26 : 32} />
      <span className="div" aria-hidden="true" />
      <span className="pw">
        <small>powered by</small>
        <img className="pp pp-d" src={schMedia.prepnDark} alt="" width={92} height={24} />
        <img className="pp pp-w" src={schMedia.prepnWhite} alt="" width={92} height={24} />
      </span>
    </Link>
  );
}

/** One 1.5px line icon set (paths from the design). */
const paths: Record<string, ReactNode> = {
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  shield: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  doc: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  code: <path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14" />,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  chat: <path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z" />,
  people: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5c1.9.8 3 2.6 3 5.5" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />,
  checkCircle: <><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 9.8" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 0 1 4.9.8c0 1.7-2.4 2.2-2.4 3.7M12 17h.01" /></>,
  laptop: <><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 19h20" /></>,
  wifi: <path d="M2 8.8a15 15 0 0 1 20 0M5 12.4a10 10 0 0 1 14 0M8.5 15.9a5 5 0 0 1 7 0M12 19.5h.01" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>,
  mute: <><path d="M11 5L6 9H3v6h3l5 4V5z" /><path d="M22 9l-6 6M16 9l6 6" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M19 12H5M11 18l-6-6 6-6" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  download: <><path d="M12 4v11M7 10l5 5 5-5" /><path d="M4 18v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1" /></>,
  check: <path d="M20 6L9 17l-5-5" />,
  camera: <><rect x="3" y="7" width="13" height="10" rx="2" /><path d="M16 11l5-3v8l-5-3" /></>,
  cameraOff: <><path d="M3 3l18 18" /><path d="M16 16H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1M10 7h4a2 2 0 0 1 2 2v2l5-3v8" /></>,
  micOff: <><path d="M3 3l18 18" /><path d="M9 9v2a3 3 0 0 0 5 2.2M15 10V6a3 3 0 0 0-5.7-1.3" /><path d="M5 11a7 7 0 0 0 11.5 5.4M19 11c0 .7-.1 1.4-.3 2M12 18v3" /></>,
  chevronUp: <path d="M6 15l6-6 6 6" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 24, stroke = 1.5 }: { name: IconName; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function ArrowIcon({ size = 20 }: { size?: number }) {
  return <Icon name="arrow" size={size} stroke={2} />;
}
