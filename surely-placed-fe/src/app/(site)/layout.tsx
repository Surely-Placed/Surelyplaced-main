import type { Metadata, Viewport } from "next";
import { Jost, Poppins } from "next/font/google";
import { RegionProvider } from "@/components/site/region";
import GoogleTagManager from "@/components/seo/GoogleTagManager";
import JsonLd from "@/components/seo/JsonLd";
import MetaPixel from "@/components/seo/MetaPixel";
import { ORGANIZATION_SCHEMA, SITE_URL, WEBSITE_SCHEMA } from "@/config/site";
import "../globals.css";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-poppins", display: "swap" });
const jost = Jost({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-jost", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Surely Placed", template: "%s | Surely Placed" },
  description: "A career transformation platform combining mentorship, applications, and analytics for measurable outcomes.",
};

export const viewport: Viewport = { themeColor: "#F2F2F2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${jost.variable}`}>
      <head>
        <link rel="preconnect" href="https://www.googletagmanager.com" />
        <link rel="dns-prefetch" href="https://www.googletagmanager.com" />
        <MetaPixel />
        <JsonLd data={ORGANIZATION_SCHEMA} />
        <JsonLd data={WEBSITE_SCHEMA} />
      </head>
      <body>
        <GoogleTagManager />
        <RegionProvider>{children}</RegionProvider>
      </body>
    </html>
  );
}
