import type { Config } from "@netlify/functions";
import { checkPassword, issueToken, json } from "../../lib/auth.mts";

export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (!Netlify.env.get("ADMIN_PASSWORD")) return json({ error: "not configured" }, 503);
  const body = await req.json().catch(() => ({}));
  if (!checkPassword(body?.password)) {
    await new Promise((r) => setTimeout(r, 600));
    return json({ error: "invalid password" }, 401);
  }
  return json({ token: issueToken() });
};

export const config: Config = { path: "/api/admin/login" };
