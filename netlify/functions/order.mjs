// Kinds of order (the order's "fulfillment"):
//   <show id>  - pickup at a show in catalog.shows ("worldshow", "pta"); each show has its own
//                deadline and cap, and closes at whichever comes first
//   standard   - shipped, extended lead time; always open
// GET  /api/order  -> each show's status: "open", "soldout" or "closed" (never the numbers left)
// POST /api/order  -> validates the order form, checks availability, assigns the
// next order number (FS-2027-0001, ...), stores the order, emails the customer
// and the shop, and returns the Stripe payment link for the chosen stand.
import { getStore } from "@netlify/blobs";
import catalog from "../../site/products.json" with { type: "json" };

const RESEND_URL = process.env.RESEND_API_URL || "https://api.resend.com/emails";
const FROM = process.env.FROM_EMAIL || "Farm Solutions <onboarding@resend.dev>";
const ADMIN = process.env.ADMIN_EMAIL || "ken@zimmermanwildlife.net"; // internal only, never shown to customers
const SITE = process.env.SITE_URL || "https://farmsolutionllc.com";
const REPLY_TO = process.env.REPLY_TO_EMAIL || catalog.email;

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const showById = (id) => catalog.shows.find((sh) => sh.id === id);
const pickupText = (sh) => `${sh.name}, ${sh.place}, ${sh.when}`;

const money = (n) => "$" + n.toLocaleString("en-US");
const clean = (v, max) => String(v ?? "").trim().slice(0, max);

function validate(d, fulfillment) {
  const o = {
    fulfillment,
    name: clean(d.name, 100),
    email: clean(d.email, 160).toLowerCase(),
    phone: clean(d.phone, 30),
    shop: clean(d.shop, 120),
    state: clean(d.state, 40),
    notes: clean(d.notes, 1000),
    model: clean(d.model, 60),
    pickup: d.pickup === true || d.pickup === "on" || d.pickup === "true",
    address1: clean(d.address1, 120),
    address2: clean(d.address2, 120),
    city: clean(d.city, 80),
    zip: clean(d.zip, 12),
  };
  const errors = {};
  if (o.name.length < 2) errors.name = "Enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email)) errors.email = "Enter a valid email address.";
  if (o.phone.replace(/\D/g, "").length < 10) errors.phone = "Enter a phone number with area code.";
  if (!catalog.products.some((p) => p.id === o.model)) errors.model = "Choose a stand.";
  if (showById(fulfillment)) {
    if (!o.pickup) errors.pickup = "Choose a pickup location or shipping.";
  } else {
    if (o.address1.length < 3) errors.address1 = "Enter the street address.";
    if (o.city.length < 2) errors.city = "Enter the city.";
    if (o.state.length < 2) errors.shipState = "Enter the state.";
    if (!/^\d{5}(-\d{4})?$/.test(o.zip)) errors.zip = "Enter a 5-digit ZIP code.";
    o.pickup = false;
  }
  return { o, errors };
}

// Soft caps: count the pickup orders on record for each show (every reservation counts, paid or not).
// Orders saved before there were two shows have no fulfillment and count as World Show.
// Shipped (standard) orders are never capped.
async function showStatus() {
  const now = Date.now();
  const counts = {};
  if (catalog.shows.some((sh) => now <= Date.parse(sh.deadline))) {
    const store = getStore({ name: "orders", consistency: "strong" });
    const { blobs } = await store.list();
    for (const b of blobs) {
      const o = await store.get(b.key, { type: "json" });
      if (!o || !o.model) continue;
      const f = o.fulfillment || "worldshow";
      counts[f] = (counts[f] || 0) + 1;
    }
  }
  const shows = {};
  for (const sh of catalog.shows)
    shows[sh.id] = now > Date.parse(sh.deadline) ? "closed" : sh.limit > 0 && (counts[sh.id] || 0) >= sh.limit ? "soldout" : "open";
  return { shows };
}

// Sequential counter with a compare-and-swap so two orders never share a number.
async function nextOrderNumber() {
  const store = getStore({ name: "counters", consistency: "strong" });
  const key = catalog.orderPrefix;
  for (let i = 0; i < 12; i++) {
    const cur = await store.getWithMetadata(key, { type: "json" });
    const n = (cur?.data?.n ?? 0) + 1;
    const res = cur
      ? await store.setJSON(key, { n }, { onlyIfMatch: cur.etag })
      : await store.setJSON(key, { n }, { onlyIfNew: true });
    if (res.modified) {
      // Second guard: claim the order record itself, so a number is never used twice.
      const num = catalog.orderPrefix + String(n).padStart(4, "0");
      const claim = await getStore({ name: "orders", consistency: "strong" }).setJSON(num, { reserved: true }, { onlyIfNew: true });
      if (claim.modified) return num;
      continue;
    }
    await new Promise((r) => setTimeout(r, 50 + Math.random() * 150));
  }
  throw new Error("Could not reserve an order number");
}

async function sendEmail(msg, idempotencyKey) {
  const r = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "content-type": "application/json",
      "idempotency-key": idempotencyKey,
    },
    body: JSON.stringify({ from: FROM, ...msg }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text()}`);
  return r.json();
}

function paymentUrl(product, orderNumber, email) {
  if (!product.stripeLink) return "";
  const u = new URL(product.stripeLink);
  u.searchParams.set("client_reference_id", orderNumber);
  u.searchParams.set("prefilled_email", email);
  return u.toString();
}

const wrap = (title, inner) => `<!DOCTYPE html><html><body style="margin:0;background:#f2f2f0;font-family:Arial,Helvetica,sans-serif;color:#151515">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-top:6px solid #f1ad1d">
<tr><td style="background:#4e803b;color:#ffffff;padding:14px 24px;font-size:20px;font-weight:bold;letter-spacing:.5px"><img src="${SITE}/img/apple-touch-icon.png" width="44" height="44" alt="" style="vertical-align:middle;margin-right:12px;border:0">FARM SOLUTIONS</td></tr>
<tr><td style="padding:24px"><h1 style="font-size:22px;margin:0 0 12px">${title}</h1>${inner}</td></tr>
<tr><td style="padding:16px 24px;background:#f7f7f5;font-size:13px;color:#555">${esc(catalog.company)} · ${esc(catalog.location)} · ${esc(catalog.phone)}</td></tr>
</table></td></tr></table></body></html>`;

const rows = (pairs) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;font-size:15px">${pairs
    .map(([k, v]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e5e5e2;color:#666;width:38%">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #e5e5e2;font-weight:bold">${esc(v)}</td></tr>`)
    .join("")}</table>`;

export default async (req) => {
  if (req.method === "GET") {
    try {
      return json(200, await showStatus());
    } catch (e) {
      console.error("availability", e);
      return json(503, { error: "Availability unknown." });
    }
  }
  if (req.method !== "POST") return json(405, { error: "Method not allowed." });

  let d;
  try {
    d = await req.json();
  } catch {
    return json(400, { error: "Could not read the form." });
  }

  // Honeypot: real people never fill this hidden field.
  if (d.website) return json(200, { ok: true, orderNumber: "", paymentUrl: "" });

  const asked = String(d.fulfillment || "");
  const show = showById(asked);
  if (!show && asked !== "standard")
    return json(422, { error: "Please fix the highlighted fields.", errors: { pickup: "Choose a pickup location or shipping." } });

  // Shipped orders are always open. A show only while it's under its cap and before its deadline;
  // if it sold out or closed after the page loaded, tell the page so it can offer the other options.
  if (show) {
    let st;
    try {
      st = await showStatus();
    } catch (e) {
      console.error("availability", e);
      return json(503, { error: `We couldn't check availability. Try again, or call ${catalog.phone}.` });
    }
    if (st.shows[show.id] !== "open")
      return json(409, {
        error: `${show.name} pickup ${st.shows[show.id] === "soldout" ? "just sold out" : "is closed"}. Choose another pickup location or shipping, then submit again.`,
        ...st,
      });
  }

  const { o, errors } = validate(d, show ? show.id : "standard");
  if (Object.keys(errors).length) return json(422, { error: "Please fix the highlighted fields.", errors });

  if (!process.env.RESEND_API_KEY) return json(500, { error: `Ordering is not switched on yet. Call ${catalog.phone} to order.` });

  const product = catalog.products.find((p) => p.id === o.model);
  const ws = !!show;
  const shipTo = [o.address1, o.address2, `${o.city}, ${o.state} ${o.zip}`].filter(Boolean).join(", ");

  let orderNumber;
  try {
    orderNumber = await nextOrderNumber();
  } catch (e) {
    console.error(e);
    return json(503, { error: `We couldn't create your order. Try again, or call ${catalog.phone}.` });
  }

  const order = { orderNumber, ...o, product: product.name, price: product.price, createdAt: new Date().toISOString() };
  await getStore({ name: "orders", consistency: "strong" }).setJSON(orderNumber, order).catch((e) => console.error("store", e));

  const pay = paymentUrl(product, orderNumber, o.email);
  const details = [
    ["Order number", orderNumber],
    ["Stand", product.name],
    ["Price", money(product.price)],
    ws ? ["Pickup", pickupText(show)] : ["Delivery", "Shipped to " + shipTo],
  ];

  const customer = {
    to: [o.email],
    reply_to: REPLY_TO,
    subject: `Order ${orderNumber}: ${product.name}`,
    html: wrap(
      `Thanks, ${esc(o.name.split(" ")[0])}.`,
      (ws
        ? `<p style="font-size:16px;line-height:1.5;margin:0 0 12px;font-weight:bold">Your spot is not confirmed until payment is complete. Complete your payment now to secure your stand.</p>
      <p style="font-size:15px;line-height:1.5;margin:0 0 16px">Keep this email and bring your order number to pickup.</p>`
        : `<p style="font-size:16px;line-height:1.5;margin:0 0 12px;font-weight:bold">Your order is in. Your stand will be shipped to the address below.</p>
      <p style="font-size:15px;line-height:1.5;margin:0 0 12px">Lead time is longer than for show pickup orders, because your stand is built after those.</p>
      <p style="font-size:15px;line-height:1.5;margin:0 0 16px">Shipping is not included in the stand price, and you are responsible for shipping. Before your stand ships, we get a shipping quote based on your location and send it to you. Shipping is paid before the stand ships. Keep this email for your order number.</p>`) +
      `${rows(details)}
      ${pay ? `<p style="margin:22px 0"><a href="${esc(pay)}" style="background:#f1ad1d;color:#17180f;text-decoration:none;padding:12px 20px;font-weight:bold;display:inline-block">Complete payment</a></p><p style="font-size:13px;color:#555">If you already paid, you're all set. You'll get a separate receipt from Stripe.</p>` : `<p style="font-size:15px;line-height:1.5">We'll send your payment link shortly.</p>`}
      <p style="font-size:13px;line-height:1.5;color:#555">Every stand is built to order, so all orders are final and cannot be cancelled.</p>
      <p style="font-size:15px;line-height:1.5">Questions? Reply to this email or call ${esc(catalog.phone)}.</p>`
    ),
    text: `Thanks, ${o.name}.\n\n${ws
      ? "Your spot is not confirmed until payment is complete. Complete your payment now to secure your stand."
      : "Your order is in. Your stand will be shipped to the address below. Lead time is longer than for show pickup orders, because your stand is built after those.\n\nShipping is not included in the stand price, and you are responsible for shipping. Before your stand ships, we get a shipping quote based on your location and send it to you. Shipping is paid before the stand ships."}\n\nOrder number: ${orderNumber}\nStand: ${product.name}\nPrice: ${money(product.price)}\n${ws ? "Pickup: " + pickupText(show) : "Ship to: " + shipTo}\n\n${pay ? `Complete payment: ${pay}\n\n` : ""}Every stand is built to order, so all orders are final and cannot be cancelled.\n\nQuestions? Reply or call ${catalog.phone}.`,
  };

  const admin = {
    to: ADMIN.split(",").map((s) => s.trim()).filter(Boolean),
    reply_to: o.email,
    subject: `New ${ws ? show.short + " pickup" : "SHIPPED"} order ${orderNumber}: ${product.name} for ${o.name}`,
    html: wrap(
      `New order ${esc(orderNumber)}`,
      rows([
        ["Order number", orderNumber],
        ["Customer", o.name],
        ["Email", o.email],
        ["Phone", o.phone],
        ["Shop", o.shop || "–"],
        ["State", o.state || "–"],
        ["Stand", product.name],
        ["Price", money(product.price) + (ws ? "" : " (stand only)")],
        ws ? ["Fulfillment", `${show.short} pickup: ${pickupText(show)} (confirmed)`] : ["Fulfillment", "SHIP, extended lead time. Send the customer a shipping quote based on their location before shipping; customer pays shipping."],
        ...(ws ? [] : [["Ship to", shipTo]]),
        ["Notes", o.notes || "–"],
        ["Received", new Date().toLocaleString("en-US", { timeZone: "America/New_York" }) + " ET"],
      ]) + `<p style="font-size:13px;color:#555;margin-top:16px">The customer was sent to Stripe to pay. Match the payment by order number (client reference ID) in the Stripe dashboard.</p>`
    ),
    text: `New ${ws ? show.short + " pickup" : "SHIPPED"} order ${orderNumber}\n${ws ? "Pickup: " + pickupText(show) : "Ship to: " + shipTo}\nCustomer: ${o.name}\nEmail: ${o.email}\nPhone: ${o.phone}\nShop: ${o.shop}\nState: ${o.state}\nStand: ${product.name}\nPrice: ${money(product.price)}\nNotes: ${o.notes}`,
  };

  // Idempotency keys must be unique per order, not just per number: after a launch reset
  // the numbers start again at 0001, and Resend rejects a reused key for 24 hours.
  const idem = `${orderNumber}-${Date.parse(order.createdAt)}`;
  const [c, a] = await Promise.allSettled([
    sendEmail(customer, `${idem}-customer`),
    sendEmail(admin, `${idem}-admin`),
  ]);
  if (a.status === "rejected") console.error("admin email failed", orderNumber, a.reason);
  if (c.status === "rejected") {
    console.error("customer email failed", orderNumber, c.reason);
    return json(502, {
      error: `Your order ${orderNumber} was recorded, but we couldn't send your confirmation email. Check the address, or call ${catalog.phone} with this order number.`,
      orderNumber,
    });
  }

  return json(200, { ok: true, orderNumber, product: product.name, paymentUrl: pay, fulfillment: asked });
};

export const config = { path: "/api/order" };
