import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Jost, Plus_Jakarta_Sans, Poppins } from "next/font/google";
import { SITE_URL } from "@/config/site";
import "../globals.css";
import "../styles/scholarship.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-poppins", display: "swap" });
const jost = Jost({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-jost", display: "swap" });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-jakarta", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });

/**
 * Scholarship payment pages carry a signed token in the query string, so this layout
 * does not load the marketing tag manager or pixel.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Surely Placed", template: "%s | Surely Placed" },
  referrer: "no-referrer",
};

export const viewport: Viewport = { themeColor: "#F2F2F2" };

export default function ScholarshipLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${jost.variable} ${jakarta.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
