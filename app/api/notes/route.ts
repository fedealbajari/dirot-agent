import { cleanPerson, cleanText } from "../../../lib/board";
import { sql } from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const person = cleanPerson(body?.person);
  const text = cleanText(body?.body, 500);
  const listingId = typeof body?.listingId === "string" ? body.listingId : "";
  if (!person || !text || !/^L\d{3}$/.test(listingId)) {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  const rows = await sql(
    "insert into notes (listing_id, person, body) values ($1, $2, $3) returning id, listing_id, person, body, created_at",
    [listingId, person, text],
  );
  return Response.json(rows[0]);
}
