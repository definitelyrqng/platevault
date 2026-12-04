"use client";
import { useEffect } from "react";

const WAIT_MS = 8000;       // send after this long without input
const AFTER_INPUT_MS = 1500;

/**
 * Tells the server once per browser session that a visit started (the server decides if an alert is needed).
 * It waits a moment so it can say whether anyone actually used the page, which feeds the bot-likelihood guess.
 */
export default function GeoAlertBeacon() {
  useEffect(() => {
    try { if (sessionStorage.getItem("pv-geo")) return; } catch { return; }
    if (/bot|crawl|spider|slurp|lighthouse|preview/i.test(navigator.userAgent)) return;

    const start = Date.now();
    const path = location.pathname;
    let referrer = "";
    try { referrer = document.referrer ? new URL(document.referrer).host : ""; } catch { /* ignore */ }

    const EVENTS = ["pointermove", "pointerdown", "touchstart", "wheel", "keydown"];
    let interacted = false;
    let sent = false;
    let timer = window.setTimeout(send, WAIT_MS);

    function onInput(e: Event) {
      if (!e.isTrusted || interacted) return;
      interacted = true;
      window.clearTimeout(timer);
      timer = window.setTimeout(send, AFTER_INPUT_MS);
    }
    function stop() {
      window.clearTimeout(timer);
      EVENTS.forEach((n) => window.removeEventListener(n, onInput));
      window.removeEventListener("pagehide", send);
    }
    function send() {
      if (sent) return;
      sent = true;
      stop();
      try { sessionStorage.setItem("pv-geo", "1"); } catch { /* ignore */ }
      fetch("/api/geo-alert", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path, referrer, interacted,
          seconds: Math.round((Date.now() - start) / 1000),
          automated: navigator.webdriver === true,
          noLanguage: !navigator.languages?.length,
          oddScreen: !screen.width || !window.outerWidth || (screen.width === 800 && screen.height === 600),
        }),
        keepalive: true,
      }).catch(() => {});
    }

    EVENTS.forEach((n) => window.addEventListener(n, onInput, { passive: true }));
    window.addEventListener("pagehide", send);
    return stop;
  }, []);
  return null;
}
