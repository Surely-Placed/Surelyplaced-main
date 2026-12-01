import type { MetadataRoute } from "next";
import { SITE_URL } from "@/config/site";
import { roles } from "@/lib/careers";
import { routes } from "@/lib/site";

/** Legacy pages that still live outside the redesign and remain indexable. */
const legacyRoutes = ["/homepage", "/ssg-privacy-policy", "/ssg-terms-and-conditions"];

/** /sitemap.xml: every indexable page (the /dubai/thank-you confirmation page is left out; it is noindex). */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const pages = [
    routes.home,
    routes.dubai,
    routes.meetCohorts,
    routes.webinar,
    routes.resumeAts,
    routes.ourStory,
    routes.careers,
    routes.becomeMentor,
    routes.coachForm,
    routes.bookACall,
    routes.privacy,
    routes.terms,
    routes.smsConsent,
    routes.refund,
  ];
  return [
    ...pages.map((p) => ({
      url: SITE_URL + (p === "/" ? "" : p),
      lastModified,
      priority: p === "/" ? 1 : p === routes.dubai ? 0.9 : 0.6,
    })),
    ...roles.map((r) => ({ url: `${SITE_URL}${routes.careers}/${r.slug}`, lastModified, priority: 0.5 })),
    ...legacyRoutes.map((p) => ({ url: SITE_URL + p, lastModified, priority: 0.4 })),
  ];
}
