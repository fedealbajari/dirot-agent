import { ensureSeed, sql } from "../../../lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const listings = await sql("select * from listings order by price nulls last, neighborhood, street");
  for (const listing of listings) {
    const name = String(listing.neighborhood ?? "");
    if (name === "נוה חן") listing.neighborhood = "נווה חן";
    if (name === "ביצרון ורמת ישראל") listing.neighborhood = "ביצרון";
  }
  const marks = await sql("select listing_id, person, tag from marks order by created_at");
  const notes = await sql("select id, listing_id, person, body, created_at from notes order by created_at");
  const messages = await sql("select id, author, body, created_at from messages order by created_at");
  return Response.json(
    { listings, marks, notes, messages },
    { headers: { "cache-control": "no-store" } },
  );
}
