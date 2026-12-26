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

export const PEOPLE = ["אני", "בת הזוג"] as const;

const RESERVED_NAMES = new Set(["הסוכן"]);

export function cleanPerson(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const person = value.trim().slice(0, 40);
  if (person.length < 1 || RESERVED_NAMES.has(person)) return null;
  return person;
}

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().slice(0, max);
  return text.length >= 1 ? text : null;
}
