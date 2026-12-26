import { cleanPerson, cleanText } from "../../../lib/board";
import { ensureSeed, sql } from "../../../lib/db";
import { messagesFull, tooManyWrites } from "../../../lib/limits";
import { requireWriteSession } from "../../../lib/password";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const person = cleanPerson(body?.person);
  const text = cleanText(body?.body, 800);
  if (!person || !text) {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  await ensureSeed();
  const locked = await requireWriteSession(request);
  if (locked) return locked;
  if (await tooManyWrites()) {
    return Response.json({ error: "יותר מדי בקשות" }, { status: 429 });
  }
  if (await messagesFull()) {
    return Response.json({ error: "השיחה מלאה" }, { status: 429 });
  }
  const rows = await sql(
    "insert into messages (author, body) values ($1, $2) returning id, author, body, created_at",
    [person, text],
  );
  return Response.json(rows[0]);
}
