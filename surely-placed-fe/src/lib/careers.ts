/**
 * Open roles shown on /careers and /careers/[role], ported from the design's CareersRole artboard.
 */
export type Role = {
  slug: string;
  title: string;
  exp: string;
  pri: "High" | "Medium";
  open: string;
  intro: string;
  own: string[];
  look: string[];
  ai: string;
  measure: string;
  note: string;
};

export const roles: Role[] = [
  {
    "slug": "business-development-executive",
    "title": "Business Development Executive",
    "exp": "3-5 Years",
    "pri": "High",
    "open": "1",
    "intro": "You are the growth engine. You'll own the full BD pipeline, from identifying the right prospects to running discovery calls, writing proposals, and closing retainer relationships.",
    "own": [
      "Lead generation and outbound prospecting",
      "Discovery calls and consultative selling",
      "Proposal writing and deal structuring",
      "Closing retainer contracts and onboarding clients",
      "Pipeline discipline and CRM hygiene"
    ],
    "look": [
      "Proven B2B sales experience, ideally in services or consulting",
      "A consultative approach - you listen before you pitch",
      "Strong written and verbal communication",
      "Disciplined follow-through and pipeline management",
      "Comfortable navigating objections and long sales cycles"
    ],
    "ai": "You use AI for prospect research, personalized outreach drafts, call prep, meeting notes, and proposal support.",
    "measure": "Qualified leads generated, meetings booked, proposals sent, deals closed, revenue added.",
    "note": ""
  },
  {
    "slug": "content-editor-video-editor",
    "title": "Content Editor\u00A0/ Video Editor",
    "exp": "3-5 Years",
    "pri": "High",
    "open": "1",
    "intro": "You own the quality bar. Every piece of content that leaves Surely Placed passes through you - long-form, short-form, scripts, and captions.",
    "own": [
      "Editing and quality review across all content formats",
      "Brand voice consistency and editorial standards",
      "Script polishing for video and audio",
      "Managing revision cycles and turnaround timelines",
      "Final QA before publishing"
    ],
    "look": [
      "Sharp editorial judgment",
      "Strong instinct for structure, clarity, and narrative flow",
      "Experience working with brand voice guidelines and style systems",
      "Ability to handle multiple content types and deadlines at once",
      "Collaborative and able to work across functions without friction"
    ],
    "ai": "You use AI for research assistance, draft refinement, idea expansion, fact-checking, and content repurposing.",
    "measure": "Publish-ready assets on time, minimal revision cycles, fast turnaround, consistent quality scores.",
    "note": ""
  },
  {
    "slug": "graphic-designer",
    "title": "Graphic Designer",
    "exp": "3-5 Years",
    "pri": "High",
    "open": "1",
    "intro": "You are the visual voice of Surely Placed and its clients. You understand what makes a creative stop the scroll and can work within brand systems without losing your edge.",
    "own": [
      "Social media and ad creatives",
      "Carousel and story formats across platforms",
      "Thumbnails and cover visuals",
      "Brand asset design and design system maintenance",
      "Creative variations for performance testing"
    ],
    "look": [
      "Strong visual hierarchy and design system thinking",
      "Platform-native creative sensibility",
      "Ad creative instinct - you design for clicks, not just compliments",
      "Fast execution without compromising quality",
      "Experience working within established brand guidelines"
    ],
    "ai": "You use AI for moodboard creation, concept generation, creative variation exploration, and asset ideation.",
    "measure": "Creative output volume, internal approval rate, CTR contribution from ad creatives, turnaround time.",
    "note": "Note: As video demand grows, a motion/video specialist may be added to support this role."
  },
  {
    "slug": "brand-and-marketing-strategist",
    "title": "Brand & Marketing Strategist",
    "exp": "4-7 Years",
    "pri": "High",
    "open": "1",
    "intro": "This is a senior, anchor role. You own the thinking behind campaigns - brand briefs, positioning, messaging architecture, and content direction.",
    "own": [
      "Brand briefs and positioning frameworks",
      "Campaign strategy and integrated campaign thinking",
      "Messaging architecture and offer framing",
      "Market and competitor landscape analysis",
      "Strategic editorial direction for content"
    ],
    "look": [
      "Deep experience in brand strategy and marketing communications",
      "Ability to write sharp, actionable briefs that teams can execute",
      "Strong grasp of market positioning and audience psychology",
      "Structured thinking that translates insights into clear direction",
      "Comfortable working across brand, performance, and content contexts"
    ],
    "ai": "You use AI for research synthesis, competitor analysis, strategic drafts, and insight summarization.",
    "measure": "Brief quality and clarity, campaign strategic alignment, client confidence scores, contribution to win rate.",
    "note": ""
  },
  {
    "slug": "ai-workflow-specialist",
    "title": "AI Workflow Specialist",
    "exp": "2-4 Years",
    "pri": "Medium",
    "open": "1",
    "intro": "You make the entire team faster and sharper. This is an operations-focused AI enablement role for someone who thinks in systems and builds for scale.",
    "own": [
      "Designing and documenting AI-assisted workflows across teams",
      "Prompt engineering and prompt stack management",
      "Tool chaining across platforms",
      "QA logic for AI outputs entering the content pipeline",
      "Driving team-wide adoption of AI workflows"
    ],
    "look": [
      "Fluency with AI tools such as Claude, Perplexity, ChatGPT, and copilots",
      "Systems and operations mindset",
      "Ability to evaluate and integrate new tools quickly",
      "Strong documentation and communication skills",
      "Experience in ops enablement or workflow automation"
    ],
    "ai": "You are fluent with Claude, Perplexity, AI copilots, prompt stacks, and workflow tools including n8n.",
    "measure": "Hours saved per week, team-wide adoption rate, reduction in manual effort, throughput increase across content and delivery.",
    "note": ""
  },
  {
    "slug": "seo-growth-marketer",
    "title": "SEO Growth Marketer",
    "exp": "3-5 Years",
    "pri": "High",
    "open": "1",
    "intro": "You own organic search as a growth channel. You'll execute SEO strategy, optimize content, and drive sustainable inbound traffic in both traditional and AI-first search environments.",
    "own": [
      "SEO and AEO strategy development",
      "Keyword research, topic cluster mapping, and content planning",
      "On-page and technical SEO recommendations",
      "Performance analysis and growth reporting",
      "Collaboration with content and strategy teams"
    ],
    "look": [
      "Deep understanding of search intent and content-SEO alignment",
      "Experience with technical SEO fundamentals",
      "Analytical mindset with strong data-driven execution",
      "Awareness of how AI tools are reshaping search behavior",
      "Consistent track record of improving organic traffic and rankings"
    ],
    "ai": "You use AI for SERP research, keyword clustering, brief generation, optimization ideas, and reporting assistance.",
    "measure": "Organic traffic growth, keyword ranking improvements, search-sourced leads, and content performance metrics.",
    "note": ""
  },
  {
    "slug": "social-media-manager",
    "title": "Social Media Manager",
    "exp": "2-4 Years",
    "pri": "Medium",
    "open": "1",
    "intro": "You keep Surely Placed's and its clients' social presence sharp, consistent, and growing. You manage calendars, publishing, and community engagement while aligning with the wider team.",
    "own": [
      "Content calendars and publishing schedules",
      "Platform management and daily publishing",
      "Community engagement and response management",
      "Social performance tracking and reporting",
      "Coordination with editor and designer for asset delivery"
    ],
    "look": [
      "Strong platform knowledge",
      "Content planning instincts",
      "Consistent execution and publishing discipline",
      "Social analytics literacy",
      "Community-building mindset"
    ],
    "ai": "You use AI for calendar building, post variations, trend research, caption drafting, and community response support.",
    "measure": "Posting consistency, engagement rate, reach, follower quality, and inbound leads sourced from social.",
    "note": ""
  },
  {
    "slug": "performance-marketer",
    "title": "Performance Marketer",
    "exp": "3-5 Years",
    "pri": "High",
    "open": "1",
    "intro": "You run paid media and drive measurable results. You'll manage campaigns, test creatives with structure, and continuously improve CAC and ROAS.",
    "own": [
      "Paid media strategy and campaign management",
      "Funnel performance optimization",
      "Creative testing frameworks and ad iteration",
      "Landing page thinking and conversion analysis",
      "Campaign reporting and budget management"
    ],
    "look": [
      "Hands-on paid ads experience",
      "CAC/ROAS mindset focused on business outcomes",
      "Structured approach to creative and offer testing",
      "Strong reporting and analytical communication",
      "Understanding of full-funnel marketing dynamics"
    ],
    "ai": "You use AI for audience research, ad copy variations, offer testing ideas, and reporting summaries.",
    "measure": "ROAS, cost per lead, SQL volume, campaign efficiency, and testing velocity.",
    "note": ""
  },
  {
    "slug": "account-manager",
    "title": "Account Manager",
    "exp": "3-5 Years",
    "pri": "Medium",
    "open": "1",
    "intro": "You are the bridge between clients and the delivery team. You ensure communication is clear, timelines are met, and relationships stay strong.",
    "own": [
      "Client communication and relationship management",
      "Onboarding new clients and setting engagement expectations",
      "Timeline tracking and internal follow-through",
      "Scope management and documentation",
      "Upsell identification and retention"
    ],
    "look": [
      "Strong client servicing and communication skills",
      "High organization across multiple accounts",
      "Scope and expectation management experience",
      "Documentation discipline",
      "Calm and effective management of client concerns"
    ],
    "ai": "You use AI for meeting summaries, status update drafts, reporting notes, and action-item tracking.",
    "measure": "Client retention, satisfaction scores, upsell signals identified, on-time delivery, and reduction in communication gaps.",
    "note": ""
  }
];

export function getRole(slug: string): Role | undefined {
  return roles.find((r) => r.slug === slug);
}

export const applyUrl = "https://docs.google.com/forms/d/e/1FAIpQLSfg6iPpWbFwWnGhyiTzuwURuavxmnFRQU52T6W-iaA9WAghBw/viewform";
