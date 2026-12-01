import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RoleDetail } from "@/components/careers/RoleDetail";
import { SiteShell } from "@/components/site/SiteShell";
import { SITE_URL } from "@/config/site";
import { getRole, roles } from "@/lib/careers";
import { routes } from "@/lib/site";

const esc = (t: string) => t.replace(/&/g, "&amp;");

type Props = { params: Promise<{ role: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return roles.map((r) => ({ role: r.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const role = getRole((await params).role);
  if (!role) return {};
  return {
    title: { absolute: `${role.title} | Careers at Surely Placed` },
    description: role.intro,
    alternates: { canonical: `${routes.careers}/${role.slug}` },
  };
}

export default async function RolePage({ params }: Props) {
  const role = getRole((await params).role);
  if (!role) notFound();

  // JobPosting built only from what the design shows. Owner still needs to supply
  // datePosted, employmentType, jobLocation / jobLocationType and validThrough.
  const jobPosting = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: role.title,
    description: [
      `<p>${esc(role.intro)}</p>`,
      `<h2>What you'll own</h2><ul>${role.own.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`,
      `<h2>What we're looking for</h2><ul>${role.look.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`,
      `<h2>AI expectation</h2><p>${esc(role.ai)}</p>`,
      `<h2>How we'll measure success</h2><p>${esc(role.measure)}</p>`,
      role.note ? `<p>${esc(role.note)}</p>` : "",
    ].join(""),
    responsibilities: role.own.join("; "),
    qualifications: role.look.join("; "),
    experienceRequirements: `Experience: ${role.exp}`,
    totalJobOpenings: Number(role.open),
    hiringOrganization: { "@type": "Organization", name: "Surely Placed", sameAs: SITE_URL },
    url: `${SITE_URL}${routes.careers}/${role.slug}`,
  };

  return (
    <SiteShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPosting).replace(/</g, "\\u003c") }} />
      <RoleDetail role={role} />
    </SiteShell>
  );
}
