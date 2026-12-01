import Link from "next/link";
import type { ReactNode } from "react";
import { routes } from "@/lib/site";
import { cohortSize, fee } from "./data";
import { CheckIcon } from "./parts";

/**
 * Super 20 programme fee, scholarship and 3-month refund, shown in full on /dubai so every
 * applicant knows the investment before they apply. Shared by the desktop and mobile layouts;
 * layout comes from the `db-inv*` rules in app/styles/dubai.css.
 */
export function Investment({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`db-inv${compact ? " db-inv-c" : ""}`}>
      <div className="db-inv-head">
        <p className="db-inv-eyb">The investment · Super {cohortSize}</p>
        <h2 className="db-inv-h2">Know the full fee before you apply.</h2>
        <p className="db-inv-lead">
          Every number is here, up front. Most of it waits until you have an offer, your test score can take the upfront fee down to zero, and if you are not
          placed in 3 months you can get up to 100% of it back.
        </p>
      </div>

      <div className="db-inv-cards">
        <article className="db-inv-card">
          <span className="db-inv-step">01 · When you reserve your seat</span>
          <p className="db-inv-amt">
            {fee.upfront}
            <span> + GST</span>
          </p>
          <span className="db-inv-sub">Upfront fee</span>
          <ul className="db-inv-ticks">
            <Tick>
              <b>Flights, visa fees, stay and food</b>, all included
            </Tick>
            <Tick>
              <b>Up to 100% scholarship</b>, set by your eligibility test score
            </Tick>
            <Tick>
              <b>Up to 100% back</b> if you’re not placed within 3 months (T&amp;C apply)
            </Tick>
          </ul>
        </article>

        <article className="db-inv-card db-inv-card-dark">
          <span className="db-inv-step">02 · Only after you’re placed</span>
          <p className="db-inv-amt">
            {fee.success}
            <span> + GST</span>
          </p>
          <span className="db-inv-sub">Success fee, paid from your Dubai salary</span>
          <div className="db-inv-bars" aria-hidden="true">
            {Array.from({ length: fee.instalments }, (_, i) => (
              <span key={i} style={{ animationDelay: `${i * 70}ms` }}>
                <i />
                ₹2.5L
              </span>
            ))}
          </div>
          <span className="db-inv-note">
            Up to {fee.instalments} instalments of {fee.instalment}. <b>₹0 due before your offer.</b>
          </span>
        </article>
      </div>

      <div className="db-inv-sch">
        <div className="db-inv-sch-copy">
          <span className="db-inv-pill">Scholarship</span>
          <h3>Your {fee.test} test sets your scholarship.</h3>
          <p>
            Score higher, pay less upfront. Top scorers can get up to 100% off the {fee.upfrontShort} upfront fee. You see your score and your scholarship in
            writing before you pay anything.
          </p>
        </div>
        <div className="db-inv-meter" role="img" aria-label={`Upfront fee after scholarship: from ${fee.upfront} with no scholarship down to ₹0 with a 100% scholarship`}>
          <div className="db-inv-meter-bar">
            <span />
          </div>
          <div className="db-inv-meter-ends">
            <span>
              <b>0%</b> scholarship
              <br />
              You pay {fee.upfront}
            </span>
            <span>
              <b>100%</b> scholarship
              <br />
              You pay ₹0
            </span>
          </div>
        </div>
      </div>

      <div className="db-inv-flow">
        <h3>The 3-month refund promise</h3>
        <ol>
          <li>
            <span className="db-inv-n">1</span>
            <span>
              <b>Enrol</b>
              {fee.upfrontShort} + GST, less your scholarship
            </span>
          </li>
          <li>
            <span className="db-inv-n">2</span>
            <span>
              <b>3 months in Dubai</b>
              Residency, visa, training and job marketing
            </span>
          </li>
          <li className="db-inv-split">
            <span className="db-inv-yes">
              <b>Placed</b>
              Your role starts. Only now does the success fee begin.
            </span>
            <span className="db-inv-no">
              <b>Not placed?</b>
              Get up to 100% of your upfront fee back, and never pay the {fee.successShort}. T&amp;C apply.
            </span>
          </li>
        </ol>
      </div>

      <div className="db-inv-fit">
        <span className="db-inv-fit-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8h.01M11 12h1v5h1" />
          </svg>
        </span>
        <p>
          <b>Before you apply:</b> the programme needs an upfront investment of {fee.upfrontShort} + GST (less your scholarship) and a move to Dubai on 21
          January 2027. There’s no minimum experience requirement. Only {cohortSize} seats are offered, in order of test results.
        </p>
      </div>

      <p className="db-inv-foot">
        All fees are plus GST. The refund covers the 3-month programme only; an optional 3-month extension is available and is non-refundable. T&amp;C apply.{" "}
        <Link href={routes.refund}>Read the Refund &amp; Cancellation Policy</Link>.
      </p>
    </div>
  );
}

function Tick({ children }: { children: ReactNode }) {
  return (
    <li>
      <span className="db-inv-tick">
        <CheckIcon size={13} stroke="#0E1B3D" width={3.2} />
      </span>
      <span>{children}</span>
    </li>
  );
}

/** Hero fact strip: the four numbers a lead needs before applying. */
export function HeroFacts({ compact = false }: { compact?: boolean }) {
  const facts = [
    { k: `${cohortSize} seats`, v: "One cohort, one house" },
    { k: `${fee.upfrontShort} + GST`, v: "Upfront fee" },
    { k: "Up to 100%", v: "Scholarship, by test score" },
    { k: "Up to 100% back", v: "If not placed in 3 months" },
  ];
  return (
    <ul className={`db-facts${compact ? " db-facts-c" : ""}`} aria-label="Super 20 at a glance">
      {facts.map((x) => (
        <li key={x.k}>
          <b>{x.k}</b>
          <span>{x.v}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * "Risk on us": how Super 20 takes the financial risk off the candidate. Wording stays factual
 * and qualified ("up to", "T&C apply", no promise of a job) to keep it within Meta's ad policies
 * for landing pages (no misleading or absolute outcome claims).
 */
export function RiskOnUs({ compact = false }: { compact?: boolean }) {
  const zeros = [
    { big: "₹0", label: "success fee until you’re placed", body: `The ${fee.successShort} starts only after you sign an offer.` },
    { big: "₹0", label: "living costs in Dubai", body: "Your flight, work visa, stay and food are covered." },
    { big: "Up to 100%", label: "of your upfront fee back", body: "If you’re not placed within 3 months. T&C apply." },
    { big: "Up to 100%", label: "scholarship", body: "Set by your test score, in writing, before you pay anything." },
  ];
  return (
    <div className={`db-risk${compact ? " db-risk-c" : ""}`}>
      <div className="db-risk-head">
        <span className="db-risk-pill">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6l8-3z" />
            <path d="M8.5 12l2.5 2.5 4.5-5" />
          </svg>
          Risk on us
        </span>
        <h2 className="db-risk-h2">
          You move to Dubai. <span>We carry the risk.</span>
        </h2>
        <p className="db-risk-lead">
          Most of the fee waits for your offer, your costs in Dubai are covered, and if it doesn’t work out in 3 months you can get up to 100% of your upfront
          fee back. We only earn when you’re placed.
        </p>
      </div>

      <ul className="db-risk-grid">
        {zeros.map((z) => (
          <li key={z.label}>
            <b>{z.big}</b>
            <strong>{z.label}</strong>
            <span>{z.body}</span>
          </li>
        ))}
      </ul>

      <div className="db-risk-table" role="table" aria-label="What happens in each outcome">
        <div role="row" className="db-risk-row db-risk-th">
          <span role="columnheader" />
          <span role="columnheader">If you’re placed</span>
          <span role="columnheader">If you’re not placed in 3 months</span>
        </div>
        <div role="row" className="db-risk-row">
          <span role="rowheader">You</span>
          <span role="cell">Start your tech career in Dubai.</span>
          <span role="cell">Get up to 100% of your upfront fee back (T&amp;C apply).</span>
        </div>
        <div role="row" className="db-risk-row">
          <span role="rowheader">Surely Placed</span>
          <span role="cell">Earns its success fee, and only then.</span>
          <span role="cell">Never earns the {fee.successShort} success fee.</span>
        </div>
      </div>

      <div className="db-risk-trust">
        <span>
          <CheckIcon size={14} stroke="#38BDB1" width={3} /> Registered in Dubai: Surely Placed FZCO, IFZA Business Park
        </span>
        <span>
          <CheckIcon size={14} stroke="#38BDB1" width={3} /> A real UAE work visa, arranged and paid for
        </span>
        <span>
          <CheckIcon size={14} stroke="#38BDB1" width={3} /> Every fee shown on this page, before you apply
        </span>
      </div>

      <p className="db-risk-foot">
        Hiring decisions are made by employers and depend on your performance, so we can’t promise a job offer; the refund above is how we share that risk. The{" "}
        {fee.test} eligibility test fee is separate. All fees are plus GST. T&amp;C apply.
      </p>
    </div>
  );
}

const incIcons = {
  flight: <path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />,
  visa: (
    <g>
      <rect x="4" y="2" width="16" height="20" rx="2" />
      <circle cx="12" cy="10" r="3" />
      <path d="M8 17h8" />
    </g>
  ),
  stay: (
    <g>
      <path d="M3 10.5L12 3l9 7.5" />
      <path d="M5 9v12h14V9" />
      <path d="M10 21v-6h4v6" />
    </g>
  ),
  food: (
    <g>
      <path d="M4 3v7a3 3 0 0 0 3 3v8M7 3v6M10 3v7a3 3 0 0 1-3 3" />
      <path d="M17 21V3c-2 1-3 4-3 7s1 4 3 4" />
    </g>
  ),
};

/** Flights, visa fees, stay and food: all included in the programme fee. Shared by both layouts. */
export function AllIncluded({ compact = false }: { compact?: boolean }) {
  const items = [
    { k: "flight" as const, t: "Flights", d: "Your flight to Dubai, booked and paid for." },
    { k: "visa" as const, t: "Visa fees", d: "Your UAE work visa, arranged for you, its fees paid." },
    { k: "stay" as const, t: "Stay", d: "A room at the Bootcamp House for all 3 months." },
    { k: "food" as const, t: "Food", d: "Meals covered, so your focus stays on the search." },
  ];
  return (
    <div className={`db-allin${compact ? " db-allin-c" : ""}`}>
      <div className="db-allin-head">
        <span className="db-allin-pill">All included in your fee</span>
        <h2 className="db-allin-h2">
          Flights, visa fees, stay and food. <span>All included.</span>
        </h2>
        <p>Nothing extra to pay to get to Dubai or to live there for the full 3 months. You focus on training and interviews.</p>
      </div>
      <ul className="db-allin-grid">
        {items.map((it) => (
          <li key={it.k}>
            <span className="db-allin-ic" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                {incIcons[it.k]}
              </svg>
            </span>
            <b>{it.t}</b>
            <span>{it.d}</span>
            <em>
              <CheckIcon size={12} stroke="#17766E" width={3.2} /> Included
            </em>
          </li>
        ))}
      </ul>
    </div>
  );
}
