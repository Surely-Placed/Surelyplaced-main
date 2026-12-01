import type { Metadata } from "next";
import { AiFluency } from "@/components/careers/AiFluency";
import { CareersList } from "@/components/careers/CareersList";
import { SiteShell } from "@/components/site/SiteShell";
import { SITE_URL } from "@/config/site";
import { roles } from "@/lib/careers";
import { routes } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "Careers at Surely Placed | Open Roles & Hiring" },
  description: "Open roles at Surely Placed. Open each role to view complete details and apply.",
  alternates: { canonical: routes.careers },
};

const itemList = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Careers at Surely Placed",
  itemListElement: roles.map((r, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: r.title,
    url: `${SITE_URL}${routes.careers}/${r.slug}`,
  })),
};

export default function CareersPage() {
  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />
      <CareersList />
      <AiFluency />
    </SiteShell>
  );
}
