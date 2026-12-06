{
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = (n) => "$" + Number(n).toLocaleString("en-US");
  $("#yr").textContent = new Date().getFullYear();

  let catalog = null;
  let avail = {}; // model id -> false when it has stopped taking orders

  function countdown() {
    const ms = Date.parse(catalog.orderDeadline) - Date.now();
    const days = Math.ceil(ms / 86400000);
    $("#deadline").textContent = catalog.orderDeadlineLabel;
    if (ms <= 0) {
      $("#daysLeft").textContent = "Closed";
      $("#daysLabel").textContent = "for this year's World Show";
    } else {
      $("#daysLeft").textContent = days;
      $("#daysLabel").textContent = days === 1 ? "day left to order" : "days left to order";
    }
    return ms > 0;
  }

  function cards() {
    $("#cards").innerHTML = catalog.products.map((p) => `
      <article class="card">
        <div class="photo">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy" width="800" height="600">` : `<span class="none">Product photo</span>`}</div>
        <div class="cbody">
          <span class="badge">${esc(p.power)}</span>
          <h3>${esc(p.name)}</h3>
          <div class="price">${money(p.price)}</div>
          <p>${esc(p.summary)}</p>
          ${p.specs && p.specs.length ? `<ul class="specs">${p.specs.map((s) => `<li><span>${esc(s.label)}</span><b>${esc(s.value)}</b></li>`).join("")}</ul>` : ""}
          ${avail[p.id] === false
            ? `<span class="badge limited">Limited availability</span><a class="btn ghost" href="#contact">Ask about availability</a>`
            : `<a class="btn" href="#order" data-pick="${esc(p.id)}">Order this stand</a>`}
        </div>
      </article>`).join("");
  }

  function modelOptions() {
    $("#modelOpts").innerHTML = catalog.products.map((p) => `
      <label class="opt${avail[p.id] === false ? " off" : ""}">
        <input type="radio" name="model" value="${esc(p.id)}" required${avail[p.id] === false ? " disabled" : ""}>
        <span><b>${esc(p.name)}</b><small>${avail[p.id] === false ? "Limited availability" : esc(p.power)}</small></span>
        <span class="p">${money(p.price)}</span>
      </label>`).join("");
  }

  function summary() {
    const id = document.querySelector('input[name="model"]:checked')?.value;
    const p = catalog.products.find((x) => x.id === id);
    $("#sumName").textContent = p ? p.name : "No stand chosen yet";
    $("#sumPrice").textContent = p ? money(p.price) : "–";
  }

  function closed(full) {
    $("#orderIntro").textContent = "";
    $("#orderArea").innerHTML = `<div class="closed">
      <h3>Ordering is closed for the World Show</h3>
      <p>${full
        ? `Every stand for pickup at the ${esc(catalog.pickup)} has been reserved.`
        : `Orders for pickup at the ${esc(catalog.pickup)} closed on ${esc(catalog.orderDeadlineLabel)}.`}</p>
      <p>Contact us about future availability: call <a href="tel:+18147932821">${esc(catalog.phone)}</a> or email <a href="mailto:${esc(catalog.email)}">${esc(catalog.email)}</a>.</p>
      <a class="btn ghost" href="#contact">Contact us</a></div>`;
    document.querySelectorAll("[data-pick]").forEach((a) => { a.textContent = "Ask about availability"; a.href = "#contact"; a.classList.add("ghost"); a.removeAttribute("data-pick"); });
    document.querySelectorAll('.nav a.btn, .cta a.btn:first-child').forEach((a) => { a.textContent = "Contact us"; a.href = "#contact"; });
  }

  function showErrors(errors = {}) {
    document.querySelectorAll(".err").forEach((e) => { e.textContent = errors[e.dataset.for] || ""; });
    ["name", "email", "phone", "pickup"].forEach((f) => $("#" + f).setAttribute("aria-invalid", errors[f] ? "true" : "false"));
    const first = Object.keys(errors)[0];
    if (first) (first === "model" ? document.querySelector('input[name="model"]') : $("#" + first))?.focus();
  }

  function check(d) {
    const e = {};
    if (!d.model) e.model = "Choose a stand.";
    if (d.name.trim().length < 2) e.name = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) e.email = "Enter a valid email address.";
    if (d.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a phone number with area code.";
    if (!d.pickup) e.pickup = "Confirm you will pick up at the World Show.";
    return e;
  }

  function success(r, email) {
    $("#orderIntro").textContent = "";
    $("#orderArea").innerHTML = `<div class="done" tabindex="-1" id="done">
      <h3>Your stand is reserved</h3>
      <div class="num">${esc(r.orderNumber)}</div>
      <p><b>Payment must be completed within 48 hours to hold your spot.</b></p>
      <p>We emailed your order number and stand model to <b>${esc(email)}</b>. If it isn't in your inbox in a few minutes, check spam.</p>
      ${r.paymentUrl
        ? `<p id="redir">Taking you to secure payment for the ${esc(r.product)}…</p><a class="btn" href="${esc(r.paymentUrl)}">Continue to payment</a>`
        : `<p>We'll email your payment link for the ${esc(r.product)} shortly.</p>`}
    </div>`;
    $("#done").focus();
    $("#order").scrollIntoView();
    if (r.paymentUrl) setTimeout(() => { location.href = r.paymentUrl; }, 4000);
  }

  async function submit(ev) {
    ev.preventDefault();
    const f = ev.target.elements;
    const d = {
      model: f.model.value, name: f.name.value, email: f.email.value, phone: f.phone.value,
      shop: f.shop.value, state: f.state.value, notes: f.notes.value, pickup: f.pickup.checked, website: f.website.value,
    };
    $("#formErr").textContent = "";
    const e = check(d);
    showErrors(e);
    if (Object.keys(e).length) return;

    const btn = $("#submit");
    btn.disabled = true;
    btn.textContent = "Reserving your stand…";
    try {
      const res = await fetch("/api/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
      const r = await res.json().catch(() => ({}));
      if (res.ok && r.ok) return success(r, d.email.trim());
      if (res.status === 410) return closed();
      if (res.status === 409 && r.models) {
        await applyAvailability({ models: r.models, open: Object.values(r.models).some(Boolean) });
        if (!document.querySelector("#form")) return;
      }
      showErrors(r.errors || {});
      $("#formErr").textContent = r.error || `Something went wrong. Call ${catalog.phone} to order.`;
    } catch {
      $("#formErr").textContent = `We couldn't reach the order system. Check your connection, or call ${catalog.phone}.`;
    }
    btn.disabled = false;
    btn.textContent = "Reserve and continue to payment";
  }

  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-pick]");
    if (!a) return;
    const r = document.querySelector(`input[name="model"][value="${CSS.escape(a.dataset.pick)}"]`);
    if (r) { r.checked = true; summary(); }
  });

  // Re-render cards and options from availability; close the form if nothing is left.
  async function applyAvailability(a) {
    avail = a.models || {};
    const picked = document.querySelector('input[name="model"]:checked')?.value;
    cards();
    if (a.open === false) return closed(true);
    modelOptions();
    const again = picked && avail[picked] !== false && document.querySelector(`input[name="model"][value="${CSS.escape(picked)}"]`);
    if (again) again.checked = true;
    summary();
  }

  fetch("/products.json")
    .then((r) => r.json())
    .then(async (c) => {
      catalog = c;
      cards();
      modelOptions();
      const open = countdown();
      if (!open) return closed();
      $("#modelOpts").addEventListener("change", summary);
      $("#form").addEventListener("submit", submit);
      // Availability is checked again by the server on submit, so a failed check here just leaves everything open.
      try {
        const r = await fetch("/api/order", { cache: "no-store" });
        if (r.ok) {
          const a = await r.json();
          if (!a.closed) await applyAvailability(a);
        }
      } catch {}
    })
    .catch(() => {
      $("#cards").innerHTML = `<p class="muted">Stand details didn't load. Refresh the page, or call 814-793-2821.</p>`;
    });
}
