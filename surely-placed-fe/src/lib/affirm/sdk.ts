import { isOfficialSdkUrl, type AffirmCheckoutObject } from "./api.ts";

/**
 * Loads Affirm.js once per page and opens checkout in modal mode. The public key and SDK URL come
 * from the backend; only Affirm's official CDN URLs are accepted.
 */

type AffirmCheckoutResult =
  | { type: "success"; checkoutToken: string }
  | { type: "cancelled" }
  | { type: "validation_error"; message: string };

type AffirmGlobal = {
  ui: { ready: (cb: () => void) => void; error?: { on: (event: string, cb: () => void) => void } };
  checkout: ((obj: AffirmCheckoutObject) => void) & {
    open: (handlers: {
      onSuccess: (r: { checkout_token: string }) => void;
      onFail: (r?: unknown) => void;
      onOpen?: (token?: unknown) => void;
      onValidationError?: (r?: { message?: string }) => void;
    }) => void;
  };
};

declare global {
  interface Window {
    affirm?: AffirmGlobal;
    _affirm_config?: { public_api_key: string; script: string; locale: string; country_code: string };
  }
}

let loading: Promise<AffirmGlobal> | null = null;
let loadedKey = "";

export function loadAffirm({ publicKey, sdkUrl }: { publicKey: string; sdkUrl: string }): Promise<AffirmGlobal> {
  if (typeof window === "undefined") return Promise.reject(new Error("Affirm can only load in the browser"));
  if (!isOfficialSdkUrl(sdkUrl)) return Promise.reject(new Error("Unexpected Affirm script URL"));
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(publicKey)) return Promise.reject(new Error("Invalid Affirm public key"));
  if (loading && loadedKey === `${publicKey}|${sdkUrl}`) return loading;

  loadedKey = `${publicKey}|${sdkUrl}`;
  window._affirm_config = { public_api_key: publicKey, script: sdkUrl, locale: "en_US", country_code: "USA" };
  loading = new Promise<AffirmGlobal>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      loading = null;
      reject(new Error("Affirm took too long to load. Please refresh and try again."));
    }, 20_000);
    const done = () => {
      const a = window.affirm;
      if (!a?.ui?.ready) return;
      a.ui.ready(() => {
        window.clearTimeout(timeout);
        resolve(a);
      });
    };
    if (window.affirm?.ui?.ready) return done();
    const script = document.createElement("script");
    script.src = sdkUrl;
    script.async = true;
    script.onload = done;
    script.onerror = () => {
      window.clearTimeout(timeout);
      loading = null;
      reject(new Error("Affirm could not be loaded. Check your connection or disable content blockers, then try again."));
    };
    document.head.appendChild(script);
  });
  return loading;
}

export function openAffirmCheckout(affirm: AffirmGlobal, checkout: AffirmCheckoutObject, onOpen?: () => void): Promise<AffirmCheckoutResult> {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (r: AffirmCheckoutResult) => {
      if (!settled) {
        settled = true;
        resolve(r);
      }
    };
    affirm.checkout(checkout);
    affirm.checkout.open({
      onSuccess: (r) => settle(r?.checkout_token ? { type: "success", checkoutToken: r.checkout_token } : { type: "cancelled" }),
      onFail: () => settle({ type: "cancelled" }),
      onOpen: () => onOpen?.(),
      onValidationError: (r) => settle({ type: "validation_error", message: r?.message || "Affirm could not open checkout with these details." }),
    });
    affirm.ui.error?.on("close", () => settle({ type: "cancelled" }));
  });
}
