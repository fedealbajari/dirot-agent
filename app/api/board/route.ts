import { ensureSeed, sql } from "../../../lib/db";
import { hasWriteSession } from "../../../lib/password";
import { lastScanTime, loadScanSettings } from "../../../lib/scan-settings";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  await ensureSeed();
  const unlocked = await hasWriteSession(request);
  const listings = await sql("select * from listings order by price nulls last, neighborhood, street");
  for (const listing of listings) {
    const name = String(listing.neighborhood ?? "");
    if (name === "נוה חן") listing.neighborhood = "נווה חן";
    if (name === "ביצרון ורמת ישראל") listing.neighborhood = "ביצרון";
  }
  const marks = await sql("select listing_id, person, tag from marks order by created_at");
  const notes = await sql("select id, listing_id, person, body, created_at from notes order by created_at");
  const messages = await sql("select id, author, body, created_at from messages order by created_at");
  const scanSettings = await loadScanSettings();
  const lastScan = await lastScanTime();
  return Response.json(
    { listings, marks, notes, messages, unlocked, scanSettings, lastScan },
    { headers: { "cache-control": "private, no-store" } },
  );
}
