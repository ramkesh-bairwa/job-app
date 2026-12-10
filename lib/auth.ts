// Works in both the Edge middleware and Node route handlers (Web Crypto).
export const COOKIE = "jobapp_session";

export async function tokenFor(password: string): Promise<string> {
  const data = new TextEncoder().encode(`job-app:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function expectedToken(): Promise<string | null> {
  const pw = process.env.APP_PASSWORD;
  return pw ? tokenFor(pw) : null;
}
