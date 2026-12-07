// Builds site/owners-manual.html and site/owners-manual.pdf from site/products.json and site/faq.json.
// Run: node scripts/build-manual.mjs   (needs Playwright with Chromium)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const root = fileURLToPath(new URL("..", import.meta.url));
const cat = JSON.parse(readFileSync(root + "site/products.json", "utf8"));
const faq = JSON.parse(readFileSync(root + "site/faq.json", "utf8"));
const logo = "data:image/png;base64," + readFileSync(root + "site/img/logo.png").toString("base64");
const esc = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const spec = (p, l) => (p.specs.find((s) => s.label === l) || {}).value || "";
const VERSION = "Document Version 5.0 | December 2026";

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Owner's Manual | Farm Solutions Mounting Stands</title>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;500;600&display=swap" rel="stylesheet">
<style>
@page{size:Letter;margin:0.6in 0.65in 0.7in}
*{box-sizing:border-box}
body{margin:0;font:10.5pt/1.45 Barlow,"Helvetica Neue",Arial,sans-serif;color:#1d1f21;background:#fff}
main{max-width:7.4in;margin:0 auto;padding:0 0 24px}
h1,h2,h3{font-family:"Barlow Condensed","Arial Narrow",sans-serif;line-height:1.15;margin:0}
h2{font-size:21pt;color:#1d1f21;margin:26px 0 10px;padding-top:8px;border-top:3px solid #4e803b;break-after:avoid}
h3{font-size:14pt;margin:16px 0 4px;break-after:avoid}
p{margin:0 0 8px}
.cover{display:flex;align-items:center;gap:22px;background:#17181a;color:#f1f1ee;padding:26px 28px;border-bottom:6px solid #f1ad1d;border-radius:4px}
.cover img{width:92px;height:auto;background:#fff;border-radius:50%;padding:6px}
.cover h1{font-size:30pt}
.cover .sub{color:#f1ad1d;font:700 14pt "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase}
.cover .c{font-size:10pt;color:#c9cdd0;margin-top:6px}
table{width:100%;border-collapse:collapse;margin:6px 0 4px;font-size:10pt}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #d5d8da;vertical-align:top}
th{background:#eef2eb;font-weight:600}
.warn{border:2px solid #f1ad1d;background:#fff8e6;border-radius:4px;padding:10px 14px;margin:8px 0}
.warn b{color:#8a5a00}
.tip{border-left:4px solid #4e803b;background:#f3f7f1;padding:8px 12px;margin:8px 0}
dl{margin:0}
dt{font-weight:600;margin-top:8px}
dd{margin:0 0 4px}
.faqg{break-inside:auto}
.q{break-inside:avoid;margin:0 0 6px}
.q b{display:block}
.contact{display:grid;grid-template-columns:auto 1fr;gap:4px 16px}
.foot{margin-top:22px;padding-top:10px;border-top:1px solid #d5d8da;font-size:9pt;color:#5c6266}
section{break-inside:auto}
@media screen{body{background:#e9ebec}main{background:#fff;padding:32px 40px 40px;margin:24px auto;box-shadow:0 2px 14px rgba(0,0,0,.15)}}
</style></head><body><main>

<header class="cover">
  <img src="${logo}" alt="Farm Solutions logo">
  <div><div class="sub">${esc(cat.company)}</div><h1>Owner's Manual</h1>
  <div>Big game mounting stands, all models</div>
  <div class="c">farmsolutionllc.com · ${esc(cat.email)} · ${esc(cat.phone)}</div></div>
</header>

<h2>Models covered</h2>
<table><thead><tr><th>Model</th><th>Power</th><th>Capacity</th><th>Tilt control</th><th>Best for</th></tr></thead><tbody>
${cat.products.map((p) => `<tr><td><b>${esc(p.name)}</b></td><td>${esc(spec(p, "Power"))}</td><td>${esc(spec(p, "Capacity"))}</td><td>${esc(spec(p, "Tilt"))}</td><td>${esc(spec(p, "Best for"))}</td></tr>`).join("")}
</tbody></table>
<p>Write your model and order number here and keep this manual with your stand.</p>
<table><tbody><tr><th style="width:30%">Model</th><td></td></tr><tr><th>Order number</th><td>FS-2027-</td></tr><tr><th>Date received</th><td></td></tr></tbody></table>

<h2>Safety</h2>
<div class="warn"><b>Never exceed the rated capacity for your model.</b> 800 lb for the Deluxe Mid Sized Electric; 2,000 lb for the Deluxe Big Game Electric and Deluxe Big Game Hydraulic.</div>
<p>Keep hands, clothing and tools away from moving parts. Pinch points are around the platform, pivots, lift components, tilt components and caster hardware.</p>
<p>Use the stand only on level, solid flooring. Secure the specimen before raising, lowering or tilting. Keep people clear of the stand while it is moving.</p>
<p>Before working on the stand, stop all movement and disconnect power where appropriate. Do not use the stand if you see a leak, damaged cord, loose structural hardware, unusual movement or any other unsafe condition.</p>

<h2>Operating instructions</h2>
<h3>Raising and lowering (all models)</h3>
<p>Press and hold <b>UP</b> to raise the platform. Release the button when it reaches the height you want.</p>
<p>Press and hold <b>DOWN</b> to lower the platform. Release the button when it reaches the height you want.</p>
<h3>Tilt: Deluxe Big Game Hydraulic</h3>
<p>Hold the <b>momentary button</b> while pressing <b>UP</b> to tilt forward or <b>DOWN</b> to tilt back. Release the buttons at the angle you want.</p>
<h3>Tilt: Deluxe Mid Sized Electric and Deluxe Big Game Electric</h3>
<p>The electric models have no momentary button. Use the lift UP/DOWN buttons for vertical movement and the dedicated tilt UP/DOWN buttons for tilt.</p>
<div class="tip">Secure the specimen before you tilt. Stop immediately if the stand does not respond normally.</div>
<h3>Casters: mobile and stationary position</h3>
<p>On models with casters, lock the casters before lifting or working on a specimen. Unlock them only to reposition the stand.</p>
<p>On models with an adjustable caster plate, use an impact drill with a 1-1/8 inch socket. Turn the nuts <b>clockwise</b> to lower the caster plate for moving the stand. Turn them <b>counterclockwise</b> to raise the caster plate so the base rests firmly on the floor for stationary work.</p>
<h3>Charging (all models)</h3>
<p>Connect the trickle charger to the charging port and plug it into a standard outlet. The charger maintains the battery automatically and prevents overcharging. Charge as needed.</p>

<h2>Maintenance</h2>
<h3>Greasing: every 6 months, or sooner with heavy use</h3>
<p>Not all models have grease zerks. If yours does, clean each fitting, then use a standard grease gun to pump lithium-based grease in slowly until fresh grease appears. Wipe away the excess.</p>
<p>If your stand has no grease zerks, do not drill holes or add fittings. Keep the moving parts clean and contact us if lubrication or maintenance is needed.</p>
<h3>Cleaning and inspection</h3>
<p>Use a shop vacuum or soft brush to remove dust and debris, especially around moving parts, cylinders, motors, actuators and casters. Do not spray water on the control panel, battery, motor, electrical components or hydraulic components.</p>
<p><b>Before each use:</b> check for loose bolts, damaged cords, leaks, unusual wear, and proper charge or power.</p>
<p><b>Every 6 months</b> (or more often with heavy use): inspect the welds and structural components for cracks or damage. On the hydraulic model, check the hydraulic fluid.</p>

<h2>Troubleshooting</h2>
<dl>
<dt>The platform will not raise</dt><dd>Check the battery charge or power, make sure the controls are connected, and look for leaks or damaged cords. If it continues, stop using the stand and contact us.</dd>
<dt>The platform lowers unexpectedly or will not hold position</dt><dd>Stop using the stand immediately and contact us.</dd>
<dt>The tilt does not work</dt><dd>On the Deluxe Big Game Hydraulic, hold the momentary button while pressing UP or DOWN. On the electric models, use the dedicated tilt UP/DOWN buttons. If tilt still does not work, stop using the stand and contact us.</dd>
<dt>The stand moves when it should be stationary</dt><dd>Lock all casters, or raise the adjustable caster plate until the base rests firmly on the floor.</dd>
<dt>Unusual noise or movement</dt><dd>Stop operating. Check for loose hardware and, if equipped, grease the zerks. Contact us if it continues.</dd>
</dl>

<h2>Warranty</h2>
<p>Farm Solutions LLC warrants each stand for <b>1 year from the date of purchase</b>: the pump and cylinders on the Deluxe Big Game Hydraulic, and the motor and linear actuators on the Deluxe Mid Sized Electric and Deluxe Big Game Electric.</p>
<p>The warranty covers manufacturing defects only. It does not cover misuse, accidents, modifications, normal wear or improper maintenance.</p>

<h2>Repairs and service</h2>
<p>We recommend having repairs done locally by a qualified hydraulic, electrical or equipment repair provider. Before ordering or arranging parts, contact us and describe the problem so we can work out whether parts need to be shipped.</p>
<p>When you contact us, have ready: your model, order number and purchase date, the capacity rating, a description of the problem, and photos or video if they help. Do not keep using the stand if the problem could affect safe operation.</p>

<h2>Frequently asked questions</h2>
${faq.map((g) => `<div class="faqg"><h3>${esc(g.group)}</h3>${g.items.map((i) => `<div class="q"><b>${esc(i.q)}</b>${i.a.map((t) => `<p>${esc(t)}</p>`).join("")}</div>`).join("")}</div>`).join("")}

<h2>Important note</h2>
<p>This manual gives general operating and maintenance guidance for the three models listed. Always follow the labels and controls on your own stand. If the controls or hardware on your stand differ from this manual, stop and contact us before operating it.</p>

<h2>Contact</h2>
<div class="contact">
<b>Company</b><span>${esc(cat.company)}, ${esc(cat.location)}</span>
<b>Website</b><span>farmsolutionllc.com</span>
<b>Email</b><span>${esc(cat.email)}</span>
<b>Phone</b><span>${esc(cat.phone)}</span>
</div>

<p class="foot">Keep this manual with your stand. ${VERSION} · American-made by ${esc(cat.company)}</p>
</main></body></html>`;

writeFileSync(root + "site/owners-manual.html", html);
const { chromium } = createRequire(import.meta.url)("playwright");
const b = await chromium.launch();
const pg = await b.newPage();
await pg.setContent(html, { waitUntil: "networkidle" });
await pg.pdf({ path: root + "site/owners-manual.pdf", format: "Letter", printBackground: true, preferCSSPageSize: true,
  displayHeaderFooter: true, headerTemplate: "<span></span>",
  footerTemplate: `<div style="font:8pt Arial;color:#777;width:100%;padding:0 0.65in;display:flex;justify-content:space-between"><span>Farm Solutions LLC · Owner's Manual</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>` });
await b.close();
console.log("wrote site/owners-manual.html and site/owners-manual.pdf");
