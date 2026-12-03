/** Static copy for /resume-ats, shared by the client page and the server page's JSON-LD. */

export const atsFaq: { q: string; a: string }[] = [
  {
    q: "What is an ATS score?",
    a: "An ATS score estimates how well your resume will be read and found by an applicant tracking system for a specific job. It combines keyword match with the job description, standard section headings, readable contact details, quantified achievements and length.",
  },
  {
    q: "Is the ATS resume checker free?",
    a: "Yes. Your score and core report are free with no sign-up. The full report, with every missing keyword, the bullet audit and the complete action plan, is free with your email. An expert human review and the full resume revamp are paid services.",
  },
  {
    q: "What is a good ATS score?",
    a: "Against a specific job description, 75 or higher is competitive and 85+ is a strong match. Below 60 usually means important keywords or sections are missing. Scores are estimates, so use them to prioritize fixes rather than as a pass or fail.",
  },
  {
    q: "Do applicant tracking systems automatically reject resumes?",
    a: "Usually not on formatting alone. Most ATS platforms store and rank applications, and recruiters filter by keyword. Automatic rejection mostly comes from knockout questions such as work authorization, location or required licenses.",
  },
  {
    q: "Why do you ask for the company and job description?",
    a: "Different companies and roles screen for different words. The job description tells us which skills, tools and titles a recruiter is likely to search, so your score reflects that job. Use the general ATS check when you don’t have a posting yet.",
  },
  {
    q: "Is a PDF or Word resume better for ATS?",
    a: "Both work if the text is selectable. Avoid image-only PDFs, text boxes, tables, multi-column layouts and contact details placed in the page header or footer. If our checker can only read a few words from your file, an ATS likely can’t either.",
  },
  {
    q: "Is my resume stored or shared?",
    a: "Your file is sent securely to our server only to extract text and calculate your score. We do not store, log or share your resume contents. We only see your resume if you separately book an expert review or revamp and send it to us.",
  },
  {
    q: "Does this work for OPT, STEM OPT, H\u20111B and H\u20114 EAD candidates?",
    a: "Yes. The ATS checks are the same for everyone. Our expert review and revamp add positioning for international candidates, including how to present work authorization so you clear knockout questions honestly.",
  },
];

/** Sources behind the page's statistics (carried over from the previous live page). */
export const atsSources: { what: string; href: string | null; label: string }[] = [
  {
    what: "97.4% of Fortune 500 companies use a detectable ATS (2026)",
    href: "https://www.jobscan.co/blog/fortune-500-use-applicant-tracking-systems/",
    label: "Jobscan — Fortune 500 ATS Usage Report ↗",
  },
  {
    what: "99.7% of recruiters use keyword filters in their ATS (survey of 384 recruiters)",
    href: "https://www.jobscan.co/blog/what-is-an-applicant-tracking-system",
    label: "Jobscan — What is an applicant tracking system ↗",
  },
  {
    what: "88% of employers say qualified high-skill candidates are screened out for not matching exact criteria",
    href: "https://www.hrdive.com/news/report-applicant-tracking-systems-may-exclude-whole-segments-of-candidates/606614/",
    label: "HR Dive — Harvard Business School & Accenture, \"Hidden Workers\" ↗",
  },
  {
    what: "Recruiters spend 7.4 seconds on a resume's initial screen",
    href: "https://www.hrdive.com/news/eye-tracking-study-shows-recruiters-look-at-resumes-for-7-seconds/541582/",
    label: "HR Dive — Ladders 2018 Eye-Tracking Study ↗",
  },
  {
    what: "~250 resumes per corporate opening, 4–6 interviewed, 1 hired",
    href: "https://www.recruiter.com/recruiting/these-statistics-will-change-the-way-you-apply-to-jobs/",
    label: "Recruiter.com, citing Glassdoor ↗",
  },
  {
    what: "60% higher acceptance rate and 56% referral share",
    href: null,
    label: "Surely Placed internal placement data",
  },
];
