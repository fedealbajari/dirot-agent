"use client";

import { useEffect, useMemo, useState } from "react";
import {
  PEOPLE,
  PRICE_BENCHMARK,
  PRICE_BENCHMARK_LABEL,
  TAGS,
  canonicalPerson,
  isNoGoTag,
  safeImagePath,
  safeListingUrl,
} from "../lib/board";
import { FEATURES, featureText, readFeatures, type FeatureKey } from "../lib/features";
import {
  DEFAULT_SCAN_SETTINGS,
  SCAN_DAYS,
  SCAN_NEIGHBORHOODS,
  SCAN_ROOMS,
  SCAN_SOURCES,
  type ScanSettings,
} from "../lib/scan-options";

type Listing = {
  id: string;
  source: string;
  neighborhood: string;
  street: string;
  rooms: string | number;
  price: number | null;
  price_missing: boolean;
  floor: string;
  size_sqm: number | null;
  added_at: string;
  listing_url: string | null;
  image_path: string | null;
  previous_price: number | null;
  previous_price_missing: boolean | null;
  price_changed_at: string | null;
  features: unknown;
};

function money(value: number) {
  return `${value.toLocaleString("he-IL")} ₪`;
}

function priceNow(item: Listing) {
  return item.price_missing || item.price == null ? null : Number(item.price);
}

function priceBefore(item: Listing) {
  if (!item.price_changed_at) return undefined;
  if (item.previous_price_missing || item.previous_price == null) return null;
  return Number(item.previous_price);
}

function sameApartment(left: Listing, right: Listing) {
  return (
    left.id !== right.id &&
    left.neighborhood === right.neighborhood &&
    left.street === right.street &&
    String(left.rooms) === String(right.rooms) &&
    String(left.floor) === String(right.floor) &&
    String(left.size_sqm ?? "") === String(right.size_sqm ?? "")
  );
}

function isRecent(addedAt: string) {
  const added = new Date(addedAt).getTime();
  if (Number.isNaN(added)) return false;
  return Date.now() - added < 24 * 60 * 60 * 1000;
}

type Tab = "main" | "tagged" | "rejected";

type Mark = { listing_id: string; person: string; tag: string };
type Note = { id: number; listing_id: string; person: string; body: string };
type Message = { id: number; author: string; body: string };

const SOURCE: Record<string, string> = {
  yad2: "יד2",
  madlan: "מדלן",
  homeless: "הומלס",
  onmap: "OnMap",
  facebook: "פייסבוק",
};

export default function HomePage() {
  const [person, setPerson] = useState("");
  const [draftName, setDraftName] = useState("");
  const [listings, setListings] = useState<Listing[]>([]);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("הכל");
  const [tab, setTab] = useState<Tab>("main");
  const [noteDraft, setNoteDraft] = useState<Record<string, string>>({});
  const [agentDraft, setAgentDraft] = useState("");
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState("");
  const [requiredFeatures, setRequiredFeatures] = useState<FeatureKey[]>([]);
  const [markOpen, setMarkOpen] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [scanSettings, setScanSettings] = useState<ScanSettings>(DEFAULT_SCAN_SETTINGS);
  const [scanDraft, setScanDraft] = useState<ScanSettings>(DEFAULT_SCAN_SETTINGS);
  const [lastScan, setLastScan] = useState<string | null>(null);
  const [scanSaved, setScanSaved] = useState("");

  async function load() {
    const response = await fetch("/api/board");
    if (!response.ok) {
      setError("לא הצלחתי לטעון את הלוח");
      return null;
    }
    const data = await response.json();
    setListings(data.listings);
    setMarks(data.marks);
    setNotes(data.notes);
    setMessages(data.messages);
    setUnlocked(Boolean(data.unlocked));
    if (data.scanSettings) {
      setScanSettings(data.scanSettings);
      setScanDraft(data.scanSettings);
    }
    setLastScan(typeof data.lastScan === "string" ? data.lastScan : null);
    return data as { marks: Mark[] };
  }

  async function unlock() {
    const response = await fetch("/api/unlock", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(data?.error ?? "לא הצלחתי לפתוח את הכתיבה");
      return;
    }
    setPassword("");
    setError("");
    await load();
  }

  async function write(path: string, payload: unknown, method = "POST"): Promise<boolean> {
    const response = await fetch(path, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      setError(data?.error ?? "השמירה נכשלה");
      if (response.status === 401) setUnlocked(false);
      return false;
    }
    setError("");
    return true;
  }

  useEffect(() => {
    const saved = canonicalPerson(localStorage.getItem("board-person") ?? "");
    if (saved) localStorage.setItem("board-person", saved);
    setPerson(saved);
    load();
  }, []);

  const areas = useMemo(
    () => ["הכל", ...Array.from(new Set(listings.map((item) => item.neighborhood)))],
    [listings],
  );

  function listingMarksFor(listingId: string, source: Mark[] = marks) {
    return source.filter((mark) => mark.listing_id === listingId);
  }

  function listingTab(listingId: string, source: Mark[] = marks): Tab {
    const listingMarks = listingMarksFor(listingId, source);
    if (listingMarks.some((mark) => isNoGoTag(mark.tag))) return "rejected";
    if (listingMarks.length > 0) return "tagged";
    return "main";
  }

  const visible = listings.filter((item) => {
    if (listingTab(item.id) !== tab) return false;
    if (area !== "הכל" && item.neighborhood !== area) return false;
    const hay = `${item.street} ${item.neighborhood} ${item.source}`.toLowerCase();
    if (query && !hay.includes(query.trim().toLowerCase())) return false;
    const features = readFeatures(item.features);
    if (requiredFeatures.some((key) => features[key] !== "yes")) return false;
    return true;
  });

  const tabCounts = {
    main: listings.filter((item) => listingTab(item.id) === "main").length,
    tagged: listings.filter((item) => listingTab(item.id) === "tagged").length,
    rejected: listings.filter((item) => listingTab(item.id) === "rejected").length,
  };

  function choose(name: string) {
    const clean = name.trim();
    if (!clean) return;
    localStorage.setItem("board-person", clean);
    setPerson(clean);
  }

  async function toggle(listingId: string, tag: string) {
    if (!person) {
      setError("בחרו שם כדי לסמן דירה.");
      return;
    }
    if (!unlocked) {
      setError("צריך סיסמה כדי לסמן דירה.");
      return;
    }
    if (!(await write("/api/marks", { person, listingId, tag }))) return;
    await load();
  }

  async function addNote(listingId: string) {
    const body = (noteDraft[listingId] ?? "").trim();
    if (!person || !unlocked || !body) return;
    if (!(await write("/api/notes", { person, listingId, body }))) return;
    setNoteDraft((current) => ({ ...current, [listingId]: "" }));
    await load();
  }

  function startEdit(note: Note) {
    setEditingNote(note.id);
    setEditDraft(note.body);
  }

  async function saveNote(noteId: number) {
    const body = editDraft.trim();
    if (!person || !unlocked || !body) return;
    if (!(await write("/api/notes", { person, id: noteId, body }, "PATCH"))) return;
    setEditingNote(null);
    setEditDraft("");
    await load();
  }

  async function deleteNote(noteId: number) {
    if (!person || !unlocked) return;
    if (!window.confirm("למחוק את ההערה?")) return;
    if (!(await write("/api/notes", { person, id: noteId }, "DELETE"))) return;
    if (editingNote === noteId) {
      setEditingNote(null);
      setEditDraft("");
    }
    await load();
  }

  function toggleScanList<T extends string | number>(key: "days" | "rooms" | "neighborhoods" | "sources", value: T) {
    setScanDraft((current) => {
      const list = current[key] as T[];
      const next = list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
      return { ...current, [key]: next };
    });
  }

  async function saveScanSettings() {
    if (!unlocked) {
      setError("צריך סיסמה כדי לשנות את הגדרות הסריקה.");
      return;
    }
    if (!(await write("/api/scan-settings", scanDraft))) return;
    setScanSaved("ההגדרות נשמרו");
    await load();
  }

  async function sendAgent() {
    const body = agentDraft.trim();
    if (!person || !unlocked || !body) return;
    if (!(await write("/api/messages", { person, body }))) return;
    setAgentDraft("");
    await load();
  }

  return (
    <main className="page">
      <header>
        <div>
          <h1>לוח דירות</h1>
          <p className="sub">מחקר משותף. הסוכן מרכז את החיפוש, ואתם מסמנים ומדברים כאן.</p>
        </div>
        <div className="who">
          {person ? (
            <>
              <button className="on" type="button">{person}</button>
              <button type="button" onClick={() => { localStorage.removeItem("board-person"); setPerson(""); }}>החלפת שם</button>
            </>
          ) : (
            <>
              <button type="button" onClick={() => choose(PEOPLE[0])}>{PEOPLE[0]}</button>
              <button type="button" onClick={() => choose(PEOPLE[1])}>{PEOPLE[1]}</button>
              <input value={draftName} onChange={(event) => setDraftName(event.target.value)} placeholder="שם אחר" />
              <button type="button" onClick={() => choose(draftName)}>כניסה</button>
            </>
          )}
        </div>
      </header>

      {!unlocked ? (
        <div className="who unlock">
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="סיסמה לכתיבה"
          />
          <button className="primary" type="button" onClick={unlock}>פתיחה</button>
        </div>
      ) : null}
      {!person ? <p className="sub">בחרו שם כדי לסמן דירה או לכתוב הערה.</p> : null}
      {person && !unlocked ? <p className="sub">צריך סיסמה כדי לסמן, לכתוב הערה או לשלוח הודעה.</p> : null}

      <section className="scan-settings">
        <h2>סריקה</h2>
        <p className="sub">
          {scanSettings.enabled ? "הסריקה פעילה" : "הסריקה כבויה"}
          {" · "}
          {String(scanSettings.hour).padStart(2, "0")}:{String(scanSettings.minute).padStart(2, "0")} Asia/Jerusalem
          {" · "}
          {SCAN_DAYS.filter((day) => scanSettings.days.includes(day.id)).map((day) => day.label).join(", ")}
        </p>
        <p className="sub">סריקה אחרונה: {lastScan ?? "אין סריקה שמורה"}</p>
        <p className="sub">
          {scanSettings.rooms.join(", ")} חדרים · עד {scanSettings.max_price.toLocaleString("he-IL")} ₪
          {" · "}
          {scanSettings.sources.map((source) => SOURCE[source] ?? source).join(", ")}
        </p>
        {unlocked ? (
          <div className="scan-form">
            <label>
              <input
                type="checkbox"
                checked={scanDraft.enabled}
                onChange={(event) => setScanDraft((current) => ({ ...current, enabled: event.target.checked }))}
              />
              סריקה פעילה
            </label>
            <label>
              שעה
              <input
                type="time"
                value={`${String(scanDraft.hour).padStart(2, "0")}:${String(scanDraft.minute).padStart(2, "0")}`}
                onChange={(event) => {
                  const [hour, minute] = event.target.value.split(":").map(Number);
                  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return;
                  setScanDraft((current) => ({ ...current, hour, minute }));
                }}
              />
            </label>
            <label>
              מחיר מרבי
              <input
                type="number"
                min={1}
                value={scanDraft.max_price}
                onChange={(event) => setScanDraft((current) => ({ ...current, max_price: Number(event.target.value) }))}
              />
            </label>
            <div className="scan-choices">
              {SCAN_DAYS.map((day) => (
                <button
                  key={day.id}
                  type="button"
                  className={scanDraft.days.includes(day.id) ? "on" : ""}
                  onClick={() => toggleScanList("days", day.id)}
                >
                  {day.label}
                </button>
              ))}
            </div>
            <div className="scan-choices">
              {SCAN_ROOMS.map((rooms) => (
                <button
                  key={rooms}
                  type="button"
                  className={scanDraft.rooms.includes(rooms) ? "on" : ""}
                  onClick={() => toggleScanList("rooms", rooms)}
                >
                  {rooms} חדרים
                </button>
              ))}
            </div>
            <div className="scan-choices">
              {SCAN_SOURCES.map((source) => (
                <button
                  key={source}
                  type="button"
                  className={scanDraft.sources.includes(source) ? "on" : ""}
                  onClick={() => toggleScanList("sources", source)}
                >
                  {SOURCE[source]}
                </button>
              ))}
            </div>
            <div className="scan-choices">
              {SCAN_NEIGHBORHOODS.map((neighborhood) => (
                <button
                  key={neighborhood}
                  type="button"
                  className={scanDraft.neighborhoods.includes(neighborhood) ? "on" : ""}
                  onClick={() => toggleScanList("neighborhoods", neighborhood)}
                >
                  {neighborhood}
                </button>
              ))}
            </div>
            <button className="primary" type="button" onClick={saveScanSettings}>שמירת הגדרות</button>
            {scanSaved ? <p className="sub">{scanSaved}</p> : null}
          </div>
        ) : (
          <p className="sub">צריך סיסמה כדי לשנות את הגדרות הסריקה.</p>
        )}
      </section>

      <div className="layout">
        <section>
          {error ? <p className="warn">{error}</p> : null}
          <div className="tabs">
            <button type="button" className={tab === "main" ? "on" : ""} onClick={() => setTab("main")}>
              חדשות · {tabCounts.main}
            </button>
            <button type="button" className={tab === "tagged" ? "on" : ""} onClick={() => setTab("tagged")}>
              מסומנות · {tabCounts.tagged}
            </button>
            <button type="button" className={tab === "rejected" ? "on" : ""} onClick={() => setTab("rejected")}>
              לא מתאימות · {tabCounts.rejected}
            </button>
          </div>
          <div className="filters">
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="חיפוש רחוב או שכונה" />
            <select value={area} onChange={(event) => setArea(event.target.value)}>
              {areas.map((item) => <option key={item}>{item}</option>)}
            </select>
            <span className="sub">{visible.length} דירות</span>
          </div>
          <div className="feature-filters">
            {FEATURES.map((feature) => {
              const on = requiredFeatures.includes(feature.key);
              return (
                <button
                  key={feature.key}
                  type="button"
                  className={on ? "on" : ""}
                  onClick={() =>
                    setRequiredFeatures((current) =>
                      current.includes(feature.key)
                        ? current.filter((key) => key !== feature.key)
                        : [...current, feature.key],
                    )
                  }
                >
                  {feature.label}
                </button>
              );
            })}
          </div>

          {visible.map((item) => {
            const listingMarks = marks.filter((mark) => mark.listing_id === item.id);
            const rejected = listingTab(item.id) === "rejected";
            const added = item.added_at
              ? new Date(item.added_at).toLocaleDateString("he-IL", { timeZone: "Asia/Jerusalem" })
              : "";
            const listingUrl = safeListingUrl(item.source, item.listing_url);
            const imagePath = safeImagePath(item.image_path);
            const sourceName = SOURCE[item.source] ?? item.source;
            const currentPrice = priceNow(item);
            const earlierPrice = priceBefore(item);
            const perSqm =
              currentPrice != null && item.size_sqm ? Math.round(currentPrice / Number(item.size_sqm)) : null;
            const benchmarkDelta =
              currentPrice == null ? null : Math.round(((currentPrice - PRICE_BENCHMARK) / PRICE_BENCHMARK) * 100);
            const twins = listings.filter((other) => sameApartment(item, other));
            const features = readFeatures(item.features);
            const marksOpen = markOpen === item.id;
            return (
              <article className={rejected ? "card rejected" : "card"} key={item.id}>
                {imagePath ? (
                  <img
                    className="cover"
                    src={imagePath}
                    alt=""
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                  />
                ) : null}
                <div className="top">
                  <div>
                    <strong>{item.street}</strong>
                    <div className="meta">
                      {item.neighborhood} · {item.rooms} חדרים
                      {item.floor ? ` · קומה ${item.floor}` : ""}
                      {item.size_sqm ? ` · ${item.size_sqm} מ״ר` : ""}
                      {" · "}
                      {listingUrl ? (
                        <a className="source-link" href={listingUrl} target="_blank" rel="noreferrer">
                          {sourceName}
                        </a>
                      ) : (
                        sourceName
                      )}
                      {added ? ` · נוסף ${added}` : ""}
                    </div>
                  </div>
                  <div className="price-block">
                    <div className="price">{currentPrice == null ? "מחיר חסר" : money(currentPrice)}</div>
                    {earlierPrice !== undefined ? (
                      <div className={earlierPrice != null && currentPrice != null && currentPrice < earlierPrice ? "delta down" : "delta"}>
                        {earlierPrice == null || currentPrice == null
                          ? "המחיר עודכן"
                          : currentPrice < earlierPrice
                            ? `ירד ב־${money(earlierPrice - currentPrice)}`
                            : currentPrice > earlierPrice
                              ? `עלה ב־${money(currentPrice - earlierPrice)}`
                              : "המחיר עודכן"}
                        {earlierPrice != null ? ` · קודם ${money(earlierPrice)}` : ""}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="signals">
                  {isRecent(item.added_at) ? <span className="signal new">חדשה בלוח</span> : null}
                  {benchmarkDelta != null ? (
                    <span className="signal">
                      {benchmarkDelta === 0
                        ? `תואם ל${PRICE_BENCHMARK_LABEL}`
                        : benchmarkDelta < 0
                          ? `נמוך ב־${Math.abs(benchmarkDelta)}% מ${PRICE_BENCHMARK_LABEL}`
                          : `גבוה ב־${benchmarkDelta}% מ${PRICE_BENCHMARK_LABEL}`}
                    </span>
                  ) : (
                    <span className="signal">אין מחיר להשוואה</span>
                  )}
                  {perSqm != null ? <span className="signal">{money(perSqm)} למ״ר</span> : null}
                  {!listingUrl ? <span className="signal warn-signal">אין קישור למודעה</span> : null}
                  {twins.map((twin) => (
                    <span className="signal" key={twin.id}>
                      אותה דירה גם ב{SOURCE[twin.source] ?? twin.source}
                    </span>
                  ))}
                </div>
                <p className="features">
                  {FEATURES.map((feature) => featureText(feature.label, features[feature.key], feature.feminine)).join(" · ")}
                </p>
                <div className="tags">
                  {TAGS.filter((tag) => marksOpen || listingMarks.some((mark) => mark.tag === tag)).map((tag) => {
                    const mine = listingMarks.some((mark) => mark.person === person && mark.tag === tag);
                    const others = listingMarks.filter((mark) => mark.tag === tag).map((mark) => mark.person);
                    return (
                      <button
                        key={tag}
                        type="button"
                        className={`tag ${mine ? "on" : ""} ${others.length ? "mine" : ""}`}
                        onClick={() => toggle(item.id, tag)}
                        title={others.join(", ")}
                      >
                        {tag}{others.length ? ` · ${others.join(", ")}` : ""}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="tag"
                    onClick={() => setMarkOpen(marksOpen ? null : item.id)}
                  >
                    {marksOpen ? "סגירה" : "סימון"}
                  </button>
                </div>
                <div className="notes">
                  {notes.filter((note) => note.listing_id === item.id).map((note) => {
                    const mine = Boolean(person) && note.person === person;
                    const editing = editingNote === note.id;
                    return (
                      <div className="note" key={note.id}>
                        <small>{note.person}</small>
                        {editing ? (
                          <div className="note-edit">
                            <textarea
                              value={editDraft}
                              onChange={(event) => setEditDraft(event.target.value)}
                              rows={2}
                              maxLength={500}
                            />
                            <div className="note-actions">
                              <button className="primary" type="button" onClick={() => saveNote(note.id)}>שמירה</button>
                              <button type="button" onClick={() => { setEditingNote(null); setEditDraft(""); }}>ביטול</button>
                            </div>
                          </div>
                        ) : (
                          <div>{note.body}</div>
                        )}
                        {mine && !editing ? (
                          <div className="note-actions">
                            <button type="button" onClick={() => startEdit(note)}>עריכה</button>
                            <button type="button" onClick={() => deleteNote(note.id)}>מחיקה</button>
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <div className="row">
                  <input
                    value={noteDraft[item.id] ?? ""}
                    onChange={(event) => setNoteDraft((current) => ({ ...current, [item.id]: event.target.value }))}
                    placeholder="הערה לדירה הזו"
                  />
                  <button className="primary" type="button" onClick={() => addNote(item.id)}>שמירה</button>
                </div>
              </article>
            );
          })}
        </section>

        <aside>
          <h2>שיחה עם הסוכן</h2>
          <p className="sub">מה שתכתבו כאן נשמר ללוח. הסוכן קורא את זה וממשיך את המחקר.</p>
          {messages.map((message) => (
            <div className="msg" key={message.id}>
              <div className={message.author === "הסוכן" ? "agent" : ""}>{message.author}</div>
              <div>{message.body}</div>
            </div>
          ))}
          <div className="row">
            <textarea value={agentDraft} onChange={(event) => setAgentDraft(event.target.value)} rows={3} placeholder="שאלה או בקשה לסוכן" />
          </div>
          <button className="primary" type="button" onClick={sendAgent}>שליחה לסוכן</button>
        </aside>
      </div>
    </main>
  );
}
