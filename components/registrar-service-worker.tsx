"use client";

import { useEffect } from "react";

/** Registra /sw.js (PWA) solo en producción, para no cachear en desarrollo. */
export function RegistrarServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Sin service worker la app funciona igual; solo no es instalable.
    });
  }, []);
  return null;
}
