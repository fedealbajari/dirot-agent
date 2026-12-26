import pg from "pg";

const url = process.env.DATABASE_URL?.trim() ?? "";
const action = process.argv[2];
if (url === "" || (action !== "load" && action !== "save")) {
  console.error("usage: DATABASE_URL=... node scripts/report-snapshot.mjs load|save");
  process.exit(2);
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL_UNPOOLED?.trim() || url,
});
await client.connect();
try {
  await client.query(`create table if not exists report_snapshots (
    id integer primary key,
    saved_at timestamptz not null default now(),
    payload jsonb not null
  )`);
  if (action === "load") {
    const result = await client.query("select payload from report_snapshots where id = 1");
    process.stdout.write(JSON.stringify(result.rows[0]?.payload ?? null));
  } else {
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    await client.query(
      `insert into report_snapshots (id, saved_at, payload)
       values (1, now(), $1::jsonb)
       on conflict (id) do update set saved_at = now(), payload = excluded.payload`,
      [JSON.stringify(payload)],
    );
  }
} finally {
  await client.end();
}
