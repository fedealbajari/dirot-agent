import { cleanPerson, cleanText } from "../../../lib/board";
import { ensureSeed, sql } from "../../../lib/db";
import { listingExists, notesFull, tooManyWrites } from "../../../lib/limits";
import { requireWriteSession } from "../../../lib/password";

export const dynamic = "force-dynamic";

function noteId(value: unknown): number | null {
  const id = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isInteger(id) || id < 1) return null;
  return id;
}

async function ownedNote(id: number, person: string) {
  const rows = await sql<{ id: number; person: string }>("select id, person from notes where id = $1", [id]);
  const note = rows[0];
  if (!note) return { error: Response.json({ error: "ההערה לא נמצאה" }, { status: 404 }) };
  if (note.person !== person) return { error: Response.json({ error: "אפשר לערוך או למחוק רק הערה שכתבתם" }, { status: 403 }) };
  return { note };
}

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

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => null);
  const person = cleanPerson(body?.person);
  const text = cleanText(body?.body, 500);
  const id = noteId(body?.id);
  if (!person || !text || id == null) {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  await ensureSeed();
  const locked = await requireWriteSession(request);
  if (locked) return locked;
  if (await tooManyWrites()) {
    return Response.json({ error: "יותר מדי בקשות" }, { status: 429 });
  }
  const owned = await ownedNote(id, person);
  if (owned.error) return owned.error;
  const rows = await sql(
    "update notes set body = $1 where id = $2 and person = $3 returning id, listing_id, person, body, created_at",
    [text, id, person],
  );
  return Response.json(rows[0]);
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);
  const person = cleanPerson(body?.person);
  const id = noteId(body?.id);
  if (!person || id == null) {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  await ensureSeed();
  const locked = await requireWriteSession(request);
  if (locked) return locked;
  if (await tooManyWrites()) {
    return Response.json({ error: "יותר מדי בקשות" }, { status: 429 });
  }
  const owned = await ownedNote(id, person);
  if (owned.error) return owned.error;
  await sql("delete from notes where id = $1 and person = $2", [id, person]);
  return Response.json({ ok: true });
}
