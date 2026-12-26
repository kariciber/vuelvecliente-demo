import { readConsent, saveConsent } from "./metaPixel.js";

export const MEASUREMENT_ID = "G-2EXB3F6K37";
export const ANALYTICS_KEY = "vuelvecliente.demo.analyticsConsent.v1";
export const DEMO_URL = "https://kariciber.github.io/vuelvecliente-demo/";
const COOKIE_PREFIX = "vcdemo";
const COOKIE_PATH = "/vuelvecliente-demo/";
const DISABLE_KEY = "ga-disable-" + MEASUREMENT_ID;
const STATE_KEY = "__vuelveClienteAnalytics";
const PAGE_TITLE = "VuelveCliente - Demo pública";
const SECTIONS = new Set(["home", "clients", "followups", "detail", "tech"]);
const METHODS = new Set(["copy_email", "gmail", "mail_app"]);
const CONSENT = { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
const CAMPAIGN_SOURCES = new Set(["facebook", "instagram", "meta", "linkedin", "whatsapp", "google", "portfolio"]);
const CAMPAIGN_MEDIA = new Set(["paid_social", "social", "organic", "referral", "cpc", "email"]);

export const readAnalyticsConsent = (storage, now = Date.now()) => readConsent(storage, now, ANALYTICS_KEY);
export const saveAnalyticsConsent = (storage, choice, now = Date.now()) => saveConsent(storage, choice, now, ANALYTICS_KEY);

export function isPublicDemo(location) {
  return location?.origin === "https://kariciber.github.io" &&
    [COOKIE_PATH, "/vuelvecliente-demo", COOKIE_PATH + "index.html"].includes(location.pathname);
}

function safeReferrer(doc) {
  try {
    const url = new URL(doc.referrer);
    return ["https:", "http:"].includes(url.protocol) ? url.origin + "/" : "";
  } catch { return ""; }
}

function safeCampaign(location) {
  const params = new URLSearchParams(location.search || "");
  const source = params.get("utm_source")?.toLowerCase();
  const medium = params.get("utm_medium")?.toLowerCase();
  return {
    ...(CAMPAIGN_SOURCES.has(source) ? { campaign_source: source } : {}),
    ...(CAMPAIGN_MEDIA.has(medium) ? { campaign_medium: medium } : {}),
  };
}

function eventParams(win, doc) {
  return { send_to: MEASUREMENT_ID, page_location: DEMO_URL, page_title: PAGE_TITLE,
    page_referrer: safeReferrer(doc), ...safeCampaign(win.location) };
}

export function startDemoAnalytics(choice, win = window, doc = document) {
  if (choice !== "accepted" || !isPublicDemo(win.location) || win[STATE_KEY]?.active) return false;
  // Do not attach to an unrelated tag or load more than one script.
  if (!win[STATE_KEY] && typeof win.gtag === "function") return false;
  win[DISABLE_KEY] = false;
  const firstLoad = !win[STATE_KEY];
  if (firstLoad) {
    win.dataLayer = win.dataLayer || [];
    win.gtag = function () { win.dataLayer.push(arguments); };
    win[STATE_KEY] = { active: true };
    win.gtag("consent", "default", CONSENT);
    win.gtag("js", new Date());
  } else {
    win[STATE_KEY].active = true;
    win.gtag("consent", "update", CONSENT);
  }
  win.gtag("set", {
    cookie_prefix: COOKIE_PREFIX, cookie_path: COOKIE_PATH, cookie_domain: "none",
    cookie_expires: 180 * 24 * 60 * 60, cookie_update: false, cookie_flags: "SameSite=Lax;Secure",
    allow_google_signals: false, allow_ad_personalization_signals: false,
    url_passthrough: false, send_page_view: false,
  });
  const params = eventParams(win, doc);
  // No raw URL query, search terms, names, client IDs, form fields or email links.
  win.gtag("config", MEASUREMENT_ID, { ...params, send_page_view: false });
  win.gtag("event", "page_view", params);
  if (firstLoad) {
    const script = doc.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID;
    doc.head.appendChild(script);
  }
  return true;
}

export function trackDemoEvent(event, value, win = window, doc = document) {
  if (!win[STATE_KEY]?.active || win[DISABLE_KEY] || !isPublicDemo(win.location)) return false;
  let extra = {};
  if (event === "demo_section_view" && SECTIONS.has(value)) extra = { demo_section: value };
  else if (event === "demo_contact_click" && METHODS.has(value)) extra = { contact_method: value };
  else if (event !== "demo_inquiry_open" || value !== undefined) return false;
  win.gtag("event", event, { ...eventParams(win, doc), ...extra });
  return true;
}

export function revokeDemoAnalytics(win = window, doc = document) {
  const wasActive = !!win[STATE_KEY]?.active;
  win[DISABLE_KEY] = true;
  if (win[STATE_KEY]) win[STATE_KEY].active = false;
  if (wasActive && typeof win.gtag === "function") win.gtag("consent", "update", { ...CONSENT, analytics_storage: "denied" });
  // Only clear our own prefixed analytics cookies, never other projects' cookies.
  const names = new Set([COOKIE_PREFIX + "_ga", COOKIE_PREFIX + "_ga_" + MEASUREMENT_ID.slice(2)]);
  try {
    for (const part of doc.cookie.split(";")) {
      const name = part.split("=")[0].trim();
      if (/^vcdemo_+ga(?:_[A-Za-z0-9]+)?$/.test(name)) names.add(name);
    }
  } catch {}
  for (const name of names) {
    try { doc.cookie = name + "=; Max-Age=0; Path=" + COOKIE_PATH + "; Secure; SameSite=Lax"; } catch {}
  }
  return wasActive;
}
