import { getTradingContext } from "@/lib/auth/session";
import { traceSupplyCreate } from "@/lib/trading/supplyCreateTrace";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 100_000;

/** Records the browser submit that precedes the create-supply server action. */
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) {
    return Response.json({ ok: false }, { status: 413 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  if (!payload || typeof payload !== "object") {
    return Response.json({ ok: false }, { status: 400 });
  }

  const body = payload as { step?: unknown; valid?: unknown; invalid?: unknown; fields?: unknown };
  const step = body.step === "browser_click" ? "browser_click" : "browser_submit";
  const ctx = await getTradingContext();
  await traceSupplyCreate({
    requestId: crypto.randomUUID(),
    step,
    userId: ctx?.userId ?? null,
    email: ctx?.email ?? null,
    valid: body.valid === true,
    invalid: body.invalid ?? null,
    fields: body.fields ?? null,
  });
  return Response.json({ ok: true });
}
