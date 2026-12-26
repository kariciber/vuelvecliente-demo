export const PIXEL_ID = "1636516774890444";
export const CONSENT_KEY = "vuelvecliente.demo.metaConsent.v1";
export const CONSENT_AGE = 180 * 24 * 60 * 60 * 1000;

export function readConsent(storage, now = Date.now(), key = CONSENT_KEY) {
  try {
    const value = JSON.parse(storage.getItem(key));
    if (value && ["accepted", "rejected"].includes(value.choice) &&
        Number.isFinite(value.at) && value.at <= now && now - value.at < CONSENT_AGE) {
      return value.choice;
    }
  } catch {}
  return null;
}

export function saveConsent(storage, choice, now = Date.now(), key = CONSENT_KEY) {
  if (!["accepted", "rejected"].includes(choice)) return false;
  try {
    storage.setItem(key, JSON.stringify({ choice, at: now }));
    return true;
  } catch {
    // Don't retain a previous opt-in if the preference cannot be updated.
    try { storage.removeItem(key); } catch {}
    return false;
  }
}

export function startMetaPixel(choice, win = window, doc = document) {
  if (choice !== "accepted" || win.fbq || win._fbq) return false;
  const n = function (...args) {
    if (n.callMethod) n.callMethod.apply(n, args);
    else n.queue.push(args);
  };
  n.push = n;
  n.loaded = true;
  n.version = "2.0";
  n.queue = [];
  win.fbq = win._fbq = n;
  // Do not enable automatic event detection or send customer fields.
  n("set", "autoConfig", false, PIXEL_ID);
  n("init", PIXEL_ID);
  n("track", "PageView");
  const script = doc.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  doc.head.appendChild(script);
  return true;
}

export function revokeMetaPixel(win = window, doc = document) {
  if (typeof win.fbq === "function") win.fbq("consent", "revoke");
  // Best effort: clear Meta first-party cookies visible to this origin.
  const paths = new Set(["/", "/vuelvecliente-demo", "/vuelvecliente-demo/"]);
  for (const name of ["_fbp", "_fbc"]) {
    for (const path of paths) {
      try { doc.cookie = name + "=; Max-Age=0; Path=" + path + "; Secure; SameSite=Lax"; } catch {}
    }
  }
}
