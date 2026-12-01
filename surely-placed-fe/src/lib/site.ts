/**
 * Site-wide constants: routes, contact details, regions and media paths.
 * Every page links through `routes` so a URL changes in one place.
 */

export const routes = {
  home: "/",
  meetCohorts: "/meet-cohorts",
  webinar: "/webinar",
  resumeAts: "/resume-ats",
  ourStory: "/our-story",
  careers: "/careers",
  becomeMentor: "/become-mentor",
  coachForm: "/coach-form",
  bookACall: "/book-a-call",
  dubai: "/dubai",
  dubaiThanks: "/dubai/thank-you",
  privacy: "/privacy-policy",
  terms: "/terms-and-conditions",
  smsTerms: "/terms-and-conditions#sms",
  smsConsent: "/sms-consent",
  refund: "/refund-cancellation-policy",
} as const;

/** Maps the design's artboard file names to real routes (used when porting `href="X.dc.html"`). */
export const artboardRoutes: Record<string, string> = {
  "Main.dc.html": routes.home,
  "HomeMobile.dc.html": routes.home,
  "MeetCohorts.dc.html": routes.meetCohorts,
  "Webinar.dc.html": routes.webinar,
  "ResumeAts.dc.html": routes.resumeAts,
  "OurStory.dc.html": routes.ourStory,
  "Careers.dc.html": routes.careers,
  "CareersRole.dc.html": routes.careers,
  "BecomeMentor.dc.html": routes.becomeMentor,
  "CoachForm.dc.html": routes.coachForm,
  "BookACall.dc.html": routes.bookACall,
  "Dubai.dc.html": routes.dubai,
  "DubaiMobile.dc.html": routes.dubai,
  "DubaiThanks.dc.html": routes.dubaiThanks,
  "Privacy.dc.html": routes.privacy,
  "Terms.dc.html": routes.terms,
  "SmsConsent.dc.html": routes.smsConsent,
  "Refund.dc.html": routes.refund,
};

export const contact = {
  phoneUs: "+1 (332) 234-0367",
  phoneUsTel: "tel:+13322340367",
  phoneIn: "+91 97777 71281",
  phoneInTel: "tel:+919777771281",
  email: "contact@surelyplaced.com",
  support: "support@surelyplaced.com",
  whatsapp: "https://wa.me/13322340367",
  linkedin: "https://www.linkedin.com/company/surely-placed/",
  instagram: "https://www.instagram.com/surely.placed/",
};

/** Uploaded design assets, served from /public/media under their original asset ids. */
export const media = {
  logo: "/media/4c4b78a10a66ae222d666dea917db7e7.svg",
  flags: {
    us: "/media/0e948bd7a4b166b79dad2b953498d744.svg",
    uk: "/media/1ff2e57580473b0888894a9d893b734d.svg",
    ca: "/media/cb93e78c9239f159216aaa391d0e5a03.svg",
    au: "/media/20479af01b2f8fd5568122a9f378c7fd.svg",
    ae: "/media/e68699fda360211fabb99432521a7c26.svg",
    in: "/media/706944f427c7d0e68d9b95c30974bed8.svg",
  },
} as const;

/** Converts a design `/_blob/<id>` URL into its /media path. */
const blobExt: Record<string, string> = {
  "4c4b78a10a66ae222d666dea917db7e7": "svg",
  e68699fda360211fabb99432521a7c26: "svg",
  cb93e78c9239f159216aaa391d0e5a03: "svg",
  "706944f427c7d0e68d9b95c30974bed8": "svg",
  "20479af01b2f8fd5568122a9f378c7fd": "svg",
  "1ff2e57580473b0888894a9d893b734d": "svg",
  "0e948bd7a4b166b79dad2b953498d744": "svg",
  "7dc5b4ff6b6887404aac2a51ab63a867": "svg",
  "76ad126b49b442c3169464d1280c6b8c": "webp",
  fe23159abbea6ec156af1ede5294f380: "webp",
  "798d852e015722d5a1d420c122ffcea2": "webp",
  "1a744caea1f6945847363d25cc996062": "webp",
  fb65f7f9a6062ed1b718e6e96df70720: "webp",
  dfb8d7bc955135e662cb8492c8869e3f: "webp",
  "84f11553c524c5a9bdacdedc8ad90f7e": "webp",
  "5b77dbd41e25ebdf670ebda271bf365e": "webp",
  "51a450c685c7d9f224810459bb379fe4": "webp",
  a51539c4a6c7360ed3278252a5fe7658: "mp4",
  fe9a601d28741d1b4520229609ef7f83: "mp4",
  c5bf18fb5de340337ff7583e48c0b91e: "mp4",
  "8765c4966f4d2a9d6ad02058089bf26d": "mp4",
  "60604ae21352345c4636c6b8a9dc1b67": "webm",
  "02484a6883dcc7f7bf7ecb5c593822d5": "webm",
};
export function blob(id: string): string {
  return `/media/${id}.${blobExt[id] ?? "bin"}`;
}

export type RegionId = "us" | "uk" | "ca" | "au" | "ae" | "in";
export type Region = { id: RegionId; name: string; short: string; phone: string; office: string; flag: string };

export const regions: Region[] = [
  { id: "us", name: "United States", short: "US", phone: "+1 (332) 234-0367", office: "Salt Lake City, Utah, USA", flag: media.flags.us },
  { id: "uk", name: "United Kingdom", short: "UK", phone: "+1 (332) 234-0367", office: "Coached by our global team", flag: media.flags.uk },
  { id: "ca", name: "Canada", short: "CA", phone: "+1 (332) 234-0367", office: "Coached by our global team", flag: media.flags.ca },
  { id: "au", name: "Australia", short: "AU", phone: "+1 (332) 234-0367", office: "Coached by our global team", flag: media.flags.au },
  { id: "ae", name: "UAE", short: "UAE", phone: "+1 (332) 234-0367", office: "IFZA Business Park, Dubai, UAE", flag: media.flags.ae },
  { id: "in", name: "India", short: "IN", phone: "+91 97777 71281", office: "Gandhinagar, Gujarat, India", flag: media.flags.in },
];

export const mainNav = [
  { href: routes.meetCohorts, label: "Meet Cohorts" },
  { href: routes.webinar, label: "Webinar" },
  { href: routes.resumeAts, label: "ATS Checker" },
  { href: routes.ourStory, label: "Our Story" },
  { href: routes.careers, label: "Careers" },
  { href: routes.becomeMentor, label: "Become a Mentor" },
];
