"use client";

import "@/app/styles/dubai.css";
import { useEffect } from "react";
import { DubaiDesktop } from "./DubaiDesktop";
import { DubaiMobile } from "./DubaiMobile";
import { useApplication } from "./useApplication";

/**
 * /dubai: one responsive page. The desktop artboard (Dubai.dc.html) renders above 480px and
 * the mobile artboard (DubaiMobile.dc.html) at 480px and below; both share one application state.
 */
export function DubaiPage() {
  const app = useApplication();
  // Desktop and mobile trees are both mounted. Only the visible one should own id="main".
  useEffect(() => {
    const mq = window.matchMedia("(max-width:480px)");
    const sync = () => {
      const desk = document.querySelector(".db-desk main");
      const mob = document.querySelector(".db-mob main");
      if (!(desk instanceof HTMLElement) || !(mob instanceof HTMLElement)) return;
      if (mq.matches) {
        desk.removeAttribute("id");
        mob.id = "main";
      } else {
        mob.removeAttribute("id");
        desk.id = "main";
      }
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return (
    <div id="top" className="db-root" style={{ minHeight: "100vh", background: "#F2F2F2", color: "#0E1B3D", fontFamily: "var(--font-body)", overflowX: "clip" }}>
      <DubaiDesktop app={app} />
      <DubaiMobile app={app} />
    </div>
  );
}
