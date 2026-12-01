import type { Metadata } from "next";
import Link from "next/link";
import { Jost, Poppins } from "next/font/google";
import { RegionProvider } from "@/components/site/region";
import { SiteShell } from "@/components/site/SiteShell";
import { routes } from "@/lib/site";
import "./globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-poppins", display: "swap" });
const jost = Jost({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-jost", display: "swap" });

export const metadata: Metadata = {
  title: "Page not found | Surely Placed",
  description: "The page you are looking for does not exist or was moved.",
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${poppins.variable} ${jost.variable}`}>
      <body>
        <RegionProvider>
          <SiteShell>
            <section className="wrap" style={{ padding: "clamp(120px,16vw,200px) 0 clamp(80px,10vw,140px)", textAlign: "center" }}>
              <h1 className="h1">Page not found</h1>
              <p style={{ margin: "20px auto 36px", maxWidth: 520, fontSize: "var(--text-lg)", color: "var(--text-secondary)" }}>
                The page you&apos;re looking for doesn&apos;t exist or was moved.
              </p>
              <Link href={routes.home} className="btn btn-lg btn-p">
                Back to home
              </Link>
            </section>
          </SiteShell>
        </RegionProvider>
      </body>
    </html>
  );
}
