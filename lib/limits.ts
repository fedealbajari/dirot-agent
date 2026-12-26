import { sql } from "./db";

const WINDOW_MS = 60_000;
const MAX_WRITES_PER_WINDOW = 20;
const MAX_MESSAGES = 2000;
const MAX_NOTES = 4000;
const MAX_NOTES_PER_LISTING = 80;
const MAX_MARKS = 8000;

export async function tooManyWrites(): Promise<boolean> {
  await sql("delete from write_events where created_at < now() - interval '1 day'");
  const rows = await sql<{ n: number }>(
    "select count(*)::int as n from write_events where created_at > now() - ($1::int * interval '1 millisecond')",
    [WINDOW_MS],
  );
  if ((rows[0]?.n ?? 0) >= MAX_WRITES_PER_WINDOW) return true;
  await sql("insert into write_events default values");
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
