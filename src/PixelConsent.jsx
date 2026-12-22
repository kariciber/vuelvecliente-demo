import React, { useEffect, useState } from "react";
import { readConsent, saveConsent, startMetaPixel, revokeMetaPixel, CONSENT_KEY } from "./metaPixel.js";

function storage() {
  try { return window.localStorage; } catch { return null; }
}

const SETTINGS_HASH = "#preferencias-privacidad";

export default function PixelConsent() {
  const [choice, setChoice] = useState(() => readConsent(storage()));
  const [open, setOpen] = useState(() => !readConsent(storage()) || location.hash === SETTINGS_HASH);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (choice === "accepted") startMetaPixel(choice);
  }, [choice]);

  useEffect(() => {
    const onHash = () => { if (location.hash === SETTINGS_HASH) setOpen(true); };
    const onStorage = (event) => {
      if (event.key !== CONSENT_KEY && event.key !== null) return;
      const next = readConsent(storage());
      if (choice === "accepted" && next !== "accepted") {
        revokeMetaPixel();
        location.reload();
      } else {
        setChoice(next);
        if (!next) setOpen(true);
      }
    };
    window.addEventListener("hashchange", onHash);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("storage", onStorage);
    };
  }, [choice]);

  function choose(next) {
    const saved = saveConsent(storage(), next);
    setChoice(next);
    if (next === "rejected") {
      const wasActive = typeof window.fbq === "function";
      revokeMetaPixel();
      if (wasActive && saved) {
        if (location.hash === SETTINGS_HASH) history.replaceState(null, "", location.pathname + location.search);
        location.reload();
        return;
      }
    }
    if (!saved) setNotice("No se pudo guardar la preferencia en este navegador. Se aplicará a esta visita; compruébala al volver.");
    else setNotice("");
    if (location.hash === SETTINGS_HASH) history.replaceState(null, "", location.pathname + location.search);
    setOpen(false);
  }

  return <>
    <button className="demo-cookie-settings" type="button" onClick={() => setOpen(true)} id="preferencias-privacidad">Preferencias de privacidad</button>
    {notice && <p role="status">{notice}</p>}
    {open && <section className="demo-cookie-banner" aria-labelledby="cookie-title">
      <h2 id="cookie-title">Tu privacidad</h2>
      <p>Con tu permiso, utilizamos el píxel de Meta para medir visitas procedentes de anuncios y facilitar la medición y personalización publicitaria de Meta. Puede recibir datos técnicos e identificadores del navegador. La demo funciona también si rechazas.</p>
      <p><a href="./legal/cookies.html">Política de cookies</a> · <a href="./legal/privacidad.html">Privacidad</a></p>
      <div className="demo-cookie-actions">
        <button type="button" onClick={() => choose("rejected")}>Rechazar publicidad</button>
        <button type="button" onClick={() => choose("accepted")}>Aceptar publicidad</button>
      </div>
      {choice && <button className="demo-cookie-settings" type="button" onClick={() => setOpen(false)}>Cerrar sin cambios</button>}
    </section>}
  </>;
}
