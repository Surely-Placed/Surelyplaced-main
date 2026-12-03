import type { Metadata, Viewport } from "next";
import { Jost, Poppins } from "next/font/google";
import { SITE_URL } from "@/config/site";
import "../globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-poppins", display: "swap" });
const jost = Jost({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-jost", display: "swap" });

/**
 * Root layout for payment pages. Unlike the marketing layout it loads no tag manager, pixel or
 * other analytics, so payment-link tokens and checkout references never reach third parties.
 */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Secure payment", template: "%s | Surely Placed" },
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

export const viewport: Viewport = { themeColor: "#F2F2F2" };

export default function PayLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${jost.variable}`}>
      <body>{children}</body>
    </html>
  );
}
