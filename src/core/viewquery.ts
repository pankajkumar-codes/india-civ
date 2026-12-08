// Shared links carry the place, lens and mode in the query too (`/?sel=state:KL#x=…&sel=state:KL`), so the Worker can
// give each link its own preview card (#99, worker/preview.js). The hash is what the map reads. At boot this moves those
// keys out of the address: a link with only the query (typed by hand) gets them as its hash, and the address bar is left
// with no stale place that a later copy of the address would carry. Other query values (utm_source, quiz, debug) stay.
const VIEW_KEYS = ["sel", "lens", "ey", "mode", "year", "adv", "x", "y", "z"];
export function adoptViewQuery() {
  try {
    const u = new URL(location.href), q = u.searchParams, found = VIEW_KEYS.filter((k) => q.has(k));
    if (!found.length) return;
    if (u.hash.length <= 1) { const h = new URLSearchParams(); for (const k of found) h.set(k, q.get(k) ?? ""); u.hash = h.toString(); }
    for (const k of found) q.delete(k);
    const rest = q.toString();
    history.replaceState(null, "", u.pathname + (rest ? "?" + rest : "") + u.hash);
  } catch { /* a sandboxed frame refuses replaceState; the hash is used as it is */ }
}
