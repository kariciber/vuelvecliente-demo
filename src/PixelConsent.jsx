import React, { useEffect, useState } from "react";
import { readConsent, saveConsent, startMetaPixel, revokeMetaPixel, CONSENT_KEY } from "./metaPixel.js";
import { readAnalyticsConsent, saveAnalyticsConsent, startDemoAnalytics, revokeDemoAnalytics, ANALYTICS_KEY } from "./demoAnalytics.js";

function storage() {
  try { return window.localStorage; } catch { return null; }
}

const SETTINGS_HASH = "#preferencias-privacidad";
function readChoices() {
  return { meta: readConsent(storage()), analytics: readAnalyticsConsent(storage()) };
}
function complete(choices) { return !!choices.meta && !!choices.analytics; }
function clearSettingsHash() {
  if (location.hash === SETTINGS_HASH) history.replaceState(null, "", location.pathname + location.search);
}

export default function PixelConsent() {
  const [choices, setChoices] = useState(readChoices);
  const [draft, setDraft] = useState(choices);
  const [open, setOpen] = useState(() => !complete(choices) || location.hash === SETTINGS_HASH);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (choices.meta === "accepted") startMetaPixel(choices.meta);
    if (choices.analytics === "accepted") startDemoAnalytics(choices.analytics);
  }, [choices]);

  function openSettings() {
    setDraft(choices);
    setOpen(true);
  }

  useEffect(() => {
    const onHash = () => { if (location.hash === SETTINGS_HASH) openSettings(); };
    const onStorage = (event) => {
      if (![CONSENT_KEY, ANALYTICS_KEY, null].includes(event.key)) return;
      const next = readChoices();
      const revokedMeta = choices.meta === "accepted" && next.meta !== "accepted";
      const revokedAnalytics = choices.analytics === "accepted" && next.analytics !== "accepted";
      if (revokedMeta) revokeMetaPixel();
      if (revokedAnalytics) revokeDemoAnalytics();
      if (revokedMeta || revokedAnalytics) {
        clearSettingsHash();
        location.reload();
        return;
      }
      setChoices(next);
      setDraft(next);
      if (!complete(next)) setOpen(true);
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("storage", onStorage);
    };
  }, [choices]);

  function choose(next) {
    // Revoke immediately before any reload, and persist the two choices independently.
    const revokedMeta = next.meta !== "accepted" && choices.meta === "accepted";
    const revokedAnalytics = next.analytics !== "accepted" && choices.analytics === "accepted";
    if (next.meta !== "accepted") revokeMetaPixel();
    if (next.analytics !== "accepted") revokeDemoAnalytics();
    const metaSaved = saveConsent(storage(), next.meta);
    const analyticsSaved = saveAnalyticsConsent(storage(), next.analytics);
    setChoices(next);
    setDraft(next);
    clearSettingsHash();
    if ((revokedMeta || revokedAnalytics) && metaSaved && analyticsSaved) {
      location.reload();
      return;
    }
    setNotice(metaSaved && analyticsSaved ? "" : "No se pudo guardar alguna preferencia. Se aplicará a esta visita; compruébala al volver.");
    setOpen(false);
  }

  return <>
    <button className="demo-cookie-settings" type="button" onClick={openSettings} id="preferencias-privacidad">Preferencias de privacidad</button>
    {notice && <p role="status">{notice}</p>}
    {open && <section className="demo-cookie-banner" aria-labelledby="cookie-title">
      <h2 id="cookie-title">Tu privacidad</h2>
      <p>La demo funciona sin aceptar cookies opcionales. Puedes elegir por separado estas finalidades:</p>
      <label className="demo-cookie-option">
        <input type="checkbox" checked={draft.analytics === "accepted"} onChange={e => setDraft(old => ({ ...old, analytics: e.target.checked ? "accepted" : "rejected" }))} />
        <span><strong>Analítica (Google Analytics)</strong><br />Mide visitas y uso de la demo, sin configurar el envío de fichas ni datos escritos en formularios.</span>
      </label>
      <label className="demo-cookie-option">
        <input type="checkbox" checked={draft.meta === "accepted"} onChange={e => setDraft(old => ({ ...old, meta: e.target.checked ? "accepted" : "rejected" }))} />
        <span><strong>Publicidad (Meta)</strong><br />Mide visitas de anuncios y permite a Meta la medición y personalización publicitaria.</span>
      </label>
      <p><a href="./legal/cookies.html">Política de cookies</a> · <a href="./legal/privacidad.html">Privacidad</a></p>
      <div className="demo-cookie-actions">
        <button type="button" onClick={() => choose({ meta: "rejected", analytics: "rejected" })}>Rechazar todo</button>
        <button type="button" onClick={() => choose({ meta: "accepted", analytics: "accepted" })}>Aceptar todo</button>
        <button type="button" className="demo-cookie-save" onClick={() => choose({ meta: draft.meta === "accepted" ? "accepted" : "rejected", analytics: draft.analytics === "accepted" ? "accepted" : "rejected" })}>Guardar selección</button>
      </div>
      {complete(choices) && <button className="demo-cookie-settings" type="button" onClick={() => { clearSettingsHash(); setOpen(false); }}>Cerrar sin cambios</button>}
    </section>}
  </>;
}
