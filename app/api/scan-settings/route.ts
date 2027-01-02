import { ensureSeed } from "../../../lib/db";
import { tooManyWrites } from "../../../lib/limits";
import { requireWriteSession } from "../../../lib/password";
import { readScanSettings } from "../../../lib/scan-options";
import { saveScanSettings } from "../../../lib/scan-settings";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const settings = readScanSettings(body);
  if (!settings) {
    return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  }
  await ensureSeed();
  const locked = await requireWriteSession(request);
  if (locked) return locked;
  if (await tooManyWrites()) {
    return Response.json({ error: "יותר מדי בקשות" }, { status: 429 });
  }
  await saveScanSettings(settings);
  return Response.json(settings);
}
