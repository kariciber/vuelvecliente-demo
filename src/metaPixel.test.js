import test from "node:test";
import assert from "node:assert/strict";
import { PIXEL_ID, CONSENT_KEY, CONSENT_AGE, readConsent, saveConsent, startMetaPixel, revokeMetaPixel } from "./metaPixel.js";

function memory() {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key) };
}
function fakeBrowser() {
  const scripts = [], cookies = [];
  const doc = { createElement: tag => ({ tag }), head: { appendChild: node => scripts.push(node) }, set cookie(value) { cookies.push(value); } };
  return { win: {}, doc, scripts, cookies };
}

test("No consent, rejection, or invalid choice: no script or tracking", () => {
  const { win, doc, scripts } = fakeBrowser();
  for (const choice of [null, undefined, "rejected", true, "unknown"]) assert.equal(startMetaPixel(choice, win, doc), false);
  assert.equal(win.fbq, undefined);
  assert.equal(scripts.length, 0);
});
test("Explicit consent: only one PageView, no automatic configuration", () => {
  const { win, doc, scripts } = fakeBrowser();
  assert.equal(startMetaPixel("accepted", win, doc), true);
  assert.equal(startMetaPixel("accepted", win, doc), false);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, "https://connect.facebook.net/en_US/fbevents.js");
  assert.deepEqual(win.fbq.queue, [["set","autoConfig",false,PIXEL_ID],["init",PIXEL_ID],["track","PageView"]]);
});
test("Choice expires, corrupted and future records fail closed", () => {
  const s = memory(), now = 100000;
  assert.equal(readConsent(s, now), null);
  assert.equal(saveConsent(s, "accepted", now), true);
  assert.equal(readConsent(s, now + 1), "accepted");
  assert.equal(readConsent(s, now + CONSENT_AGE), null);
  assert.equal(readConsent(s, now - 1), null);
  assert.equal(saveConsent(s, "rejected", now), true);
  assert.equal(readConsent(s, now), "rejected");
  s.setItem(CONSENT_KEY, "broken");
  assert.equal(readConsent(s, now), null);
  assert.equal(readConsent(null, now), null);
  assert.equal(saveConsent(null, "accepted", now), false);
});
test("Withdrawal revokes Meta consent and expires only its cookies", () => {
  const { win, doc, cookies } = fakeBrowser();
  startMetaPixel("accepted", win, doc);
  revokeMetaPixel(win, doc);
  assert.deepEqual(win.fbq.queue.at(-1), ["consent","revoke"]);
  assert.equal(cookies.length, 6);
  assert.ok(cookies.every(value => /^_fb[pc]=; Max-Age=0;/.test(value)));
});
