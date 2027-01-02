export const SCAN_DAYS = [
  { id: 0, label: "ראשון" },
  { id: 1, label: "שני" },
  { id: 2, label: "שלישי" },
  { id: 3, label: "רביעי" },
  { id: 4, label: "חמישי" },
  { id: 5, label: "שישי" },
  { id: 6, label: "שבת" },
] as const;

export const SCAN_ROOMS = [3, 3.5, 4, 4.5, 5] as const;

export const SCAN_NEIGHBORHOODS = [
  "יד אליהו",
  "ביצרון",
  "ביצרון ורמת ישראל",
  "רמת ישראל",
  "תל חיים",
  "נווה אליעזר",
  "כפר שלם",
  "נווה אליעזר וכפר שלם מזרח",
  "נווה ברבור",
  "כפר שלם מערב",
  "נווה חן",
] as const;

export const SCAN_SOURCES = ["yad2", "madlan", "homeless", "onmap", "facebook"] as const;

export type ScanSettings = {
  enabled: boolean;
  hour: number;
  minute: number;
  days: number[];
  rooms: number[];
  max_price: number;
  neighborhoods: string[];
  sources: string[];
};

export const DEFAULT_SCAN_SETTINGS: ScanSettings = {
  enabled: true,
  hour: 8,
  minute: 0,
  days: [0, 1, 2, 3, 4, 5, 6],
  rooms: [4, 4.5],
  max_price: 12500,
  neighborhoods: [...SCAN_NEIGHBORHOODS],
  sources: [...SCAN_SOURCES],
};

function numbers(value: unknown, allowed: readonly number[]): number[] | null {
  if (!Array.isArray(value)) return null;
  const picked = [...new Set(value.map((item) => Number(item)))].filter((item) => allowed.includes(item));
  return picked.length > 0 ? picked.sort((a, b) => a - b) : null;
}

function labels(value: unknown, allowed: readonly string[]): string[] | null {
  if (!Array.isArray(value)) return null;
  const picked = [...new Set(value.filter((item): item is string => typeof item === "string" && allowed.includes(item)))];
  return picked.length > 0 ? picked : null;
}

export function readScanSettings(value: unknown): ScanSettings | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const hour = Number(raw.hour);
  const minute = Number(raw.minute);
  const maxPrice = Number(raw.max_price);
  const days = numbers(raw.days, [0, 1, 2, 3, 4, 5, 6]);
  const rooms = numbers(raw.rooms, SCAN_ROOMS);
  const neighborhoods = labels(raw.neighborhoods, SCAN_NEIGHBORHOODS);
  const sources = labels(raw.sources, SCAN_SOURCES);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null;
  if (!Number.isInteger(maxPrice) || maxPrice < 1 || maxPrice > 100000) return null;
  if (!days || !rooms || !neighborhoods || !sources) return null;
  return {
    enabled: Boolean(raw.enabled),
    hour,
    minute,
    days,
    rooms,
    max_price: maxPrice,
    neighborhoods,
    sources,
  };
}
