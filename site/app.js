{
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const money = (n) => "$" + Number(n).toLocaleString("en-US");
  $("#yr").textContent = new Date().getFullYear();

  let catalog = null;
  let mode = "worldshow"; // "worldshow" while any show takes pickup orders, else "standard" (shipped only)
  const avail = {}; // per-model limits are not used; kept so the cards' "Limited availability" hooks stay inert
  let shows = {}; // show id -> "open" | "soldout" | "closed" (the server never sends numbers left)
  const showOf = (id) => catalog.shows.find((sh) => sh.id === id);

  function countdown() {
    // The soonest deadline of any show still taking pickup orders (both are Feb 15, 2027).
    const live = catalog.shows.filter((sh) => !shows[sh.id] || shows[sh.id] === "open");
    const ws = (live.length ? live : catalog.shows).slice().sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline))[0];
    const ms = Date.parse(ws.deadline) - Date.now();
    const days = Math.ceil(ms / 86400000);
    $("#deadline").textContent = ws.deadlineLabel;
    $("#daysLeft").textContent = days;
    $("#daysLabel").textContent = days === 1 ? "day left to order" : "days left to order";
    return ms > 0;
  }

  const hasMore = (p) => (p.media && p.media.length) || p.details || (p.specs && p.specs.length);
  const orderBtn = (p) => avail[p.id] === false
    ? `<a class="btn ghost" href="#contact" data-close>Ask about availability</a>`
    : `<a class="btn" href="#order" data-pick="${esc(p.id)}" data-close>Order this stand</a>`;

  function cards() {
    $("#cards").innerHTML = catalog.products.map((p) => {
      const n = (p.media || []).length;
      return `
      <article class="card">
        <div class="photo">${p.photo
          ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy" width="640" height="850">${n ? `<button type="button" data-detail="${esc(p.id)}" aria-label="See all photos and videos of the ${esc(p.name)}"></button><span class="mcount">${n} photos &amp; videos</span>` : ""}`
          : `<span class="none">Product photo</span>`}</div>
        <div class="cbody">
          <span class="badge">${esc(p.power)}</span>
          <h3>${esc(p.name)}</h3>
          <div class="price">${money(p.price)}</div>
          <p>${esc(p.summary)}</p>
          ${p.specs && p.specs.length ? `<ul class="specs">${p.specs.slice(0, 2).map((s) => `<li><span>${esc(s.label)}</span><b>${esc(s.value)}</b></li>`).join("")}</ul>` : ""}
          ${avail[p.id] === false ? `<span class="badge limited">Limited availability</span>` : ""}
          ${hasMore(p)
            ? `<div class="cbtns"><button class="btn ghost" type="button" data-detail="${esc(p.id)}">Details</button>${orderBtn(p)}</div>`
            : orderBtn(p)}
        </div>
      </article>`;
    }).join("");
  }

  // Details window: every photo and video (numbered), description, specs, order button.
  const dlg = $("#detail");
  const track = $("#dTrack");
  let idx = 0;

  function openDetail(id, start = 0) {
    const p = catalog.products.find((x) => x.id === id);
    if (!p) return;
    const m = p.media || [];
    $("#dTitle").textContent = p.name;
    $("#dPrice").textContent = money(p.price);
    track.innerHTML = m.length
      ? m.map((x, i) => `<figure class="slide" data-i="${i}">${x.type === "video"
          ? `<video src="${esc(x.src)}" poster="${esc(x.poster || "")}" controls playsinline preload="none"></video>`
          : `<img src="${esc(x.src)}" alt="${esc(p.name)}, ${esc(x.label)}" loading="lazy">`}<figcaption class="slabel">${esc(x.label)}</figcaption></figure>`).join("")
      : `<div class="slide"><span class="none">Photos coming soon</span></div>`;
    $("#dThumbs").innerHTML = m.map((x, i) => `<button type="button" data-go="${i}" aria-label="Show ${esc(x.label)}"><img src="${esc(x.thumb || x.poster || x.src)}" alt="" loading="lazy"><span>${esc(x.label)}</span></button>`).join("");
    $("#dThumbs").hidden = m.length < 2;
    $("#dPrev").hidden = $("#dNext").hidden = m.length < 2;
    const paras = [p.summary, ...(p.details || "").split(/\n\s*\n/)].filter((t) => t && t.trim());
    $("#dBody").innerHTML = `<div>${paras.map((t) => `<p>${esc(t)}</p>`).join("")}
        ${p.specs && p.specs.length
          ? `<ul class="specs">${p.specs.map((s) => `<li><span>${esc(s.label)}</span><b>${esc(s.value)}</b></li>`).join("")}</ul>`
          : `<p class="muted">Full specifications coming soon. Call ${esc(catalog.phone)} with any questions.</p>`}</div>
      <div class="dside"><span class="badge">${esc(p.power)}</span>${avail[p.id] === false ? `<span class="badge limited">Limited availability</span>` : ""}${orderBtn(p)}
        <p class="muted">Questions? Call <a href="tel:+18147932821">${esc(catalog.phone)}</a>.</p></div>`;
    dlg.showModal();
    track.scrollLeft = start * track.clientWidth;
    setIdx(start);
  }

  function setIdx(i) {
    idx = i;
    document.querySelectorAll("#dThumbs button").forEach((b, k) => b.setAttribute("aria-current", k === i ? "true" : "false"));
    track.querySelectorAll("video").forEach((v, k) => { if (v.closest(".slide").dataset.i != i) v.pause(); });
  }
  function go(i) {
    const n = track.children.length;
    if (!n) return;
    i = (i + n) % n;
    track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setIdx(i);
  }
  let scrollT;
  track.addEventListener("scroll", () => {
    clearTimeout(scrollT);
    scrollT = setTimeout(() => setIdx(Math.round(track.scrollLeft / Math.max(1, track.clientWidth))), 120);
  });
  $("#dPrev").addEventListener("click", () => go(idx - 1));
  $("#dNext").addEventListener("click", () => go(idx + 1));
  $("#dThumbs").addEventListener("click", (e) => { const b = e.target.closest("[data-go]"); if (b) go(+b.dataset.go); });
  $("#dClose").addEventListener("click", () => dlg.close());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("keydown", (e) => {
    if (e.target.tagName === "VIDEO") return;
    if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1); }
  });
  dlg.addEventListener("close", () => track.querySelectorAll("video").forEach((v) => v.pause()));
  document.addEventListener("click", (e) => {
    const d = e.target.closest("[data-detail]");
    if (d) return openDetail(d.dataset.detail);
    if (e.target.closest("[data-close]") && dlg.open) dlg.close();
  });

  function modelOptions() {
    const picked = document.querySelector('input[name="model"]:checked')?.value;
    $("#modelOpts").innerHTML = catalog.products.map((p) => `
      <label class="opt${avail[p.id] === false ? " off" : ""}">
        <input type="radio" name="model" value="${esc(p.id)}" required${avail[p.id] === false ? " disabled" : ""}${picked === p.id && avail[p.id] !== false ? " checked" : ""}>
        <span><b>${esc(p.name)}</b><small>${avail[p.id] === false ? "Limited availability" : esc(p.power)}</small></span>
        <span class="p">${money(p.price)}</span>
      </label>`).join("");
    summary();
  }

  function summary() {
    const id = document.querySelector('input[name="model"]:checked')?.value;
    const p = catalog.products.find((x) => x.id === id);
    $("#sumName").textContent = p ? p.name : "No stand chosen yet";
    $("#sumPrice").textContent = p ? money(p.price) : "–";
  }

  // Each show's status before the server answers: closed after its deadline, otherwise assumed open.
  function localShows() {
    const st = {};
    for (const sh of catalog.shows) st[sh.id] = Date.now() > Date.parse(sh.deadline) ? "closed" : "open";
    return st;
  }

  // Apply the shows' status to the whole page. If no show is open, the page switches to shipped orders only.
  function setShows(next) {
    shows = { ...localShows(), ...(next || {}) };
    const open = (id) => shows[id] === "open";
    const anyOpen = catalog.shows.some((sh) => open(sh.id));
    mode = anyOpen ? "worldshow" : "standard";
    const std = !anyOpen;
    if (std) {
      const allSoldOut = catalog.shows.every((sh) => shows[sh.id] === "soldout");
      const notice = allSoldOut
        ? "Show pickup is fully reserved, but we are still taking orders with standard shipping and extended lead time."
        : "Show pickup orders are closed, but we are still taking orders with standard shipping and extended lead time.";
      $("#notice").innerHTML = `<b>Now taking shipped orders</b>${esc(notice)}`;
      $("#orderTitle").textContent = "Order your stand";
      $("#orderIntro").textContent = "Fill in your details and shipping address. We email your order number, then take you to secure payment with Stripe.";
      $("#standsNote").textContent = "Stand price is paid in full at checkout. Shipping is quoted by location and paid by the customer before the stand ships.";
      $("#plateTitle").textContent = "Order with shipping";
      $("#plateRows").innerHTML = [
        ["Show pickup", allSoldOut ? "Fully reserved" : "Orders closed"],
        ["Delivery", "Shipped to your shop"],
        ["Lead time", "Extended, built after the show orders"],
        ["Payment", "Stand in full at checkout"],
        ["Shipping cost", "Customer pays; quoted by location before shipping"],
      ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
      document.querySelector(".plate").setAttribute("aria-label", "Order details");
      const cta = document.querySelector(".cta a.btn");
      if (cta) cta.textContent = "Order a stand";
    }
    $("#notice").hidden = !std;
    if (!std) {
      // One plate for every show: each listed as a choice, a closed one marked as such.
      const word = (id) => shows[id] === "soldout" ? "Sold out" : "Ordering closed";
      $("#plateTitle").textContent = "2027 Show Pickups";
      $("#plateRows").innerHTML = [
        ["Order by", `<span id="deadline"></span>`],
        ["Your choice", catalog.shows.filter((sh) => open(sh.id)).length > 1 ? "Pick up at either show, or have it shipped" : "Pick up at the show, or have it shipped"],
        ...catalog.shows.slice().sort((a, b) => Date.parse(a.when.replace(/–\d+/, "")) - Date.parse(b.when.replace(/–\d+/, ""))).map((sh) => [esc(sh.short), open(sh.id)
          ? `${esc(sh.place.split(", ").slice(-2).join(", "))} · ${esc(sh.when)}`
          : `${esc(word(sh.id))}`]),
        ["Shipping", "None for show pickup. Trailered in, handed over in person"],
      ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
      countdown();
    }
    $("#worldshow").hidden = !anyOpen;
    $("#navWS").hidden = !anyOpen;
    $("#plateCount").hidden = !anyOpen;
    cards();
    modelOptions();
    deliveryOptions();
  }

  // Pickup location (or shipping) comes first in the form. A show that sold out or closed
  // is replaced by a message and can't be chosen; shipping is always offered.
  function deliveryOptions() {
    const picked = document.querySelector('input[name="delivery"]:checked')?.value;
    const anyOpen = catalog.shows.some((sh) => shows[sh.id] === "open");
    const keep = picked && (picked === "standard" || shows[picked] === "open") ? picked : anyOpen ? null : "standard";
    $("#deliveryOpts").innerHTML = catalog.shows.map((sh) => shows[sh.id] === "open"
      ? `<label class="opt">
          <input type="radio" name="delivery" value="${esc(sh.id)}"${keep === sh.id ? " checked" : ""}>
          <span><b>${esc(sh.name)}</b><small>Pick up at ${esc(sh.place)}, ${esc(sh.when)}. No shipping cost. Order by ${esc(sh.deadlineLabel)}.</small></span>
        </label>`
      : `<div class="opt off" role="note">
          <span class="ind" aria-hidden="true">✕</span>
          <span><b>${esc(sh.name)}: ${shows[sh.id] === "soldout" ? "Sold out" : "Ordering closed"}</b><small>${shows[sh.id] === "soldout"
            ? "Every pickup spot for this show is reserved. You can still order with shipping."
            : "Pickup orders for this show closed on " + esc(sh.deadlineLabel) + ". You can still order with shipping."}</small></span>
        </div>`).join("") + `
      <label class="opt">
        <input type="radio" name="delivery" value="standard"${keep === "standard" ? " checked" : ""}>
        <span><b>Ship it to me</b><small>Not going to a show? We ship it to your shop. Longer lead time. You're responsible for shipping: we quote it based on your location before the stand ships.</small></span>
      </label>`;
    applyDelivery();
  }

  // Which delivery this order uses: a show id, "standard", or null when not chosen yet.
  function delivery() {
    return document.querySelector('input[name="delivery"]:checked')?.value || null;
  }

  // Show the address fields and shipping wording only for shipped orders.
  function applyDelivery() {
    const del = delivery();
    const ship = del === "standard";
    const sh = del && showOf(del);
    $("#shipWrap").hidden = !ship;
    $("#stateWrap").hidden = ship;
    $("#sumWhere").textContent = ship ? "Shipped to you, extended lead time" : sh ? `Pickup: ${sh.short}, ${sh.place}, ${sh.when}` : "Pickup at a show, or shipped";
    $("#sumShip")?.remove();
    if (ship) $("#sumList").insertAdjacentHTML("beforeend", "<li id=\"sumShip\">Shipping quoted by location before shipping, paid by you</li>");
    $("#submit").textContent = ship ? "Order and continue to payment" : "Reserve and continue to payment";
    if (ship && !$("#shipState").value) $("#shipState").value = $("#state").value;
  }

  const FIELDS = ["name", "email", "phone", "address1", "city", "shipState", "zip"];
  function showErrors(errors = {}) {
    document.querySelectorAll(".err").forEach((e) => { e.textContent = errors[e.dataset.for] || ""; });
    FIELDS.forEach((f) => $("#" + f).setAttribute("aria-invalid", errors[f] ? "true" : "false"));
    const first = Object.keys(errors)[0];
    if (first) (first === "model" ? document.querySelector('input[name="model"]:not(:disabled)')
      : first === "delivery" ? document.querySelector('input[name="delivery"]') : $("#" + first))?.focus();
  }

  function check(d) {
    const e = {};
    if (!d.model) e.model = "Choose a stand.";
    if (d.name.trim().length < 2) e.name = "Enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) e.email = "Enter a valid email address.";
    if (d.phone.replace(/\D/g, "").length < 10) e.phone = "Enter a phone number with area code.";
    if (!d.fulfillment) e.delivery = "Choose a pickup location or shipping.";
    else if (d.fulfillment === "standard") {
      if (d.address1.trim().length < 3) e.address1 = "Enter the street address.";
      if (d.city.trim().length < 2) e.city = "Enter the city.";
      if (d.state.trim().length < 2) e.shipState = "Enter the state.";
      if (!/^\d{5}(-\d{4})?$/.test(d.zip.trim())) e.zip = "Enter a 5-digit ZIP code.";
    }
    return e;
  }

  function success(r, email) {
    const ws = r.fulfillment !== "standard";
    $("#orderIntro").textContent = "";
    $("#orderArea").innerHTML = `<div class="done" tabindex="-1" id="done">
      <h3>${ws ? "Complete your payment" : "Your order is in"}</h3>
      <div class="num">${esc(r.orderNumber)}</div>
      ${ws
        ? `<p><b>Your spot is not confirmed until payment is complete. Complete your payment now to secure your stand.</b></p>`
        : `<p><b>Your stand will be shipped to you. Lead time is longer than for show pickup orders.</b></p><p>Shipping is not included in the stand price, and you are responsible for shipping. Before your stand ships, we get a shipping quote based on your location and send it to you. Shipping is paid before the stand ships.</p>`}
      <p>We emailed your order number and stand model to <b>${esc(email)}</b>. If it isn't in your inbox in a few minutes, check spam.</p>
      ${r.paymentUrl
        ? `<p id="redir">Taking you to secure payment for the ${esc(r.product)}…</p><a class="btn" href="${esc(r.paymentUrl)}">Continue to payment</a>`
        : `<p>We'll email your payment link for the ${esc(r.product)} shortly.</p>`}
    </div>`;
    $("#done").focus();
    $("#order").scrollIntoView();
    if (r.paymentUrl) location.href = r.paymentUrl; // go straight to Stripe
  }

  async function submit(ev) {
    ev.preventDefault();
    const f = ev.target.elements;
    const del = delivery();
    const std = del === "standard";
    const d = {
      fulfillment: del,
      model: f.model.value, name: f.name.value, email: f.email.value, phone: f.phone.value,
      shop: f.shop.value, state: std ? f.shipState.value : f.state.value, notes: f.notes.value, website: f.website.value,
      pickup: !!showOf(del),
      address1: std ? f.address1.value : "", address2: std ? f.address2.value : "", city: std ? f.city.value : "", zip: std ? f.zip.value : "",
    };
    $("#formErr").textContent = "";
    const e = check(d);
    showErrors(e);
    if (Object.keys(e).length) return;

    const btn = $("#submit");
    const label = btn.textContent;
    btn.disabled = true;
    btn.textContent = std ? "Placing your order…" : "Reserving your stand…";
    try {
      const res = await fetch("/api/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
      const r = await res.json().catch(() => ({}));
      if (res.ok && r.ok) return success(r, d.email.trim());
      if (res.status === 409 && r.shows) {
        setShows(r.shows);
        btn.disabled = false;
        $("#formErr").textContent = r.error;
        return;
      }
      const errs = { ...(r.errors || {}) };
      if (errs.pickup) { errs.delivery = errs.pickup; delete errs.pickup; }
      showErrors(errs);
      $("#formErr").textContent = r.error || `Something went wrong. Call ${catalog.phone} to order.`;
    } catch {
      $("#formErr").textContent = `We couldn't reach the order system. Check your connection, or call ${catalog.phone}.`;
    }
    btn.disabled = false;
    btn.textContent = label;
  }

  document.addEventListener("click", (ev) => {
    const a = ev.target.closest("[data-pick]");
    if (!a) return;
    const r = document.querySelector(`input[name="model"][value="${CSS.escape(a.dataset.pick)}"]`);
    if (r && !r.disabled) { r.checked = true; summary(); }
  });

  fetch("/faq.json")
    .then((r) => r.json())
    .then((groups) => {
      $("#faqList").innerHTML = groups.map((g) => `<div class="faqgroup"><h3>${esc(g.group)}</h3>${g.items.map((i) =>
        `<details><summary>${esc(i.q)}</summary>${i.a.map((t) => `<p>${esc(t)}</p>`).join("")}</details>`).join("")}</div>`).join("");
    })
    .catch(() => { $("#faqList").innerHTML = `<p class="muted">Questions? Call 814-793-2821.</p>`; });

  fetch("/products.json")
    .then((r) => r.json())
    .then(async (c) => {
      catalog = c;
      $("#modelOpts").addEventListener("change", summary);
      $("#deliveryWrap").addEventListener("change", () => { applyDelivery(); showErrors({}); });
      $("#form").addEventListener("submit", submit);
      countdown();
      setShows();
      // The server decides for certain on submit, so a failed check here just keeps the default.
      try {
        const r = await fetch("/api/order", { cache: "no-store" });
        if (r.ok) {
          const a = await r.json();
          if (a.shows) setShows(a.shows);
        }
      } catch {}
    })
    .catch(() => {
      $("#cards").innerHTML = `<p class="muted">Stand details didn't load. Refresh the page, or call 814-793-2821.</p>`;
    });
}

// Respect reduced-motion settings: don't autoplay the World Show video.
if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const v = document.querySelector(".wsvideo video");
  if (v) { v.removeAttribute("autoplay"); v.pause(); v.controls = true; }
}
