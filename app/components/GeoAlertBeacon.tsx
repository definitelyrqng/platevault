"use client";
import { useEffect } from "react";

/** Tells the server once per browser session that a visit started (the server decides if an alert is needed). */
export default function GeoAlertBeacon() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("pv-geo")) return;
      sessionStorage.setItem("pv-geo", "1");
    } catch { return; }
    if (/bot|crawl|spider|slurp|lighthouse|preview/i.test(navigator.userAgent)) return;
    let referrer = "";
    try { referrer = document.referrer ? new URL(document.referrer).host : ""; } catch { /* ignore */ }
    fetch("/api/geo-alert", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: location.pathname, referrer }),
      keepalive: true,
    }).catch(() => {});
  }, []);
  return null;
}
