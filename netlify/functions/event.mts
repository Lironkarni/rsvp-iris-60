import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { isAdmin, json, unauthorized } from "../../lib/auth.mts";

const clip = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export default async (req: Request) => {
  const db = getDatabase();

  if (req.method === "GET") {
    const [row] = await db.sql`SELECT title, subtitle, date, location FROM event_details WHERE id = 1`;
    return json(row || null);
  }

  if (req.method === "PUT") {
    if (!isAdmin(req)) return unauthorized();
    const body = await req.json().catch(() => ({}));
    const title = clip(body.title, 200);
    if (!title) return json({ error: "title required" }, 400);
    const subtitle = clip(body.subtitle, 1000);
    const date = clip(body.date, 200);
    const location = clip(body.location, 300);
    const [row] = await db.sql`
      INSERT INTO event_details (id, title, subtitle, date, location)
      VALUES (1, ${title}, ${subtitle}, ${date}, ${location})
      ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, subtitle = EXCLUDED.subtitle,
        date = EXCLUDED.date, location = EXCLUDED.location
      RETURNING title, subtitle, date, location`;
    return json(row);
  }

  return json({ error: "method not allowed" }, 405);
};

export const config: Config = { path: "/api/event" };
