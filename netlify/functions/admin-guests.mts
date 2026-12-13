import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { isAdmin, json, unauthorized } from "../../lib/auth.mts";

// Owner-only: list, bulk-add and delete guests.
export default async (req: Request) => {
  if (!isAdmin(req)) return unauthorized();
  const db = getDatabase();

  if (req.method === "GET") {
    const rows = await db.sql`
      SELECT id, name, phone, status, count, notes,
        COALESCE(to_char(updated_at AT TIME ZONE 'Asia/Jerusalem', 'YYYY-MM-DD'), '') AS "updatedAt"
      FROM guests
      ORDER BY updated_at DESC NULLS LAST, id DESC`;
    return json(rows);
  }

  if (req.method === "POST") {
    const body = await req.json().catch(() => ({}));
    const list = Array.isArray(body.guests) ? body.guests.slice(0, 1000) : [];
    let added = 0;
    for (const g of list) {
      const name = String(g?.name ?? "").trim().slice(0, 200);
      const phone = String(g?.phone ?? "").trim().slice(0, 40);
      if (!name) continue;
      await db.sql`
        INSERT INTO guests (name, phone, phone_digits, status, count)
        VALUES (${name}, ${phone}, ${phone.replace(/\D/g, "")}, 'pending', 0)`;
      added++;
    }
    return json({ added });
  }

  if (req.method === "DELETE") {
    const id = Number(new URL(req.url).searchParams.get("id"));
    if (!Number.isInteger(id)) return json({ error: "invalid id" }, 400);
    await db.sql`DELETE FROM guests WHERE id = ${id}`;
    return json({ ok: true });
  }

  return json({ error: "method not allowed" }, 405);
};

export const config: Config = { path: "/api/admin/guests" };
