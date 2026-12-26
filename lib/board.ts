export const TAGS = [
  "אהבתי",
  "יקר לנו",
  "אין ממ״ד",
  "אין מעלית",
  "רחוק מדי",
  "צריך ביקור",
  "לבדוק מחיר",
  "יש חניה",
  "לשאול את הסוכן",
  "לא מתאים",
] as const;

export const PEOPLE = ["Federico", "Yulia"] as const;

export const NO_GO_TAGS = ["לא מתאים", "יקר לנו", "אין ממ״ד", "אין מעלית", "רחוק מדי"] as const;

export function isNoGoTag(tag: string): boolean {
  return (NO_GO_TAGS as readonly string[]).includes(tag);
}

const NAME_ALIASES: Record<string, string> = {
  אני: "Federico",
  "בת הזוג": "Yulia",
};

const RESERVED_NAMES = new Set(["הסוכן"]);

function normalizeName(value: string): string {
  return value
    .normalize("NFKC")
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

export function canonicalPerson(value: string): string {
  const person = normalizeName(value);
  return NAME_ALIASES[person] ?? person;
}

export function cleanPerson(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const person = canonicalPerson(value);
  if (person.length < 1 || RESERVED_NAMES.has(person)) return null;
  return person;
}

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().slice(0, max);
  return text.length >= 1 ? text : null;
}
