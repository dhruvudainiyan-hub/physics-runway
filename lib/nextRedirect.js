const KEY = "pr_next";
const ok = (p) => typeof p === "string" && p.startsWith("/") && !p.startsWith("//");

export function setNext(path) {
  try { if (ok(path)) sessionStorage.setItem(KEY, path); } catch {}
}

export function takeNext() {
  try {
    const v = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return ok(v) ? v : "";
  } catch { return ""; }
}
