/** Copy and option lists for /dubai (from Dubai.dc.html / DubaiMobile.dc.html). */

export const tracks = [
  { id: "swe", label: "Software developers", one: "Software Developer" },
  { id: "lead", label: "Technical leads", one: "Technical Lead" },
  { id: "tpm", label: "Technical program managers", one: "Technical Program Manager" },
  { id: "devops", label: "DevOps & cloud deployment engineers", one: "DevOps / Cloud Deployment Engineer" },
  { id: "ai", label: "AI & AI/ML engineers", one: "AI / ML Engineer" },
];

export const selectionSteps = [
  { title: "Apply on this page.", note: "Free. Takes about two minutes." },
  { title: "Take the eligibility test.", note: "₹6,000, via prepn.ai. Your score sets your scholarship." },
  { title: "Get your results and scholarship.", note: "Up to 100% off the upfront fee." },
  { title: "Reserve your seat.", note: "₹7,00,000 + GST, less your scholarship." },
  { title: "Mentor session.", note: "Find your best-fit role." },
  { title: "Move to Dubai.", note: "21 February 2027." },
];

/** Super 20: one cohort of 20 in one house in Dubai. */
export const cohortSize = 20;

/** Programme fee, shown in full on the page so every applicant knows it before they apply. */
export const fee = {
  test: "₹6,000",
  upfront: "₹7,00,000",
  upfrontShort: "₹7 lakh",
  success: "20% of your first year annual compensation",
  instalments: 8,
  instalment: "₹2,50,000",
};

export const included = [
  "3 months in Dubai, uninterrupted",
  "Your UAE work visa, arranged and paid for",
  "Your flight to Dubai, booked and paid for",
  "A room and meals at the Bootcamp House, with your cohort of 20",
  "Mentors who live in and train you every day",
  "An ATS-ready resume rebuild and job marketing, done for you",
  "Applications to UAE tech roles while you train",
  "Mock interviews with AI-assisted preparation",
];

/** FAQ in plain text (used for both layouts and the FAQPage JSON-LD). */
export const faqs: { q: string; a: string }[] = [
  {
    q: "How much does the programme cost?",
    a: "₹7,00,000 + GST upfront when you reserve your seat, and a success fee of 20% of your first year annual compensation only after you are placed. The success fee can be paid from your Dubai salary in up to 8 instalments of ₹2,50,000. Nothing is due before your offer. The eligibility test is ₹6,000, via prepn.ai.",
  },
  {
    q: "How does the scholarship work?",
    a: "Your score on the ₹6,000 eligibility test decides your scholarship on the ₹7,00,000 upfront fee. Top scorers can get up to 100% off it. You see your score and your scholarship in writing before you pay anything.",
  },
  {
    q: "What if I’m not placed within 3 months?",
    a: "You can get up to 100% of your upfront fee back (T&C apply), and you never pay the ₹20,00,000 success fee. The refund covers the 3-month programme only. The optional 3-month extension is your choice and is non-refundable.",
  },
  {
    q: "Who can apply?",
    a: "Tech professionals in software development, technical leadership, technical program management, DevOps and cloud deployment, or AI/ML. There is no minimum experience requirement. The programme is for tech professionals only.",
  },
  {
    q: "How many seats are there?",
    a: "20. Super 20 is one cohort of 20 people living and training together in one house in Dubai. Seats are offered in order of test results.",
  },
  {
    q: "What is covered?",
    a: "Your flight to Dubai, your UAE work visa and its cost, a room and meals at the Bootcamp House for the full 3 months, live-in mentors, interview training, and your resume rebuild and job marketing.",
  },
  {
    q: "Is this a job offer?",
    a: "No. This is a coaching, upskilling and placement programme. We prepare you, market you and apply with you; hiring decisions are made by employers. If you are not placed within 3 months, the refund above applies.",
  },
  { q: "What does the test cover?", a: "The eligibility test is taken online via prepn.ai. [Confirm topics, duration and format.]" },
  { q: "When do we move?", a: "Batch 1 moves to Dubai on 21 January 2027. Applications for Batch 1 close on 15 December 2026." },
  {
    q: "What is the refund policy?",
    a: "Our Refund & Cancellation Policy sets out how refunds and cancellations work, alongside the programme T&C. Please read it before you pay for anything.",
  },
];

const ccCodes = [
  ["+91", "India"],
  ["+971", "UAE"],
  ["+1", "US/CA"],
  ["+44", "UK"],
  ["+61", "AU"],
  ["+966", "KSA"],
  ["+974", "Qatar"],
  ["+965", "Kuwait"],
  ["+968", "Oman"],
  ["+973", "Bahrain"],
  ["+65", "SG"],
];
/** Desktop shows "+91 India"; mobile shows the code alone. */
export const ccOpts = ccCodes.map(([v, n]) => ({ label: `${v} ${n}`, value: v }));
export const ccOptsMobile = ccCodes.map(([v]) => ({ label: v, value: v }));

export const roleOpts = tracks.map((t) => ({ label: t.one, value: t.id }));
export const expOpts = [
  { label: "Less than 2 years", value: "lt2" },
  { label: "2 to 5 years", value: "2-5" },
  { label: "5 to 10 years", value: "5-10" },
  { label: "More than 10 years", value: "10+" },
];
export const noticeOpts = [
  { label: "Immediate", value: "0" },
  { label: "15 days", value: "15" },
  { label: "30 days", value: "30" },
  { label: "60 days", value: "60" },
  { label: "90 days or more", value: "90" },
];
export const heardOpts = [
  { label: "Instagram", value: "ig" },
  { label: "Facebook", value: "fb" },
  { label: "LinkedIn", value: "li" },
  { label: "YouTube", value: "yt" },
  { label: "Google search", value: "google" },
  { label: "WhatsApp", value: "wa" },
  { label: "A friend or colleague", value: "ref" },
  { label: "Other", value: "other" },
];

/** Batch 1 applications close 15 Dec 2026, 23:59 Gulf Standard Time. */
export const closeAt = Date.UTC(2026, 11, 15, 19, 59);

/**
 * Founder reel (9:16). Leave `src` empty to show the placeholder; when the video is ready,
 * put it in public/media/ and set `src` (and `poster`, a 9:16 still) to its path.
 * `youtubeId` (when set) embeds that YouTube video instead and takes precedence over `src`.
 */
export const founderVideo = {
  youtubeId: "sOs8ewGiPfU",
  src: "",
  poster: "",
  name: "Gaurav Harsh",
  role: "Founder, Surely Placed",
};
