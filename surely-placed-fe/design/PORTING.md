# Porting the design to this app

`design/source/*.dc.html` holds the design (one file per page artboard, exported from the
"Surely Placed — Website Visual Uplift" canvas). Each page in `app/` must match its artboard:
same copy word for word, same layout, colours, spacing, radii, shadows and motion.

## Stack
Next.js 16 App Router, React 19, TypeScript, no Tailwind. Styling is inline `style={{…}}`
objects plus the shared CSS classes in `app/styles/site.css` (`.wrap .navl .tlink .btn .btn-p
.btn-md .btn-lg .btn-t .btn-o .btn-w .eyb .h1 .h2 .h3 .lead .p .sec .card .chip .lift .rv .acc
.ab .pl .vin .float .glow .pulse .spin .fld .fin .ferr .hide-sm`, etc.). Tokens live in
`app/styles/tokens.css`. Fonts (Poppins/Jost) come from next/font in `app/layout.tsx`.

## How a `.dc.html` maps to code
- `<helmet><style>`: rules already in `app/styles/site.css` are shared; do NOT repeat them.
  Page-only rules go in `app/styles/<page>.css`, imported from that page's client component.
  Prefix page-only class names if they could clash with another page (e.g. `.hm-` for home).
- The `<x-dc>` markup becomes JSX. Convert `style="a-b: c"` to `style={{ aB: "c" }}`,
  `class` → `className`, `onClick="{{ fn }}"` → `onClick={fn}`, `aria-*` stay as is.
- `{{ hole }}` values come from the `renderVals()` in the `<script type="text/x-dc">` block.
  Port that class to React state/hooks in a `"use client"` component. `<sc-for list=… as=x>`
  → `.map()`, `<sc-if value=…>` → `{cond && …}`.
- `ref="{{ r.x }}"` → `useRef`. `componentDidMount`/`scrollPage`/`mountPage` → `useEffect`
  / `useScrollFrame` from `components/site/hooks.ts`.
- `<x-import component-from-global-scope="SurelyPlacedDesignSystem_47a9c7.X" prop="…">` →
  the React component `X` from `@/components/ds` (Badge, Button, Input, Select, Checkbox,
  Dialog). Kebab-case props become camelCase (`on-click` → `onClick`, `helper-text` →
  `helperText`). Input/Select `on-change` handlers receive the change event.
- `/_blob/<id>` → `blob("<id>")` from `@/lib/site` (files are in `public/media/`).
  Use plain `<img>` (with `{/* eslint-disable-next-line @next/next/no-img-element */}`) or
  `<video>`; keep `alt`, `width`, `height`, `loading`, `poster` as designed.
- `href="X.dc.html"` → `<Link href={routes.…}>` using `routes` / `artboardRoutes` in
  `@/lib/site`. `#anchor` links stay.
- Contact details, regions and flags are in `@/lib/site` (`contact`, `regions`, `media`).

## Page frame
Pages whose artboard has the `HEADER (shared)` / `FOOTER (shared)` comments wrap content in
`<SiteShell>` (`components/site/SiteShell.tsx`), which renders the shared header (nav,
region switcher, Book A Call, mobile menu, scroll-progress bar), `<main id="main">`, the
shared footer, and scroll reveal for `.rv` elements. Do not rebuild the header/footer.
Breadcrumbs: `Breadcrumb` from `components/site/legal.tsx`. Legal pages: `LegalLayout`,
`LegalSection`, `LP`, `Bullets` from the same file (see `app/refund-cancellation-policy`).

Pages with their own header/footer (Home, /dubai, /dubai/thank-you) build them in their own
components; reuse `useRegion()` from `components/site/region.tsx` for the region state.

## Page file
`app/<route>/page.tsx` is a server component that exports `metadata` (title from the
artboard `<title>` without the "| Surely Placed" suffix, a one-sentence description from the
page's own copy, `alternates.canonical`) and renders the page. Put interactive parts in a
client component under `components/<page>/`. Keep FAQ JSON-LD or other structured data if
the artboard's SEO notes mention it (FAQPage for FAQ sections) as a
`<script type="application/ld+json">` in the server page.

## Mobile artboards
`HomeMobile.dc.html` and `DubaiMobile.dc.html` are the 390 px layouts of Home and /dubai.
Their pages are one responsive page: match the desktop artboard at ≥1024 px and the mobile
artboard at ≤480 px, using CSS media queries in the page CSS file. Mobile-only elements
(e.g. a sticky bottom CTA bar) show only under the mobile breakpoint.

## Rules
- Copy stays exactly as in the design, including placeholder text the design flags.
- Respect `prefers-reduced-motion` (site.css already disables animations under it).
- Real `<button>`, `<a href>`, `<label>` + inputs; keep every `aria-*` the design has.
- Run `npx tsc --noEmit` before finishing; fix every error in your files.
- Only create/edit the files for your own pages (plus your page CSS). Don't edit shared
  files (`lib/site.ts`, `components/ds`, `components/site/*`, `app/styles/site.css`,
  `app/layout.tsx`); if you need a change there, say so in your report.
