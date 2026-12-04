"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { apiBaseUrl, detectTimezone, normalizeWhatsApp, type BookCallRequest } from "@/lib/bookCall";
import { routes } from "@/lib/site";
import { useBookCallSubmit } from "@/lib/useBookCallSubmit";
import { closeAt, expOpts, heardOpts, noticeOpts, roleOpts } from "./data";

export type Fields = {
  name: string;
  email: string;
  cc: string;
  phone: string;
  city: string;
  role: string;
  exp: string;
  linkedin: string;
  notice: string;
  heard: string;
  consent: boolean;
  feeAck: boolean;
  sms: boolean;
};
type TextKey = Exclude<keyof Fields, "consent" | "feeAck" | "sms">;
const textKeys: TextKey[] = ["name", "email", "cc", "phone", "city", "role", "exp", "linkedin", "notice", "heard"];

const fmtSize = (b: number) => (b >= 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
const labelOf = (opts: { label: string; value: string }[], v: string) => opts.find((o) => o.value === v)?.label || v;

/**
 * Saves a step of the eligibility form to dubai_eligibility_leads. Never throws; resolves to the lead id or null.
 * With a resume, the step is sent as multipart and the server uploads the file to Google Drive.
 */
async function saveLead(step: "step1" | "step2", body: Record<string, unknown>, resume?: File): Promise<string | null> {
  try {
    let init: RequestInit = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    if (resume) {
      const form = new FormData();
      for (const [k, v] of Object.entries(body)) if (v !== null && v !== undefined) form.append(k, String(v));
      form.append("resume", resume, resume.name);
      init = { method: "POST", body: form };
    }
    const res = await fetch(`${apiBaseUrl()}/api/dubai-eligibility-leads/${step}`, init);
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: string };
    return data.id || null;
  } catch {
    return null;
  }
}

/** sessionStorage key used to prefill the Book A Call dialog on /dubai/thank-you. */
export const APPLICANT_KEY = "sp_dubai_applicant";

/**
 * The two-step eligibility application shared by the desktop and mobile layouts of /dubai:
 * field state, validation, resume upload, countdown and submit to `POST /book-call` (then on to /dubai/thank-you).
 */
export function useApplication() {
  const router = useRouter();
  const [f, setFields] = useState<Fields>({
    name: "",
    email: "",
    cc: "+91",
    phone: "",
    city: "",
    role: "",
    exp: "",
    linkedin: "",
    notice: "",
    heard: "",
    consent: false,
    feeAck: false,
    sms: false,
  });
  const [step, setStep] = useState<1 | 2>(1);
  const [err1, setErr1] = useState(false);
  const [err2, setErr2] = useState(false);
  const [cv, setCv] = useState<File | null>(null);
  const [cvDrag, setCvDrag] = useState(false);
  const [cvErr, setCvErr] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const request = useBookCallSubmit();
  const done = request.status === "success";
  const goTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lead = useRef<{ key: string; id: Promise<string | null> } | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const clock = setInterval(() => setNow(Date.now()), 30000);
    return () => {
      clearInterval(clock);
      clearTimeout(goTimer.current);
    };
  }, []);

  const setF = <K extends keyof Fields>(k: K, v: Fields[K]) => setFields((cur) => ({ ...cur, [k]: v }));
  const on = Object.fromEntries(textKeys.map((k) => [k, (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF(k, e.target.value)])) as Record<
    TextKey,
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void
  >;
  const onConsent = (c: boolean) => setF("consent", !!c);
  const onFeeAck = (c: boolean) => setF("feeAck", !!c);
  const onSms = (c: boolean) => setF("sms", !!c);
  const mobile = normalizeWhatsApp(f.phone, f.cc);

  const v1 = { name: f.name.trim().length > 1, email: /\S+@\S+\.\S+/.test(f.email), phone: !!mobile };
  const valid1 = v1.name && v1.email && v1.phone;
  const v2 = {
    city: f.city.trim().length > 1,
    linkedin: !f.linkedin.trim() || /linkedin\.com\//i.test(f.linkedin),
    selects: !!(f.role && f.exp && f.notice && f.heard),
    consent: !!f.consent,
    feeAck: !!f.feeAck,
  };
  const cvOk = !!cv;
  const valid2 = v2.city && v2.linkedin && v2.selects && v2.consent && v2.feeAck && cvOk;

  const takeFile = (file: File | null | undefined) => {
    if (!file) return;
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (["pdf", "doc", "docx"].indexOf(ext) < 0) {
      setCvErr("Upload a PDF or Word file (.pdf, .doc or .docx).");
      setCvDrag(false);
      return;
    }
    if (file.size > 5 * 1048576) {
      setCvErr("That file is over 5\u00A0MB. Please upload a smaller version.");
      setCvDrag(false);
      return;
    }
    setCv(file);
    setCvErr("");
    setCvDrag(false);
  };

  const cvShowErr = !!(cvErr || (err2 && !cv));
  const cvField = {
    cv,
    bar: "100%",
    meta: cv ? fmtSize(cv.size) + (request.submitting ? " · Uploading…" : " · Attached, sent with your application") : "",
    border: cvDrag ? "#2857C4" : cvShowErr ? "#C42B2B" : "#9AA6BF",
    bg: cvDrag ? "#EEF3FC" : "#FFFFFF",
    errText: cvErr || (err2 && !cv ? "Upload your resume to continue." : ""),
    errShow: cvShowErr,
    pick: (e: ChangeEvent<HTMLInputElement>) => {
      takeFile(e.target.files && e.target.files[0]);
      e.target.value = "";
    },
    over: (e: DragEvent<HTMLLabelElement>) => {
      e.preventDefault();
      setCvDrag(true);
    },
    leave: () => setCvDrag(false),
    drop: (e: DragEvent<HTMLLabelElement>) => {
      e.preventDefault();
      takeFile(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]);
    },
    remove: () => {
      if (request.submitting) return;
      setCv(null);
      setCvErr("");
    },
  };

  const diff = closeAt - now;
  const days = Math.max(0, Math.floor(diff / 864e5));
  const hrs = Math.max(0, Math.floor((diff % 864e5) / 36e5));

  return {
    f,
    on,
    onConsent,
    onFeeAck,
    onSms,
    submitting: request.submitting,
    submitError: request.status === "error" ? request.error : "",
    setRole: (id: string) => setF("role", id),
    step,
    done,
    err1,
    valid1,
    cvField,
    countdown: diff > 0 ? "Applications close in " + days + " days · " + hrs + " hrs" : "Applications for Batch 1 are closed",
    countdownShort: diff > 0 ? "Closes in " + days + " days" : "Applications closed",
    e1: {
      name: err1 && !v1.name ? "Enter your full name" : "",
      email: err1 && !v1.email ? "Enter a valid email address" : "",
      phone: err1 && !v1.phone ? "Enter a valid WhatsApp number for the selected code" : "",
    },
    e2: {
      city: err2 && !v2.city ? "Enter your city and country" : "",
      linkedin: err2 && !v2.linkedin ? "Enter a valid LinkedIn URL, or leave it blank" : "",
      selects: err2 && !v2.selects,
      consent: err2 && !v2.consent,
      feeAck: err2 && !v2.feeAck,
    },
    /** Step 1 → 2. Returns true when step 1 was valid. */
    toStep2: () => {
      if (!valid1) {
        setErr1(true);
        return false;
      }
      const key = [f.name.trim(), f.email.trim().toLowerCase(), mobile].join("|");
      if (lead.current?.key !== key) {
        lead.current = { key, id: saveLead("step1", { name: f.name.trim(), email: f.email.trim(), cc: f.cc, phone: f.phone.trim(), mobile, source: routes.dubai }) };
      }
      setErr1(false);
      setStep(2);
      return true;
    },
    toStep1: () => setStep(1),
    submit: async () => {
      if (!valid2 || !mobile || !cv) {
        setErr2(true);
        return;
      }
      setErr2(false);
      const leadId = lead.current?.id ?? Promise.resolve(null);
      void leadId.then((id) =>
        saveLead("step2", {
          id,
          email: f.email.trim(),
          city: f.city.trim(),
          role: labelOf(roleOpts, f.role),
          exp: labelOf(expOpts, f.exp),
          linkedin: f.linkedin.trim(),
          notice: labelOf(noticeOpts, f.notice),
          heard: labelOf(heardOpts, f.heard),
          consent: f.consent,
          feeAck: f.feeAck,
          sms: f.sms,
          resumeFilename: cv.name,
        }, cv)
      );
      const payload: BookCallRequest = {
        name: f.name,
        email: f.email,
        mobile,
        timezone: detectTimezone(),
        preferredCallWindow: "any",
        message: "Dubai Residency Job Migration Programme application (Batch 1).",
        source: routes.dubai,
        smsConsent: f.sms,
        details: {
          "Request type": "Dubai programme application",
          City: f.city.trim(),
          Role: labelOf(roleOpts, f.role),
          Experience: labelOf(expOpts, f.exp),
          LinkedIn: f.linkedin.trim(),
          "Notice period": labelOf(noticeOpts, f.notice),
          "Heard about us": labelOf(heardOpts, f.heard),
          "Contact consent (WhatsApp/email)": true,
          "Fee acknowledged": true,
        },
      };
      const result = await request.submit(payload, cv);
      if (!result) return;
      try {
        window.sessionStorage.setItem(APPLICANT_KEY, JSON.stringify({ name: f.name.trim(), email: f.email.trim(), phone: mobile }));
      } catch {}
      clearTimeout(goTimer.current);
      goTimer.current = setTimeout(() => router.push(routes.dubaiThanks), 1400);
    },
  };
}

export type Application = ReturnType<typeof useApplication>;
export type CvFieldState = Application["cvField"];
