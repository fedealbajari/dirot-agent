import { cleanPerson, TAGS } from "../../../lib/board";
import { ensureSeed, sql } from "../../../lib/db";
import { listingExists, marksFull, tooManyWrites } from "../../../lib/limits";
import { requireWriteSession } from "../../../lib/password";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const person = cleanPerson(body?.person);
  const listingId = typeof body?.listingId === "string" ? body.listingId : "";
  const tag = typeof body?.tag === "string" ? body.tag : "";
  if (!person || !/^L\d{3}$/.test(listingId) || !TAGS.includes(tag as (typeof TAGS)[number])) {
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
  const existing = await sql(
    "select 1 from marks where listing_id = $1 and person = $2 and tag = $3",
    [listingId, person, tag],
  );
  if (existing.length > 0) {
    await sql("delete from marks where listing_id = $1 and person = $2 and tag = $3", [
      listingId,
      person,
      tag,
    ]);
    return Response.json({ on: false });
  }
  if (await marksFull()) {
    return Response.json({ error: "הלוח מלא" }, { status: 429 });
  }
  await sql("insert into marks (listing_id, person, tag) values ($1, $2, $3)", [listingId, person, tag]);
  return Response.json({ on: true });
}
