import { cleanPerson, cleanText } from "../../../lib/board";
import { ensureSeed, sql } from "../../../lib/db";
import { listingExists, notesFull, tooManyWrites } from "../../../lib/limits";
import { requireWriteSession } from "../../../lib/password";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const person = cleanPerson(body?.person);
  const text = cleanText(body?.body, 500);
  const listingId = typeof body?.listingId === "string" ? body.listingId : "";
  if (!person || !text || !/^L\d{3}$/.test(listingId)) {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  await ensureSeed();
  const locked = await requireWriteSession(request);
  if (locked) return locked;
  if (await tooManyWrites()) {
    return Response.json({ error: "יותר מדי בקשות" }, { status: 429 });
  }
  if (!(await listingExists(listingId))) {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  if (await notesFull(listingId)) {
    return Response.json({ error: "הלוח מלא" }, { status: 429 });
  }
  const rows = await sql(
    "insert into notes (listing_id, person, body) values ($1, $2, $3) returning id, listing_id, person, body, created_at",
    [listingId, person, text],
  );
  return Response.json(rows[0]);
}
