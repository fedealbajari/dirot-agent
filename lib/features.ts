export const FEATURES = [
  { key: "mamad", label: "ממ״ד", feminine: false },
  { key: "shelter", label: "מקלט", feminine: false },
  { key: "balcony", label: "מרפסת", feminine: true },
  { key: "elevator", label: "מעלית", feminine: true },
  { key: "parking", label: "חניה", feminine: true },
  { key: "storage", label: "מחסן", feminine: false },
] as const;

export type FeatureKey = (typeof FEATURES)[number]["key"];
export type FeatureState = "yes" | "no" | "unknown";
export type ListingFeatures = Record<FeatureKey, FeatureState>;

export function emptyFeatures(): ListingFeatures {
  return {
    mamad: "unknown",
    shelter: "unknown",
    balcony: "unknown",
    elevator: "unknown",
    parking: "unknown",
    storage: "unknown",
  };
}

export function readFeatures(value: unknown): ListingFeatures {
  const features = emptyFeatures();
  let raw = value;
  if (typeof raw === "string") {
    try {
      raw = JSON.parse(raw);
    } catch {
      return features;
    }
  }
  if (!raw || typeof raw !== "object") return features;
  for (const feature of FEATURES) {
    const state = (raw as Record<string, unknown>)[feature.key];
    if (state === "yes" || state === "no" || state === "unknown") features[feature.key] = state;
  }
  return features;
}

export function featureText(label: string, state: FeatureState, feminine = false) {
  if (state === "yes") return label;
  if (state === "no") return `אין ${label}`;
  return `${label} ${feminine ? "לא צוינה" : "לא צוין"}`;
}
