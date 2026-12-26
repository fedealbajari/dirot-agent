import { sql } from "./db";

const WINDOW_MS = 60_000;
const MAX_WRITES_PER_WINDOW = 40;
const MAX_MESSAGES = 400;
const MAX_NOTES = 800;
const MAX_NOTES_PER_LISTING = 40;
const MAX_MARKS = 4000;

const hits = globalThis as unknown as { boardWrites?: Map<string, number[]> };

export function tooManyWrites(request: Request, person: string): boolean {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const realIp = request.headers.get("x-real-ip")?.trim() ?? "";
  const key = `${forwarded || realIp || "local"}:${person}`;
  const now = Date.now();
  hits.boardWrites ??= new Map();
  const recent = (hits.boardWrites.get(key) ?? []).filter((stamp) => now - stamp < WINDOW_MS);
  if (recent.length >= MAX_WRITES_PER_WINDOW) {
    hits.boardWrites.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.boardWrites.set(key, recent);
  return false;
}

export async function listingExists(listingId: string): Promise<boolean> {
  const rows = await sql("select 1 from listings where id = $1", [listingId]);
  return rows.length > 0;
}

export async function messagesFull(): Promise<boolean> {
  const rows = await sql<{ n: number }>("select count(*)::int as n from messages");
  return (rows[0]?.n ?? 0) >= MAX_MESSAGES;
}

export async function notesFull(listingId: string): Promise<boolean> {
  const total = await sql<{ n: number }>("select count(*)::int as n from notes");
  if ((total[0]?.n ?? 0) >= MAX_NOTES) return true;
  const listing = await sql<{ n: number }>(
    "select count(*)::int as n from notes where listing_id = $1",
    [listingId],
  );
  return (listing[0]?.n ?? 0) >= MAX_NOTES_PER_LISTING;
}

export async function marksFull(): Promise<boolean> {
  const rows = await sql<{ n: number }>("select count(*)::int as n from marks");
  return (rows[0]?.n ?? 0) >= MAX_MARKS;
}
