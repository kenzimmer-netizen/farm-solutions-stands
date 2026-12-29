# Farm Solutions mounting stands

Order site for Farm Solutions LLC's American-made big game taxidermy mounting stands. It's a static page in `site/` plus one Netlify Function (`netlify/functions/order.mjs`) that takes orders.

## How an order works

1. The customer picks a stand and chooses **Pick up at the World Show** or **Ship it to me** (shipping asks for an address), then fills in their details. Shipped orders are always open and never count toward the World Show cap.
2. `POST /api/order` checks the form, then assigns the next order number (`FS-2027-0001`, `FS-2027-0002`, …). The number comes from a counter in Netlify Blobs. Each number is also claimed as its own record, so no number is ever used twice.
3. The order is saved in the `orders` Blobs store, so there's a backup copy even if an email fails.
4. Two emails go out through Resend:
   - **The customer** gets their order number, stand, price, pickup details, the line "Your spot is not confirmed until payment is complete. Complete your payment now to secure your stand.", and a payment button. Replies go to orders@farmsolutionllc.com.
   - **The internal order inbox** (`ADMIN_EMAIL`, never shown to customers) gets the name, email, phone, shop, state, stand, order number and notes. Replying goes straight to the customer.
5. Once the customer's email has sent, the page shows the order number and goes straight to that stand's Stripe payment link. The link carries `client_reference_id=<order number>` and `prefilled_email`, so each Stripe payment shows the order number.
6. **Pickup shows:** `shows` in `products.json` lists each pickup location (World Show, PTA Show) with its own `deadline` and `limit`. The customer picks a show or "Ship it to me" first, then a stand. A show closes when its limit is reached or its deadline passes, whichever comes first; it then shows "Sold out" or "Ordering closed" and the other options stay open. Every pickup reservation counts, paid or not; the remaining number is never shown. Shipped orders are never capped. Order numbers share one FS-2027- sequence. The steel plate at the top of the page is titled "2027 Show Pickups" and lists every show from `shows` by date as a choice (a closed one reads "Sold out" or "Ordering closed"); the menu link and the show section say "Show pickups". To release an unpaid reservation, delete its record from the `orders` store in Netlify (Blobs).
7. **Standard (shipped) orders:** after **February 15, 2027 at 11:59 pm Eastern**, or once the World Show cap is reached, the form switches to standard shipping: no pickup checkbox, a required shipping address, and a notice that World Show orders are closed. The customer email says the stand will be shipped with a longer lead time than the World Show batch, without the "complete your payment now" line. The order copy's subject says SHIPPED and includes the address. Shipped orders are not capped.

## What to edit

All product content lives in **`site/products.json`**. The page and the order function both read it.

| Field | What it is |
|---|---|
| `stripeLink` | Paste each stand's Stripe Payment Link (`https://buy.stripe.com/...`). Until a link is set, that stand's confirmation says a payment link will follow. |
| `photo` | The card thumbnail, such as `/img/midsize/photo-2-sm.jpg`. Portrait (4:5) photos fit best. |
| `media` | Photos and videos shown in the Details gallery, each with a `label` (Photo 1, Video 1…), `src`, and a `thumb` or `poster` image. |
| `details` | Longer description shown in the Details window. Separate paragraphs with a blank line. |
| `specs` | Spec rows, such as `[{"label":"Lift capacity","value":"…"}]`. They show on the card once added. |
| `summary`, `price` | Card text and price. The price shown in emails comes from here too. |
| `shows` | Pickup locations (both close Feb 15, 2027, or when full): `id`, `name`, `short`, `place`, `when`, `deadline` (UTC), `deadlineLabel`, `limit`. World Show: 10 stands, `2027-02-16T05:00:00Z` (Feb 15, 11:59 pm Eastern). PTA Show: 10 stands, `2027-02-16T05:00:00Z` (Feb 15, 11:59 pm Eastern). |
| `email` | Contact email shown on the site and used as the reply-to on customer emails. |

**Important:** in each Stripe Payment Link, set the price to match `price`, turn on "Collect phone" if you like, and set the confirmation page to show a message (or redirect back to the site).

## FAQ and owner's manual

- The FAQ on the site comes from `site/faq.json`.
- The owner's manual (`site/owners-manual.pdf` and `.html`) is built from `site/products.json` and `site/faq.json`. After changing either file, rebuild it with `node scripts/build-manual.mjs` (needs Playwright with Chromium), then commit the new PDF.

## Launch reset

`/reset.html` (not linked anywhere) clears every saved order and restarts numbering at FS-2027-0001. It only works while the `ADMIN_RESET_TOKEN` environment variable is set in Netlify (12+ characters; that's the reset password). Set it, redeploy, use the page, then delete the variable and redeploy to switch the reset off.

## Netlify environment variables

Set these in Netlify under **Site configuration → Environment variables**:

| Name | Value |
|---|---|
| `RESEND_API_KEY` | From resend.com → API Keys. **Required.** Without it, the form tells people to call. |
| `FROM_EMAIL` | Leave unset while testing: emails come from Resend's test sender, which only delivers to the Resend account's own email. After your domain is verified in Resend, set it to `Farm Solutions <orders@yourdomain.com>`. |
| `REPLY_TO_EMAIL` | Optional. Where customer replies go. Defaults to `email` in products.json. |
| `ADMIN_EMAIL` | Optional. Defaults to `ken@zimmermanwildlife.net`. Separate several addresses with commas. |

Netlify Blobs needs no setup.

## Deploy

1. Push this repo to GitHub.
2. In Netlify: **Add new site → Import an existing project → GitHub**, then pick the repo. The build settings come from `netlify.toml` (publish `site`, functions `netlify/functions`), so leave the build command empty.
3. Add the environment variables above, then **Deploys → Trigger deploy**.
4. Every push to `main` deploys automatically from then on.

## Domain (GoDaddy DNS)

1. Netlify: **Domain management → Add a domain** and enter it. Netlify lists the DNS records to add.
2. GoDaddy DNS: add the `A` record for `@` and the `CNAME` for `www` that Netlify shows. Netlify issues HTTPS automatically.
3. Resend: **Domains → Add domain** (the same domain). Add the SPF, DKIM and MX records it lists in GoDaddy, then click Verify.

## Run locally

```bash
npm install
npx netlify-cli dev
```
