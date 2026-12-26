import { ensureSeed } from "../../../lib/db";
import { tooManyWrites } from "../../../lib/limits";
import { createWriteSession, passwordMatches, sessionCookie } from "../../../lib/password";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  await ensureSeed();
  if (await tooManyWrites()) {
    return Response.json({ error: "יותר מדי בקשות" }, { status: 429 });
  }
  if (!passwordMatches(body?.password)) {
    return Response.json({ error: "סיסמה שגויה" }, { status: 401 });
  }
  const token = await createWriteSession();
  return Response.json(
    { ok: true },
    { headers: { "set-cookie": sessionCookie(token), "cache-control": "no-store" } },
  );
}
