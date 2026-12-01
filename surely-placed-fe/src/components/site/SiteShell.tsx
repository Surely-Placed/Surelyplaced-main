"use client";

import { useRef, type ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { useReveal } from "./hooks";

/**
 * Page frame used by every page with the shared header and footer.
 * Children render inside <main id="main">; `.rv` elements inside fade in on scroll.
 */
export function SiteShell({ children, header = true, footer = true }: { children: ReactNode; header?: boolean; footer?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  useReveal(root);
  return (
    <div ref={root} id="top" style={{ minHeight: "100vh", background: "#F2F2F2", color: "#0E1B3D", fontFamily: "var(--font-body)", overflowX: "clip" }}>
      {header && <SiteHeader />}
      <main id="main">{children}</main>
      {footer && <SiteFooter />}
    </div>
  );
}
