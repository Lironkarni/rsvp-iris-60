import type { Config } from "@netlify/functions";
import { getDatabase } from "@netlify/database";
import { json } from "../../lib/auth.mts";

// Public endpoint: guests can submit / update their RSVP, but never read the guest list.
export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const body = await req.json().catch(() => ({}));

  const name = String(body.name ?? "").trim().slice(0, 200);
  const phone = String(body.phone ?? "").trim().slice(0, 40);
  const notes = String(body.notes ?? "").trim().slice(0, 1000);
  const digits = phone.replace(/\D/g, "");
  const status = body.status === "declined" ? "declined" : "confirmed";
  const rawCount = Math.floor(Number(body.count) || 0);
  const count = status === "confirmed" ? Math.min(Math.max(rawCount, 1), 20) : 0;

  if (name.length < 2 || digits.length < 9 || digits.length > 12) {
    return json({ error: "invalid input" }, 400);
  }

  const db = getDatabase();
  const [existing] = await db.sql`
    SELECT id FROM guests
    WHERE phone_digits = ${digits} OR (phone_digits = '' AND btrim(name) = ${name})
    ORDER BY (phone_digits = ${digits}) DESC, id ASC
    LIMIT 1`;

  if (existing) {
    await db.sql`
      UPDATE guests SET name = ${name}, phone = ${phone}, phone_digits = ${digits}, status = ${status},
        count = ${count}, notes = ${notes}, updated_at = NOW()
      WHERE id = ${existing.id}`;
  } else {
    await db.sql`
      INSERT INTO guests (name, phone, phone_digits, status, count, notes, updated_at)
      VALUES (${name}, ${phone}, ${digits}, ${status}, ${count}, ${notes}, NOW())`;
  }

  return json({ ok: true });
};

export const config: Config = { path: "/api/rsvp" };
