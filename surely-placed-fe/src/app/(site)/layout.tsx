import type { Metadata, Viewport } from "next";
import { Jost, Poppins } from "next/font/google";
import { RegionProvider } from "@/components/site/region";
import GoogleTagManager from "@/components/seo/GoogleTagManager";
import { contact } from "@/lib/site";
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
        <a className="skip-link" href="#main">
          Skip to main content
        </a>
        <GoogleTagManager />
        <RegionProvider>{children}</RegionProvider>
        <a className="sp-wa-float" href={contact.whatsapp} target="_blank" rel="noopener" aria-label="WhatsApp">
          <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M20.52 3.48A11.8 11.8 0 0 0 12.04 0C5.5 0 .2 5.3.2 11.84c0 2.09.55 4.12 1.59 5.92L0 24l6.4-1.67a11.8 11.8 0 0 0 5.63 1.43h.01c6.54 0 11.84-5.3 11.84-11.84 0-3.16-1.23-6.13-3.36-8.44zM12.04 21.3h-.01a9.8 9.8 0 0 1-5-1.37l-.36-.21-3.8 1 1.01-3.7-.23-.38a9.8 9.8 0 0 1-1.5-5.2c0-5.4 4.4-9.8 9.82-9.8 2.62 0 5.08 1.02 6.93 2.88a9.74 9.74 0 0 1 2.87 6.93c0 5.4-4.4 9.85-9.73 9.85zm5.38-7.35c-.29-.15-1.74-.86-2.01-.96-.27-.1-.47-.15-.66.15-.2.29-.76.95-.93 1.15-.17.2-.34.22-.63.07-.29-.14-1.22-.45-2.33-1.43-.86-.77-1.44-1.71-1.61-2-.17-.29-.02-.45.13-.6.13-.13.29-.34.44-.51.14-.17.19-.29.29-.48.1-.2.05-.37-.02-.51-.07-.15-.66-1.6-.9-2.18-.24-.57-.48-.49-.66-.5h-.56c-.2 0-.51.07-.78.37-.27.29-1.02 1-1.02 2.44 0 1.44 1.05 2.83 1.2 3.03.14.2 2.06 3.15 5 4.42.7.3 1.24.48 1.67.62.7.22 1.34.19 1.84.12.56-.08 1.74-.71 1.99-1.4.24-.69.24-1.28.17-1.4-.07-.13-.27-.2-.56-.34z"
            />
          </svg>
        </a>
      </body>
    </html>
  );
}
