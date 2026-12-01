/** Copy for /become-mentor and /coach-form that the server page also needs (FAQ JSON-LD). */

export const mentorFaqs: { q: string; a: string }[] = [
  {
    q: "Who can become a Surely Placed mentor?",
    a: "We look for experienced operators and practitioners with strong communication, structured coaching ability, and a track record of helping professionals grow in their careers.",
  },
  {
    q: "What does mentorship at Surely Placed involve?",
    a: "Mentors guide learners through skill development, interview preparation, and execution accountability. You provide practical feedback, mock interviews, and role-specific direction.",
  },
  {
    q: "Is this a full-time role?",
    a: "Mentor engagements are typically flexible and cohort-based. Availability, domain expertise, and learner fit determine assignment volume.",
  },
  {
    q: "How are mentors matched with learners?",
    a: "We match based on domain, target role, experience level, and coaching style so learners receive relevant and actionable guidance.",
  },
  {
    q: "What qualities do you look for in mentors?",
    a: "We value clarity, empathy, high standards, and the ability to translate experience into repeatable frameworks learners can execute.",
  },
  {
    q: "How do I apply to become a mentor?",
    a: "Visit the Become a Mentor page and complete the application form. Our team reviews your background and schedules a conversation if there is a strong fit.",
  },
];

export const mentorCriteria = [
  "15+ years of experience from FAANG, Fortune 500, or other global firms.",
  "Strong communication skills and mentorship experience preferred.",
  "Commitment of ~25 live hours per cohort; flexible scheduling.",
  "Ability to deliver career transition coaching through structure and empathy.",
];

export const journeySteps: [string, string][] = [
  ["Apply and Get Approved", "Submit your experience and become part of our global mentor network."],
  ["Complete Onboarding", "Learn our cohort model and mentoring guidelines through a short virtual session."],
  ["Match With Cohorts", "Get paired with professionals based on domain and career goals."],
  ["Start Mentoring", "Conduct live sessions and share feedback using our analytics loop."],
  ["Track and Improve", "Use interview analytics to refine learner outcomes and strengthen your guidance."],
];
