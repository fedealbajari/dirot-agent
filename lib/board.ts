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

export function cleanPerson(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const person = value.trim().slice(0, 40);
  return person.length >= 1 ? person : null;
}

export function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim().slice(0, max);
  return text.length >= 1 ? text : null;
}
