import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";

/** /robots.txt: /dubai/thank-you keeps itself out of results with its own noindex tag. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin/", "/api/", "/backend/", "/pay/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
