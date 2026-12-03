import Link from "next/link";
import { contact, routes } from "@/lib/site";
import { schRoutes } from "@/lib/scholarship/config";
import { Lockup } from "./ui";

/** Light-world footer (screens A, B and I). */
export function SchFooter() {
  return (
    <footer className="ftr" style={{ padding: "64px 0 40px" }}>
      <div className="wrap">
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 32 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 18, maxWidth: 420 }}>
            <Lockup href={schRoutes.landing} />
            <p style={{ fontSize: 15, lineHeight: 1.6, color: "#B8C2DA" }}>
              The scholarship assessment for the Dubai Residency Job Migration Programme. Assessment platform by Prepn.ai.
            </p>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(212px, 100%), 1fr))", gap: 28, flex: "1 1 320px", minWidth: 0, maxWidth: 700 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <p className="eyb" style={{ color: "#8FA9E8" }}>Office</p>
              <p style={{ fontSize: 15, lineHeight: 1.6 }}>
                Surely Placed FZCO
                <br />
                IFZA Business Park, Dubai
              </p>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <p className="eyb" style={{ color: "#8FA9E8", marginBottom: 6 }}>Contact</p>
              <a className="navl" style={{ color: "#E7ECF7", minHeight: 36 }} href={contact.phoneUsTel}>{contact.phoneUs}</a>
              <a className="navl" style={{ color: "#E7ECF7", minHeight: 36 }} href={`mailto:${contact.email}`}>{contact.email}</a>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <p className="eyb" style={{ color: "#8FA9E8", marginBottom: 6 }}>Legal</p>
              <Link className="navl" style={{ color: "#E7ECF7", minHeight: 36 }} href={routes.privacy}>Privacy Policy</Link>
              <Link className="navl" style={{ color: "#E7ECF7", minHeight: 36 }} href={routes.terms}>Terms of Service</Link>
              <Link className="navl" style={{ color: "#E7ECF7", minHeight: 36 }} href={routes.refund}>Refund Policy</Link>
            </div>
          </div>
        </div>
        <div style={{ marginTop: 48, paddingTop: 24, borderTop: "1px solid rgba(231,236,247,.14)", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, fontSize: 14, color: "#93A0BE" }}>
          <p>© 2026 Surely Placed FZCO. All rights reserved.</p>
          <p>This is a paid assessment for a coaching and upskilling programme. It is not a job offer.</p>
        </div>
      </div>
    </footer>
  );
}
