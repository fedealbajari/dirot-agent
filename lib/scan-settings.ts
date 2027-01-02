import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { sql } from "./db";
import { DEFAULT_SCAN_SETTINGS, readScanSettings, type ScanSettings } from "./scan-options";

export {
  DEFAULT_SCAN_SETTINGS,
  SCAN_DAYS,
  SCAN_NEIGHBORHOODS,
  SCAN_ROOMS,
  SCAN_SOURCES,
  readScanSettings,
  type ScanSettings,
} from "./scan-options";

function fromRow(row: Record<string, unknown>): ScanSettings {
  return (
    readScanSettings({
      enabled: row.enabled,
      hour: row.hour,
      minute: row.minute,
      days: row.days,
      rooms: row.rooms,
      max_price: row.max_price,
      neighborhoods: row.neighborhoods,
      sources: row.sources,
    }) ?? DEFAULT_SCAN_SETTINGS
  );
}

export async function ensureScanSettings() {
  await sql(
    `insert into scan_settings (id, enabled, hour, minute, days, rooms, max_price, neighborhoods, sources)
     values (1, $1, $2, $3, $4::jsonb, $5::jsonb, $6, $7::jsonb, $8::jsonb)
     on conflict (id) do nothing`,
    [
      DEFAULT_SCAN_SETTINGS.enabled,
      DEFAULT_SCAN_SETTINGS.hour,
      DEFAULT_SCAN_SETTINGS.minute,
      JSON.stringify(DEFAULT_SCAN_SETTINGS.days),
      JSON.stringify(DEFAULT_SCAN_SETTINGS.rooms),
      DEFAULT_SCAN_SETTINGS.max_price,
      JSON.stringify(DEFAULT_SCAN_SETTINGS.neighborhoods),
      JSON.stringify(DEFAULT_SCAN_SETTINGS.sources),
    ],
  );
}

export async function loadScanSettings(): Promise<ScanSettings> {
  await ensureScanSettings();
  const rows = await sql<Record<string, unknown>>("select * from scan_settings where id = 1");
  return rows[0] ? fromRow(rows[0]) : DEFAULT_SCAN_SETTINGS;
}

export async function saveScanSettings(settings: ScanSettings) {
  await ensureScanSettings();
  await sql(
    `update scan_settings set
      enabled = $1, hour = $2, minute = $3, days = $4::jsonb, rooms = $5::jsonb,
      max_price = $6, neighborhoods = $7::jsonb, sources = $8::jsonb, updated_at = now()
     where id = 1`,
    [
      settings.enabled,
      settings.hour,
      settings.minute,
      JSON.stringify(settings.days),
      JSON.stringify(settings.rooms),
      settings.max_price,
      JSON.stringify(settings.neighborhoods),
      JSON.stringify(settings.sources),
    ],
  );
}

function scanStamp(value: string): number {
  const match = value.match(/(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (!match) return 0;
  return Date.parse(`${match[1]}T${match[2] ?? "00"}:${match[3] ?? "00"}:00+02:00`);
}

export async function lastScanTime(): Promise<string | null> {
  const dir = path.join(process.cwd(), "research", "inbox");
  const files = (await readdir(dir).catch(() => [])).filter((file) => file.endsWith(".json"));
  let best: { stamp: number; label: string } | null = null;
  for (const file of files) {
    const body = await readFile(path.join(dir, file), "utf8").catch(() => "");
    try {
      const checked = JSON.parse(body)?.checked_at;
      if (typeof checked !== "string" || !checked.trim()) continue;
      const stamp = scanStamp(checked);
      if (!best || stamp > best.stamp) best = { stamp, label: checked };
    } catch {
      continue;
    }
  }
  return best?.label ?? null;
}
