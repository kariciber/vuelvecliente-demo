import test from "node:test";
import assert from "node:assert/strict";
import { readConsent, saveConsent, CONSENT_KEY } from "./metaPixel.js";
import {
  MEASUREMENT_ID, ANALYTICS_KEY, DEMO_URL, readAnalyticsConsent,
  saveAnalyticsConsent, startDemoAnalytics, trackDemoEvent, revokeDemoAnalytics,
} from "./demoAnalytics.js";

const memory = () => {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
};
const fake = (url = DEMO_URL + "?utm_source=facebook&utm_medium=paid_social&utm_campaign=private@example.test") => {
  const scripts = [], deleted = [];
  const doc = { referrer: "https://example.test/private/path?email=private@example.test", createElement: tag => ({ tag }),
    head: { appendChild: node => scripts.push(node) },
    get cookie() { return "vcdemo_ga=abc; vcdemo_ga_2EXB3F6K37=x; _ga=other-project"; },
    set cookie(v) { deleted.push(v); } };
  const win = { location: new URL(url) };
  return { doc, win, scripts, deleted, calls: () => (win.dataLayer || []).map(args => Array.from(args)) };
};

test("Meta consent does not grant analytics; preferences expire independently", () => {
  const s = memory(), now = 100000;
  saveConsent(s, "accepted", now);
  assert.equal(readAnalyticsConsent(s, now), null);
  saveAnalyticsConsent(s, "rejected", now);
  assert.equal(readConsent(s, now), "accepted");
  assert.equal(readAnalyticsConsent(s, now), "rejected");
  assert.ok(s.getItem(CONSENT_KEY));
  assert.ok(s.getItem(ANALYTICS_KEY));
  assert.equal(readAnalyticsConsent(s, now + 180 * 24 * 60 * 60 * 1000), null);
});

test("No opt-in, no tag, no events; local development is not tracked", () => {
  const { win, doc, scripts } = fake();
  for (const choice of [null, undefined, "rejected", true]) assert.equal(startDemoAnalytics(choice, win, doc), false);
  assert.equal(trackDemoEvent("demo_inquiry_open", undefined, win, doc), false);
  assert.equal(scripts.length, 0);
  assert.equal(win.gtag, undefined);
  const local = fake("http://localhost:5173/");
  assert.equal(startDemoAnalytics("accepted", local.win, local.doc), false);
});

test("Accept once: one Google tag, one page_view, no raw URLs or advertising permissions", () => {
  const { win, doc, scripts, calls } = fake();
  assert.equal(startDemoAnalytics("accepted", win, doc), true);
  assert.equal(startDemoAnalytics("accepted", win, doc), false);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, "https://www.googletagmanager.com/gtag/js?id=" + MEASUREMENT_ID);
  const config = calls().find(c => c[0] === "config");
  assert.equal(config[1], MEASUREMENT_ID);
  assert.equal(config[2].send_page_view, false);
  const prefs = calls().find(c => c[0] === "set")[1];
  assert.equal(prefs.allow_google_signals, false);
  assert.equal(prefs.allow_ad_personalization_signals, false);
  assert.equal(prefs.cookie_path, "/vuelvecliente-demo/");
  assert.equal(calls()[0][2].ad_storage, "denied");
  assert.equal(calls()[0][2].analytics_storage, "granted");
  const pv = calls().filter(c => c[0] === "event" && c[1] === "page_view");
  assert.equal(pv.length, 1);
  assert.equal(pv[0][2].page_location, DEMO_URL);
  assert.equal(pv[0][2].page_referrer, "https://example.test/");
  assert.equal(pv[0][2].campaign_source, "facebook");
  assert.equal(pv[0][2].campaign_medium, "paid_social");
  assert.ok(!JSON.stringify(calls()).includes("private@example.test"));
});

test("Only approved event names and finite values are accepted", () => {
  const { win, doc, calls } = fake();
  startDemoAnalytics("accepted", win, doc);
  assert.equal(trackDemoEvent("demo_section_view", "clients", win, doc), true);
  assert.equal(trackDemoEvent("demo_inquiry_open", undefined, win, doc), true);
  assert.equal(trackDemoEvent("demo_contact_click", "gmail", win, doc), true);
  assert.equal(trackDemoEvent("demo_section_view", "private@example.test", win, doc), false);
  assert.equal(trackDemoEvent("demo_contact_click", "private@example.test", win, doc), false);
  assert.equal(trackDemoEvent("demo_inquiry_open", "unexpected", win, doc), false);
  assert.equal(trackDemoEvent("arbitrary", undefined, win, doc), false);
  assert.equal(calls().filter(c => c[0] === "event").length, 4);
  assert.ok(!JSON.stringify(calls()).includes("private@example.test"));
});

test("Withdrawal immediately disables events and clears only this project's GA cookies", () => {
  const { win, doc, deleted, calls } = fake();
  startDemoAnalytics("accepted", win, doc);
  assert.equal(revokeDemoAnalytics(win, doc), true);
  assert.equal(win["ga-disable-" + MEASUREMENT_ID], true);
  assert.equal(calls().at(-1)[2].analytics_storage, "denied");
  assert.equal(trackDemoEvent("demo_inquiry_open", undefined, win, doc), false);
  assert.ok(deleted.every(cookie => cookie.startsWith("vcdemo_ga") && cookie.includes("Path=/vuelvecliente-demo/")));
  assert.ok(deleted.length >= 2);
});

test("Does not attach to an existing unrelated Google tag", () => {
  const { win, doc, scripts } = fake();
  win.gtag = () => {};
  assert.equal(startDemoAnalytics("accepted", win, doc), false);
  assert.equal(scripts.length, 0);
});
