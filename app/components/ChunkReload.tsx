"use client";

import { useEffect } from "react";

/**
 * After a new version is deployed, a tab that was open before can ask for script files that no longer exist
 * and shows "Application error: a client-side exception". When that happens, reload the page once to pick up
 * the new version (guarded so it can never loop).
 */
export default function ChunkReload() {
  useEffect(() => {
    const isChunkError = (m: unknown) => /Failed to load chunk|ChunkLoadError|Loading chunk .* failed/i.test(String(m));
    const reload = () => {
      const last = Number(sessionStorage.getItem("pv-chunk-reload") ?? 0);
      if (Date.now() - last < 30000) return;
      sessionStorage.setItem("pv-chunk-reload", String(Date.now()));
      location.reload();
    };
    const onError = (e: ErrorEvent) => { if (isChunkError(e.message) || isChunkError(e.error?.message)) reload(); };
    const onRejection = (e: PromiseRejectionEvent) => { if (isChunkError((e.reason as Error | undefined)?.message ?? e.reason)) reload(); };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => { window.removeEventListener("error", onError); window.removeEventListener("unhandledrejection", onRejection); };
  }, []);
  return null;
}
