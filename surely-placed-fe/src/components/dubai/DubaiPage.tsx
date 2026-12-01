"use client";

import "@/app/styles/dubai.css";
import { DubaiDesktop } from "./DubaiDesktop";
import { DubaiMobile } from "./DubaiMobile";
import { useApplication } from "./useApplication";

/**
 * /dubai: one responsive page. The desktop artboard (Dubai.dc.html) renders above 480px and
 * the mobile artboard (DubaiMobile.dc.html) at 480px and below; both share one application state.
 */
export function DubaiPage() {
  const app = useApplication();
  return (
    <div id="top" className="db-root" style={{ minHeight: "100vh", background: "#F2F2F2", color: "#0E1B3D", fontFamily: "var(--font-body)", overflowX: "clip" }}>
      <DubaiDesktop app={app} />
      <DubaiMobile app={app} />
    </div>
  );
}
