"use client";
import { useEffect, useRef } from "react";

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loader;
function loadScript() {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.turnstile) return Promise.resolve();
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => { loader = null; reject(new Error("load failed")); };
      document.head.appendChild(s);
    });
  }
  return loader;
}

export default function Turnstile({ siteKey, onToken, onProblem, resetKey }) {
  const box = useRef(null);
  const widget = useRef(null);

  useEffect(() => {
    let dead = false;
    loadScript()
      .then(() => {
        if (dead || !box.current || !window.turnstile) return;
        widget.current = window.turnstile.render(box.current, {
          sitekey: siteKey,
          callback: (t) => onToken(t),
          "expired-callback": () => onToken(""),
          "error-callback": () => { onToken(""); if (onProblem) onProblem(); },
        });
      })
      .catch(() => { if (onProblem) onProblem(); });
    return () => {
      dead = true;
      if (widget.current !== null && window.turnstile) {
        try { window.turnstile.remove(widget.current); } catch {}
        widget.current = null;
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (widget.current !== null && window.turnstile) {
      try { window.turnstile.reset(widget.current); } catch {}
      onToken("");
    }
  }, [resetKey]);

  return <div ref={box} />;
}
