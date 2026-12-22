"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Button, Checkbox, Input, Select } from "@/components/ds";
import { SmsConsentField } from "@/components/site/SmsConsentField";
import { useAccordion } from "@/components/site/hooks";
import { blob, contact, media, routes } from "@/lib/site";
import { ccOptsMobile, cohortSize, expOpts, faqs, fee, heardOpts, included, noticeOpts, roleOpts, selectionSteps, tracks } from "./data";
import { AllIncluded, HeroFacts, Investment, RiskOnUs } from "./Investment";
import { FounderReel } from "./FounderReel";
import { CheckIcon, CvField, PlusIcon, WhatsAppIcon } from "./parts";
import type { Application } from "./useApplication";

const eyebrow: CSSProperties = { margin: 0, font: "600 13px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#2857C4" };
const h2: CSSProperties = { margin: 0, fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 30, lineHeight: 1.12 };
const center: CSSProperties = { display: "inline-flex", alignItems: "center", justifyContent: "center" };
const heroChip: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  padding: "8px 12px",
  borderRadius: 999,
  background: "#FFFFFF",
  font: "600 13px var(--font-body)",
  boxShadow: "0 8px 20px rgba(14,27,61,.08)",
};
const footLink: CSSProperties = { color: "#4A5675", minHeight: 32, display: "inline-flex", alignItems: "center" };

/** 390px mobile layout of /dubai (DubaiMobile.dc.html), shown at 480px and below. */
export function DubaiMobile({ app }: { app: Application }) {
  const { f, on, e1, e2, cvField } = app;
  const [tl, setTl] = useState(5);
  const faq = useAccordion(0);

  const goApply = () => {
    const el = document.getElementById("m-apply");
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };
  const showStep1 = !app.done && app.step === 1;
  const showStep2 = !app.done && app.step === 2;

  return (
    <div className="db-mob" style={{ background: "#F2F2F2", color: "#0E1B3D", fontFamily: "var(--font-body)", position: "relative", overflowX: "clip", paddingBottom: 96 }}>
      <header
        className="sp-sticky-hdr"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 40,
          background: "rgba(242,242,242,.97)",
          borderBottom: "1px solid #DDE2EC",
          padding: "10px 16px",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <Link href={routes.home} aria-label="Surely Placed home" style={{ display: "inline-flex", minHeight: 44, alignItems: "center", marginRight: "auto" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={media.logo} alt="Surely Placed" style={{ height: 32, width: "auto" }} />
        </Link>
        <a
          href={contact.whatsapp}
          target="_blank"
          rel="noopener"
          aria-label={`WhatsApp ${contact.phoneUs}`}
          style={{ ...center, width: 44, height: 44, borderRadius: 14, background: "#E6F6F4", color: "#17766E" }}
        >
          <WhatsAppIcon size={20} />
        </a>
      </header>

      <main>
        {/* Hero + form */}
        <section style={{ position: "relative", overflow: "hidden", padding: "36px 16px 40px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="db-kenm db-hero-photo"
            src={blob("76ad126b49b442c3169464d1280c6b8c")}
            alt=""
            style={{ position: "absolute", left: 0, top: 0, width: "100%", height: 440, objectFit: "cover", objectPosition: "62% 60%" }}
          />
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 0,
              top: 0,
              width: "100%",
              height: 440,
              background: "linear-gradient(180deg, rgba(242,242,242,.92) 0%, rgba(242,242,242,.78) 55%, #F2F2F2 100%)",
            }}
          />
          <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 16, padding: "0 4px" }}>
            <p style={{ ...eyebrow, font: "600 13px/1.4 var(--font-body)", textWrap: "balance" }}>Super {cohortSize} · Dubai Job Migration Programme · Batch 1</p>
            <h1 style={{ margin: 0, fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 46, lineHeight: 1.02, letterSpacing: "-0.02em" }}>
              Build your tech career in <span style={{ color: "#2857C4" }}>Dubai.</span>
            </h1>
            <p style={{ margin: 0, fontSize: 16, lineHeight: 1.55, color: "#4A5675" }}>
              A 3-month residency in Dubai for {cohortSize} tech professionals. Flight, work visa, stay and food covered, with mentors who live and train with you.
            </p>
            <HeroFacts compact />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <span style={{ ...heroChip, color: "#4A5675", opacity: 0.75 }}>
                Batch 1 · Closed · <s>Moves 21 Jan 2027</s>
              </span>
              <span style={heroChip}>Batch 2 · Moves 21 Feb 2027 · {cohortSize} seats</span>
              <span style={heroChip}>
                <span className="pulse" style={{ width: 7, height: 7, borderRadius: "50%", background: "#D93F3F" }} />
                <span suppressHydrationWarning>{app.countdownShort}</span>
              </span>
            </div>
          </div>

          <div
            id="m-apply"
            style={{
              scrollMarginTop: 72,
              position: "relative",
              marginTop: 22,
              background: "#FFFFFF",
              borderRadius: 28,
              boxShadow: "0 30px 80px rgba(14,27,61,.14)",
              padding: "22px 18px",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ flex: 1, height: 4, borderRadius: 2, background: "#2857C4" }} />
              <span style={{ flex: 1, height: 4, borderRadius: 2, background: app.step === 2 || app.done ? "#2857C4" : "#DDE2EC", transition: "background .4s" }} />
              <span style={{ font: "600 12px var(--font-body)", color: "#4A5675", whiteSpace: "nowrap" }}>Step {app.done ? 2 : app.step} of 2</span>
            </div>

            {showStep1 && (
              <div className="vin" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <Input label="Full name" autoComplete="name" required placeholder="Your full name" value={f.name} onChange={on.name} error={e1.name} />
                <Input label="Email" type="email" autoComplete="email" required placeholder="you@email.com" value={f.email} onChange={on.email} error={e1.email} />
                <div style={{ display: "grid", gridTemplateColumns: "104px minmax(0, 1fr)", gap: 8, alignItems: "end" }}>
                  <Select label="Code" autoComplete="tel-country-code" required value={f.cc} onChange={on.cc} options={ccOptsMobile} />
                  <Input label="WhatsApp number" type="tel" inputMode="tel" autoComplete="tel-national" required placeholder="98765 43210" value={f.phone} onChange={on.phone} error={e1.phone} />
                </div>
                <Button variant="primary" size="lg" onClick={() => app.toStep2()}>
                  Check Eligibility Now
                </Button>
                <span style={{ fontSize: 13, color: "#4A5675" }}>
                  Next, we’ll ask about your experience and your resume. See our <Link href={routes.privacy}>Privacy Policy</Link>.
                </span>
              </div>
            )}

            {showStep2 && (
              <div className="vin" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                <Input label="Current city and country" placeholder="e.g. Pune, India" value={f.city} onChange={on.city} error={e2.city} />
                <Select label="Current role" placeholder="Choose your track" value={f.role} onChange={on.role} options={roleOpts} />
                <Select label="Years of experience" placeholder="Choose one" value={f.exp} onChange={on.exp} options={expOpts} />
                <Input label="LinkedIn profile URL (optional)" placeholder="linkedin.com/in/your-name" value={f.linkedin} onChange={on.linkedin} error={e2.linkedin} />
                <Select label="Notice period" placeholder="Choose one" value={f.notice} onChange={on.notice} options={noticeOpts} />
                <Select label="How did you hear about us?" placeholder="Choose one" value={f.heard} onChange={on.heard} options={heardOpts} />
                <CvField cv={cvField} helpId="m-cv-help" padding={16} help="Tap to choose a file. PDF or Word, up to 5\u00A0MB." />
                {e2.selects && (
                  <p role="alert" style={{ margin: 0, fontSize: 13, color: "#C42B2B" }}>
                    Choose your role, experience, notice period and how you heard about us.
                  </p>
                )}
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    padding: 14,
                    borderRadius: 16,
                    border: `1px solid ${e2.consent ? "#C42B2B" : "#DDE2EC"}`,
                  }}
                >
                  <Checkbox
                    label="I agree to be contacted by Surely Placed by WhatsApp and email about this programme."
                    checked={f.consent}
                    onChange={app.onConsent}
                  />
                  <span style={{ fontSize: 12, color: "#4A5675", paddingLeft: 30 }}>
                    See our <Link href={routes.privacy}>Privacy Policy</Link>.
                  </span>
                  {e2.consent && (
                    <span role="alert" style={{ fontSize: 12, color: "#C42B2B", paddingLeft: 30 }}>
                      Please tick the box so we can send your test link.
                    </span>
                  )}
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    padding: 14,
                    borderRadius: 16,
                    border: `1px solid ${e2.feeAck ? "#C42B2B" : "#DDE2EC"}`,
                  }}
                >
                  <Checkbox
                    label={`I understand the programme fee: ${fee.upfront} + GST upfront (less any scholarship) and ${fee.success} only after I’m placed.`}
                    checked={f.feeAck}
                    onChange={app.onFeeAck}
                  />
                  <a className="tlink" href="#m-fees" style={{ fontSize: 12, paddingLeft: 30 }}>
                    See the full fee and refund terms
                  </a>
                  {e2.feeAck && (
                    <span role="alert" style={{ fontSize: 12, color: "#C42B2B", paddingLeft: 30 }}>
                      Please confirm you’ve read the programme fee.
                    </span>
                  )}
                </div>
                <SmsConsentField checked={f.sms} onChange={app.onSms} disabled={app.submitting} compact />
                {app.submitError && (
                  <p role="alert" style={{ margin: 0, fontSize: 13, color: "#C42B2B" }}>
                    {app.submitError}
                  </p>
                )}
                <Button variant="primary" size="lg" onClick={() => void app.submit()} disabled={app.submitting}>
                  {app.submitting ? "Submitting…" : "Submit application"}
                </Button>
                <Button variant="ghost" size="md" onClick={app.toStep1}>
                  Back
                </Button>
              </div>
            )}

            {app.done && (
              <div className="vin" role="status" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 18, borderRadius: 18, background: "#E6F6F4" }}>
                <span style={{ font: "600 20px var(--font-display)" }}>Application received.</span>
                <Link className="tlink" href={routes.dubaiThanks}>
                  See what happens next
                </Link>
              </div>
            )}
          </div>
          <ol aria-label="What happens next" style={{ listStyle: "none", margin: "18px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              "We message you on WhatsApp within 24 hours.",
              "You get your eligibility test link (₹6,000, via prepn.ai).",
              "You receive your score and your scholarship, in writing.",
              `You reserve one of the ${cohortSize} seats and move to Dubai on 21 February 2027.`,
            ].map((s, i) => (
              <li key={s} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <span style={{ ...center, flex: "none", width: 28, height: 28, borderRadius: "50%", background: "#0E1B3D", color: "#FFFFFF", font: "600 13px var(--font-body)" }}>{i + 1}</span>
                <span style={{ fontSize: 15, lineHeight: 1.5 }}>{s}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Founder reel */}
        <section id="m-founder" style={{ padding: "0 16px 40px" }}>
          <FounderReel compact onApply={goApply} />
        </section>

        {/* Risk on us */}
        <section id="m-risk" style={{ scrollMarginTop: 72, padding: "8px 16px 0" }}>
          <RiskOnUs compact />
        </section>

        {/* All included */}
        <section id="m-all-included" style={{ padding: "56px 16px 0" }}>
          <AllIncluded compact />
        </section>

        {/* Who it's for */}
        <section style={{ padding: "64px 20px", display: "flex", flexDirection: "column", gap: 18 }}>
          <p style={eyebrow}>Who it’s for</p>
          <h2 style={h2}>Built for tech professionals. No minimum experience.</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {tracks.map((t) => {
              const sel = f.role === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={sel}
                  onClick={() => app.setRole(t.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    minHeight: 60,
                    padding: "0 18px",
                    borderRadius: 18,
                    border: `2px solid ${sel ? "#2857C4" : "transparent"}`,
                    background: "#FFFFFF",
                    font: "600 16px var(--font-body)",
                    color: "#0E1B3D",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  {t.label}
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: "50%",
                      border: `2px solid ${sel ? "#2857C4" : "#C9D1E0"}`,
                      background: sel ? "#2857C4" : "#FFFFFF",
                      flex: "none",
                    }}
                  />
                </button>
              );
            })}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: 40,
                padding: "0 14px",
                borderRadius: 999,
                border: "1px solid #DDE2EC",
                background: "#FFFFFF",
                font: "600 13px var(--font-body)",
              }}
            >
              No minimum experience
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                minHeight: 40,
                padding: "0 14px",
                borderRadius: 999,
                background: "#0E1B3D",
                color: "#FFFFFF",
                font: "600 13px var(--font-body)",
              }}
            >
              Tech professionals only
            </span>
          </div>
        </section>

        {/* Included */}
        <section style={{ padding: "64px 20px", background: "#FFFFFF", display: "flex", flexDirection: "column", gap: 18 }}>
          <p style={eyebrow}>What the programme includes</p>
          <h2 style={{ ...h2, margin: "-6px 0 0", fontSize: 28 }}>Three months. One focused plan.</h2>
          <div style={{ borderRadius: 24, overflow: "hidden", height: 220 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={blob("798d852e015722d5a1d420c122ffcea2")}
              alt="A mentor leading a cloud architecture session with two experienced tech professionals"
              loading="lazy"
              style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "45% 40%" }}
            />
          </div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 8 }}>
            {included.map((item) => (
              <li key={item} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 16, lineHeight: 1.5 }}>
                <span style={{ ...center, flex: "none", width: 24, height: 24, borderRadius: "50%", background: "#38BDB1" }}>
                  <CheckIcon size={12} stroke="#0E1B3D" width={3.5} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </section>

        {/* Selection timeline (tap a step to fill up to it) */}
        <section style={{ padding: "64px 20px", display: "flex", flexDirection: "column", gap: 22 }}>
          <p style={eyebrow}>How selection works</p>
          <h2 style={h2}>Six steps from here to Dubai.</h2>
          <div style={{ position: "relative" }}>
            <div aria-hidden="true" style={{ position: "absolute", left: 19, top: 20, bottom: 20, width: 3, borderRadius: 3, background: "#DDE2EC" }}>
              <div style={{ width: "100%", height: (tl / 5) * 100 + "%", borderRadius: 3, background: "#38BDB1", transition: "height .5s cubic-bezier(.7,0,.2,1)" }} />
            </div>
            <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 18 }}>
              {selectionSteps.map((t, i) => {
                const isLit = i <= tl;
                return (
                  <li key={t.title}>
                    <button
                      type="button"
                      onClick={() => setTl(i)}
                      style={{
                        display: "flex",
                        gap: 16,
                        alignItems: "flex-start",
                        background: "none",
                        border: 0,
                        padding: 0,
                        textAlign: "left",
                        cursor: "pointer",
                        font: "inherit",
                        color: "#0E1B3D",
                      }}
                    >
                      <span
                        style={{
                          ...center,
                          flex: "none",
                          position: "relative",
                          width: 40,
                          height: 40,
                          borderRadius: "50%",
                          font: "600 15px var(--font-display)",
                          background: isLit ? "#2857C4" : "#FFFFFF",
                          color: isLit ? "#FFFFFF" : "#0E1B3D",
                          boxShadow: `0 0 0 5px #F2F2F2, 0 0 0 6px ${isLit ? "#2857C4" : "#DDE2EC"}`,
                          transition: "background .3s, color .3s",
                        }}
                      >
                        {i + 1}
                      </span>
                      <span style={{ display: "flex", flexDirection: "column", gap: 4, paddingTop: 8 }}>
                        <span style={{ font: "600 17px var(--font-display)" }}>{t.title}</span>
                        {t.note && <span style={{ fontSize: 14, color: "#4A5675" }}>{t.note}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
          <p style={{ margin: 0, padding: 16, borderRadius: 18, background: "#FFFFFF", fontSize: 15, lineHeight: 1.55 }}>
            Your test score sets your scholarship: top scorers can get up to 100% off the {fee.upfrontShort} upfront fee. Only {cohortSize} seats, offered in order of
            results.
          </p>
        </section>

        {/* Investment */}
        <section id="m-fees" style={{ scrollMarginTop: 72, padding: "0 20px 40px" }}>
          <Investment compact />
        </section>

        {/* Entity */}
        <section style={{ padding: "0 20px 64px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ background: "#0E1B3D", color: "#FFFFFF", borderRadius: 24, padding: 22, display: "flex", flexDirection: "column", gap: 8 }}>
            <span style={{ font: "600 13px var(--font-body)", letterSpacing: ".08em", textTransform: "uppercase", color: "#B8C3DA" }}>Registered entity</span>
            <h3 style={{ margin: 0, font: "600 20px var(--font-display)" }}>Surely Placed FZCO</h3>
            <span style={{ fontSize: 15, color: "#D6DDEB" }}>IFZA Business Park, Dubai · +1 (332) 234-0367 · contact@surelyplaced.com</span>
          </div>
        </section>

        {/* FAQ */}
        <section style={{ padding: "0 20px 64px", display: "flex", flexDirection: "column", gap: 16 }}>
          <h2 style={{ ...h2, fontSize: 28, lineHeight: "normal" }}>Straight answers.</h2>
          <div style={{ borderTop: "1px solid #DDE2EC" }}>
            {faqs.map((q, i) => (
              <div key={q.q} className={`acc${faq.isOpen(i) ? " open" : ""}`} style={{ borderBottom: "1px solid #DDE2EC" }}>
                <h3 style={{ margin: 0 }}>
                  <button
                    type="button"
                    aria-expanded={faq.isOpen(i)}
                    aria-controls={`mfaq-${i}`}
                    onClick={() => faq.toggle(i)}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 16,
                      minHeight: 60,
                      padding: "12px 0",
                      background: "none",
                      border: 0,
                      textAlign: "left",
                      cursor: "pointer",
                      font: "600 17px/1.35 var(--font-display)",
                      color: "#0E1B3D",
                    }}
                  >
                    <span>{q.q}</span>
                    <span className="pl" style={{ ...center, flex: "none", width: 34, height: 34, borderRadius: "50%", background: "#FFFFFF", boxShadow: "0 0 0 1px #DDE2EC" }}>
                      <PlusIcon size={16} />
                    </span>
                  </button>
                </h3>
                <div className="ab" id={`mfaq-${i}`} role="region">
                  <div>
                    <p style={{ margin: "0 0 16px", fontSize: 15, lineHeight: 1.6, color: "#4A5675" }}>
                      {q.q === "What is the refund policy?" ? (
                        <>
                          Our <Link href={routes.refund}>Refund &amp; Cancellation Policy</Link> sets out how refunds and cancellations work, alongside the
                          programme T&amp;C. Please read it before you pay for anything.
                        </>
                      ) : (
                        q.a
                      )}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
        <div style={{ padding: "0 16px 28px" }}>
          <a className="btn btn-p btn-lg" href="#m-apply" style={{ width: "100%", justifyContent: "center" }}>
            Check eligibility
          </a>
        </div>
      </main>

      <footer style={{ background: "#FFFFFF", borderTop: "1px solid #DDE2EC", padding: "32px 20px", display: "flex", flexDirection: "column", gap: 12 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={media.logo} alt="Surely Placed" loading="lazy" style={{ height: 32, width: "auto", alignSelf: "flex-start" }} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", fontSize: 13 }}>
          <Link href={routes.privacy} style={footLink}>
            Privacy Policy
          </Link>
          <Link href={routes.terms} style={footLink}>
            Terms of Service
          </Link>
          <Link href={routes.smsTerms} style={footLink}>
            SMS Terms
          </Link>
          <Link href={routes.smsConsent} style={footLink}>
            SMS Consent
          </Link>
          <Link href={routes.refund} style={footLink}>
            Refund &amp; Cancellation Policy
          </Link>
        </div>
        <span style={{ fontSize: 13, color: "#4A5675" }}>© 2026 Surely Placed. All rights reserved.</span>
      </footer>

      <div
        className="sp-mbar"
        style={{
          position: "fixed",
          left: 12,
          right: 12,
          bottom: 12,
          zIndex: 45,
          display: "flex",
          gap: 8,
          padding: 8,
          background: "#FFFFFF",
          borderRadius: 20,
          boxShadow: "0 20px 60px rgba(14,27,61,.2)",
          boxSizing: "border-box",
        }}
      >
        <span style={{ flex: 1, display: "flex" }}>
          <Button variant="primary" size="lg" onClick={goApply} style={{ width: "100%" }}>
            Check Eligibility Now
          </Button>
        </span>
        <a
          href={contact.whatsapp}
          target="_blank"
          rel="noopener"
          aria-label="WhatsApp"
          style={{ ...center, gap: 6, flex: "none", height: 52, padding: "0 12px", borderRadius: 14, background: "#E6F6F4", color: "#17766E", font: "600 13px var(--font-body)" }}
        >
          <WhatsAppIcon />
          WhatsApp
        </a>
      </div>
    </div>
  );
}
