// Who may use the paid parts of the site. Shared by /api/access (the Diagnostic) and /api/subscribe
// (the Toolkit Licence page). The lists live in MailerLite, so Jo manages them there, not in code:
//  - "Encore Diagnostic buyers": people who paid for the Diagnostic. Added automatically the first
//    time a buyer arrives from Stripe with a paid checkout session; Jo can also add people by hand.
//  - Any group whose name starts with "Encore Programme delegates" (one per cohort, for example
//    "Encore Programme delegates · Cohort 3"): Programme members. Jo adds each cohort's emails.
// Needs MAILERLITE_API_KEY. Checking a Stripe session also needs STRIPE_SECRET_KEY (a restricted
// key that can read Checkout Sessions is enough).

const ML = "https://connect.mailerlite.com/api";
export const BUYERS_GROUP = "Encore Diagnostic buyers";
export const DELEGATE_PREFIX = "encore programme delegates";

export const cleanEmail = (v) => String(v ?? "").trim().toLowerCase();
export const validEmail = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

async function ml(path, key, opts = {}) {
  const res = await fetch(ML + path, {
    ...opts,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
  });
  if (res.status === 404) return null;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`MailerLite ${path} ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

// The MailerLite groups an email belongs to (names), or [] if MailerLite doesn't know it.
export async function groupsFor(email, key) {
  const r = await ml(`/subscribers/${encodeURIComponent(email)}`, key);
  return ((r && r.data && r.data.groups) || []).map((g) => String(g.name || ""));
}

export const isDelegateGroup = (name) => name.trim().toLowerCase().startsWith(DELEGATE_PREFIX);
export const isBuyerGroup = (name) => name.trim().toLowerCase() === BUYERS_GROUP.toLowerCase();

// "delegate", "buyer" or null for a given list of group names.
export function routeFromGroups(names) {
  if (names.some(isDelegateGroup)) return "delegate";
  if (names.some(isBuyerGroup)) return "buyer";
  return null;
}

// A paid Stripe Checkout Session gives back the buyer's email; anything else gives null.
export async function paidSessionEmail(sessionId, stripeKey) {
  if (!stripeKey || !/^cs_[A-Za-z0-9_]+$/.test(String(sessionId || ""))) return null;
  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${stripeKey}` },
  });
  if (!res.ok) return null;
  const s = await res.json().catch(() => ({}));
  if (s.payment_status !== "paid") return null;
  return cleanEmail((s.customer_details && s.customer_details.email) || s.customer_email || "") || null;
}

// Adds an email to the buyers group (creating the group the first time).
export async function addBuyer(email, key) {
  const found = await ml(`/groups?filter[name]=${encodeURIComponent(BUYERS_GROUP)}&limit=50`, key);
  let g = ((found && found.data) || []).find((x) => x.name === BUYERS_GROUP);
  if (!g) g = (await ml("/groups", key, { method: "POST", body: JSON.stringify({ name: BUYERS_GROUP }) })).data;
  await ml("/subscribers", key, { method: "POST", body: JSON.stringify({ email, groups: [g.id] }) });
}
