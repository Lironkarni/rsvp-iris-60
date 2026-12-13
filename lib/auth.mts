import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function getSecret(): string | null {
  const pw = Netlify.env.get("ADMIN_PASSWORD");
  return pw && pw.length > 0 ? pw : null;
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(`rsvp-admin:${payload}`).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkPassword(password: unknown): boolean {
  const secret = getSecret();
  if (!secret || typeof password !== "string") return false;
  // Compare HMACs so lengths always match
  return safeEqual(sign(password, secret), sign(secret, secret));
}

export function issueToken(): string {
  const secret = getSecret()!;
  const exp = String(Date.now() + TOKEN_TTL_MS);
  return `${exp}.${sign(exp, secret)}`;
}

export function isAdmin(req: Request): boolean {
  const secret = getSecret();
  if (!secret) return false;
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, sign(exp, secret));
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export function unauthorized(): Response {
  return json({ error: "unauthorized" }, 401);
}
