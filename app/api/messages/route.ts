import { cleanPerson, cleanText } from "../../../lib/board";
import { sql } from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const person = cleanPerson(body?.person);
  const text = cleanText(body?.body, 800);
  if (!person || !text) {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  const rows = await sql(
    "insert into messages (author, body) values ($1, $2) returning id, author, body, created_at",
    [person, text],
  );
  return Response.json(rows[0]);
}
