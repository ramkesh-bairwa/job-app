// Browser-side fetch that never hangs: 15 s timeout, and a dropped tunnel (502/504/HTML) becomes a readable error.
export async function api<T = any>(url: string, init: RequestInit = {}, timeoutMs = 15000): Promise<{ ok: boolean; status: number; data: T | null; error: string }> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { cache: "no-store", ...init, signal: ctl.signal });
    if (r.status === 401) {
      location.href = "/login";
      return { ok: false, status: 401, data: null, error: "login required" };
    }
    const text = await r.text();
    let data: any = null;
    try {
      data = JSON.parse(text);
    } catch {
      return { ok: false, status: r.status, data: null, error: r.status >= 500 ? "Server se connection toot gaya (Mac ka tunnel). Khud dobara jud raha hai…" : `Error ${r.status}` };
    }
    return { ok: r.ok, status: r.status, data, error: r.ok ? "" : data?.error || `Error ${r.status}` };
  } catch (e) {
    const aborted = (e as Error).name === "AbortError";
    return { ok: false, status: 0, data: null, error: aborted ? "Server jawab nahi de raha (15 sec). Dobara koshish ho rahi hai…" : "Internet / server connection nahi hai. Dobara koshish ho rahi hai…" };
  } finally {
    clearTimeout(t);
  }
}
