import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

const COOKIE = "board_write";
const published = (process.env.CURSOR_APP_ID?.trim() ?? "") !== "";

function configuredPassword(): string {
  const value = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (value) return value;
  // Local runs have no app secret. The published host never uses this fallback.
  if (!published) return "local-preview";
  return "";
}

function hashesMatch(input: string, expected: string): boolean {
  const left = createHash("sha256").update(input).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

export function passwordMatches(input: unknown): boolean {
  if (typeof input !== "string") return false;
  const expected = configuredPassword();
  if (!expected || input.length > 200) return false;
  return hashesMatch(input, expected);
}

function readCookie(request: Request): string {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export async function hasWriteSession(request: Request): Promise<boolean> {
  const token = readCookie(request);
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  await sql("delete from write_sessions where created_at < now() - interval '30 days'");
  const rows = await sql("select 1 from write_sessions where token = $1", [token]);
  return rows.length > 0;
}

export async function createWriteSession(): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await sql("insert into write_sessions (token) values ($1)", [token]);
  return token;
}

export function sessionCookie(token: string): string {
  const secure = published ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`;
}

export async function requireWriteSession(request: Request): Promise<Response | null> {
  if (await hasWriteSession(request)) return null;
  return Response.json({ error: "צריך סיסמה כדי לכתוב" }, { status: 401 });
}
