/** Home page copy and data that both the server page (JSON-LD) and the client components use. */
import { blob, type RegionId } from "@/lib/site";

export const faqs: { q: string; a: string }[] = [
  {
    q: "What is Surely Placed?",
    a: "Surely Placed is a career transformation platform that combines mentor-led coaching, application support, and interview analytics to help learners move from rejections to offers with a structured, measurable system.",
  },
  {
    q: "Who is Surely Placed built for?",
    a: "We work with fresh graduates, career switchers, professionals returning after a break, and working professionals targeting growth roles at top global companies.",
  },
  {
    q: "Do you guarantee job placement?",
    a: "No. Surely Placed provides guidance, mentorship, and execution support, but outcomes depend on your effort, market conditions, and participation. We focus on improving interview readiness and application quality.",
  },
  {
    q: "How does the application support work?",
    a: "Our team helps build and manage your application pipeline while you focus on preparation. We track shortlists, interviews, and funnel performance so momentum stays consistent.",
  },
  {
    q: "What makes Surely Placed different from generic coaching?",
    a: "We combine mentorship, a done-with-you applications engine, and analytics-backed feedback loops. Learners get structured cohorts, accountability, and measurable progress instead of one-off advice.",
  },
  {
    q: "How do I get started?",
    a: "Book a call with our team to assess your goals and current stage. We will recommend the right cohort, mentorship path, and execution plan based on your target role and timeline.",
  },
  {
    q: "Do you support global job searches?",
    a: "Yes. Surely Placed supports learners targeting opportunities across India, the US, UAE, and other global markets with role-specific preparation and positioning.",
  },
];

/** WhatsApp placeholder per region for the Book A Call form. */
export const phonePlaceholder: Record<RegionId, string> = {
  us: "+1 555 000 0000",
  uk: "+44 7000 000000",
  ca: "+1 555 000 0000",
  au: "+61 400 000 000",
  ae: "+971 50 000 0000",
  in: "+91 90000 00000",
};

export type Market = {
  id: RegionId;
  name: string;
  mobileName: string;
  short: string;
  city: string;
  x: number;
  y: number;
  kind: string;
  office: string;
  phone: string;
};

export const markets: Market[] = [
  { id: "us", name: "United States", mobileName: "United States", short: "US", city: "Salt Lake City", x: 21.89, y: 29.18, kind: "Coaching market · Office", office: "Salt Lake City, Utah, USA", phone: "+1 (332) 234-0367" },
  { id: "ca", name: "Canada", mobileName: "Canada", short: "Canada", city: "Toronto", x: 30.32, y: 27.23, kind: "Coaching market", office: "", phone: "" },
  { id: "uk", name: "United Kingdom", mobileName: "United Kingdom", short: "UK", city: "London", x: 49.97, y: 22.03, kind: "Coaching market", office: "", phone: "" },
  { id: "ae", name: "United Arab Emirates", mobileName: "United Arab Emirates", short: "UAE", city: "Dubai", x: 64.65, y: 39.77, kind: "Coaching market · Office", office: "IFZA Business Park, Dubai, UAE", phone: "+1 (332) 234-0367" },
  { id: "au", name: "Australia", mobileName: "Australia", short: "Australia", city: "Sydney", x: 89.06, y: 79.92, kind: "Coaching market", office: "", phone: "" },
  { id: "in", name: "India", mobileName: "India · team base", short: "India", city: "Gandhinagar", x: 69.35, y: 41.12, kind: "Team base · Office", office: "Gandhinagar, Gujarat, India", phone: "+91 97777 71281" },
];

/** Hero film: headline phrase per chapter and the timestamps where each chapter starts. */
export type Chapter = "all" | "ae" | "uk" | "us" | "ca" | "au";
export const phrases: [Chapter, string][] = [
  ["all", "across 5 countries."],
  ["ae", "in the UAE."],
  ["uk", "in the UK."],
  ["us", "in the US."],
  ["ca", "in Canada."],
  ["au", "in Australia."],
];
export function chapterAt(t: number): Chapter {
  const C: [number, Chapter][] = [[17.9, "all"], [15.45, "au"], [12.45, "ca"], [9.45, "us"], [6.45, "uk"], [3.45, "ae"]];
  for (const [at, ch] of C) if (t >= at) return ch;
  return "all";
}
/** Hero market chips: [chapter, label, spoken name, seek time]. */
export const rail: [Exclude<Chapter, "all">, string, string, number][] = [
  ["ae", "UAE", "the UAE", 2.4],
  ["uk", "UK", "the UK", 5.4],
  ["us", "US", "the US", 8.4],
  ["ca", "Canada", "Canada", 11.4],
  ["au", "Australia", "Australia", 14.4],
];

/** Story video chapters: [number, verb, rest, seconds, label]. */
export const storyChapters: [string, string, string, number, string][] = [
  ["01", "Articulate", "your projects", 24.5, "0:24"],
  ["02", "Position", "your experience", 26.5, "0:26"],
  ["03", "Tailor", "your resume to each role", 28.5, "0:28"],
  ["04", "Approach", "every interview differently", 31, "0:31"],
];

export const films = {
  hero: {
    desktop: { poster: blob("51a450c685c7d9f224810459bb379fe4"), webm: blob("60604ae21352345c4636c6b8a9dc1b67"), mp4: blob("8765c4966f4d2a9d6ad02058089bf26d") },
    mobile: { poster: blob("dfb8d7bc955135e662cb8492c8869e3f"), webm: blob("02484a6883dcc7f7bf7ecb5c593822d5"), mp4: blob("c5bf18fb5de340337ff7583e48c0b91e") },
  },
  story: {
    desktop: { poster: blob("fe23159abbea6ec156af1ede5294f380"), mp4: blob("a51539c4a6c7360ed3278252a5fe7658") },
    mobile: { poster: blob("5b77dbd41e25ebdf670ebda271bf365e"), mp4: blob("fe9a601d28741d1b4520229609ef7f83") },
  },
};

/** Dubai Batch 1 closes 15 Dec 2026, 23:59 Gulf time. */
const CLOSE = Date.UTC(2026, 11, 15, 19, 59);
export function countdown(now: number): { desktop: string; mobile: string } {
  const diff = CLOSE - now;
  const days = Math.max(0, Math.floor(diff / 864e5));
  const hrs = Math.max(0, Math.floor((diff % 864e5) / 36e5));
  const open = "Closes in " + days + " days · " + hrs + " hrs";
  return diff > 0 ? { desktop: open, mobile: open } : { desktop: "Applications for Batch 1 are closed", mobile: "Applications closed" };
}
