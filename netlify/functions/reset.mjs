// One-time launch reset: clears test orders and restarts order numbers at FS-2027-0001.
// Off unless the ADMIN_RESET_TOKEN environment variable is set in Netlify.
// POST /api/reset { token, action: "check" | "reset" }
import { getStore } from "@netlify/blobs";
import { timingSafeEqual, createHash } from "node:crypto";
import catalog from "../../site/products.json" with { type: "json" };

export const config = { path: "/api/reset" };

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const sha = (s) => createHash("sha256").update(String(s)).digest();
const sameToken = (a, b) => timingSafeEqual(sha(a), sha(b));

async function state() {
  const orders = getStore({ name: "orders", consistency: "strong" });
  const counters = getStore({ name: "counters", consistency: "strong" });
  const { blobs } = await orders.list();
  const cur = await counters.get(catalog.orderPrefix, { type: "json" });
  const n = cur?.n ?? 0;
  return {
    orders: blobs.map((b) => b.key).sort(),
    lastNumber: n ? catalog.orderPrefix + String(n).padStart(4, "0") : "none",
    nextNumber: catalog.orderPrefix + String(n + 1).padStart(4, "0"),
  };
}

export default async (req) => {
  const secret = process.env.ADMIN_RESET_TOKEN || "";
  if (!secret || secret.length < 12) return json(403, { error: "The reset is switched off." });
  if (req.method !== "POST") return json(405, { error: "Use the reset page." });
  let d;
  try { d = await req.json(); } catch { return json(400, { error: "Bad request." }); }
  if (!d || !sameToken(d.token ?? "", secret)) {
    await new Promise((r) => setTimeout(r, 1000));
    return json(401, { error: "Wrong reset password." });
  }
  if (d.action === "check") return json(200, { done: false, ...(await state()) });
  if (d.action !== "reset") return json(400, { error: "Unknown action." });

  const orders = getStore({ name: "orders", consistency: "strong" });
  const { blobs } = await orders.list();
  for (const b of blobs) await orders.delete(b.key);
  await getStore({ name: "counters", consistency: "strong" }).delete(catalog.orderPrefix);
  return json(200, { done: true, deleted: blobs.length, ...(await state()) });
};
