import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";
import listings from "../data/listings.json";
import { safeImagePath, safeListingUrl } from "./board";
import { readFeatures } from "./features";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";
const cache = globalThis as unknown as { dbPool?: pg.Pool; dbLocal?: Promise<PGlite> };

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await cache.dbPool.query(text, params)).rows as T[];
  }
  const building =
    process.env.npm_lifecycle_event === "build" || process.env.NEXT_PHASE === "phase-production-build";
  if (published && !building) {
    throw new Error("DATABASE_URL is not set");
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return (await (await cache.dbLocal).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : ".pglite");
  await db.exec("create table if not exists schema_migrations (name text primary key)");
  const done = new Set(
    (await db.query<{ name: string }>("select name from schema_migrations")).rows.map((row) => row.name),
  );
  const files = (await readdir(path.join(process.cwd(), "migrations")).catch(() => []))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files.filter((name) => !done.has(name))) {
    const body = await readFile(path.join(process.cwd(), "migrations", file), "utf8");
    await db.transaction(async (tx) => {
      await tx.exec(body);
      await tx.query("insert into schema_migrations (name) values ($1)", [file]);
    });
  }
  return db;
}

type SeedListing = (typeof listings)[number] & {
  listing_url?: string | null;
  image_path?: string | null;
  features?: unknown;
};

function samePrice(
  left: { price: number | null; price_missing: boolean },
  right: { price: number | null; price_missing: boolean },
) {
  const leftMissing = Boolean(left.price_missing) || left.price == null;
  const rightMissing = Boolean(right.price_missing) || right.price == null;
  if (leftMissing || rightMissing) return leftMissing && rightMissing;
  return Number(left.price) === Number(right.price);
}

async function syncListings() {
  const wanted = new Set<string>();
  for (const row of listings as SeedListing[]) {
    wanted.add(row.id);
    const current = await sql<{ price: number | null; price_missing: boolean }>(
      "select price, price_missing from listings where id = $1",
      [row.id],
    );
    const previous = current[0];
    const priceChanged = previous != null && !samePrice(previous, row);
    await sql(
      `insert into listings
        (id, source, neighborhood, street, rooms, price, price_missing, floor, size_sqm, project, page_scope, listing_url, image_path, features)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$15::jsonb)
       on conflict (id) do update set
         source = excluded.source,
         neighborhood = excluded.neighborhood,
         street = excluded.street,
         rooms = excluded.rooms,
         previous_price = case when $14 then listings.price else listings.previous_price end,
         previous_price_missing = case when $14 then listings.price_missing else listings.previous_price_missing end,
         price_changed_at = case when $14 then now() else listings.price_changed_at end,
         price = excluded.price,
         price_missing = excluded.price_missing,
         floor = excluded.floor,
         size_sqm = excluded.size_sqm,
         project = excluded.project,
         page_scope = excluded.page_scope,
         listing_url = excluded.listing_url,
         image_path = excluded.image_path,
         features = excluded.features`,
      [
        row.id,
        row.source,
        row.neighborhood,
        row.street,
        row.rooms,
        row.price,
        row.price_missing,
        row.floor,
        row.size_sqm,
        row.project,
        row.page_scope,
        safeListingUrl(row.source, row.listing_url),
        safeImagePath(row.image_path),
        priceChanged,
        JSON.stringify(readFeatures(row.features)),
      ],
    );
  }
  const existing = await sql<{ id: string }>("select id from listings");
  for (const row of existing) {
    if (wanted.has(row.id)) continue;
    const marks = await sql<{ n: number }>("select count(*)::int as n from marks where listing_id = $1", [row.id]);
    const notes = await sql<{ n: number }>("select count(*)::int as n from notes where listing_id = $1", [row.id]);
    if ((marks[0]?.n ?? 0) > 0 || (notes[0]?.n ?? 0) > 0) continue;
    await sql("delete from listings where id = $1", [row.id]);
  }
}

export async function ensureSeed() {
  await syncListings();
  const messages = await sql<{ n: number }>("select count(*)::int as n from messages");
  if ((messages[0]?.n ?? 0) === 0) {
    await sql("insert into messages (author, body) values ($1, $2)", [
      "הסוכן",
      "כאן מתחיל המחקר. סמנו דירות, כתבו הערות, וכתבו לי מה לבדוק בהמשך. הסימונים נשמרים ללוח המשותף.",
    ]);
  }
}
