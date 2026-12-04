import { test } from "node:test";
import assert from "node:assert/strict";
import { routeFromGroups } from "../netlify/lib/members.mjs";

// Fake MailerLite and Stripe in one fetch. members: email -> group names. sessions: id -> Stripe session.
function fakeFetch(log, { members = {}, sessions = {} } = {}) {
  return async (url, opts = {}) => {
    const body = opts.body ? JSON.parse(opts.body) : null;
    log.push({ url, method: opts.method || "GET", body });
    const ok = (data) => ({ ok: true, status: 200, json: async () => data });
    const none = () => ({ ok: false, status: 404, json: async () => ({}) });
    if (url.startsWith("https://api.stripe.com/v1/checkout/sessions/")) {
      const s = sessions[url.split("/").pop()];
      return s ? ok(s) : none();
    }
    const path = url.replace("https://connect.mailerlite.com/api", "");
    const m = path.match(/^\/subscribers\/(.+)$/);
    if (m) { const g = members[decodeURIComponent(m[1])]; return g ? ok({ data: { groups: g.map((name) => ({ name })) } }) : none(); }
    if (path.startsWith("/groups?")) return ok({ data: [] });
    if (path === "/groups") return ok({ data: { id: "g1", name: body.name } });
    return ok({});
  };
}

async function access(payload, world, env = {}) {
  const log = [];
  global.fetch = fakeFetch(log, world);
  process.env.MAILERLITE_API_KEY = "test";
  if (env.stripe) process.env.STRIPE_SECRET_KEY = env.stripe; else delete process.env.STRIPE_SECRET_KEY;
  const mod = await import("../netlify/functions/access.mjs?" + Math.random());
  const res = await mod.default(new Request("http://x/api/access", { method: "POST", body: JSON.stringify(payload) }));
  return { status: res.status, res: await res.json(), log };
}

test("group names decide the route; delegates win over buyers", () => {
  assert.equal(routeFromGroups(["Newsletter", "Encore Programme delegates · Cohort 3"]), "delegate");
  assert.equal(routeFromGroups(["encore programme delegates - cohort 4", "Encore Diagnostic buyers"]), "delegate");
  assert.equal(routeFromGroups(["Encore Diagnostic buyers"]), "buyer");
  assert.equal(routeFromGroups(["Newsletter", "Encore Score results"]), null);
});

test("a paid Stripe session opens the Diagnostic and adds the buyer to the buyers group", async () => {
  const { res, log } = await access({ session_id: "cs_test_123" },
    { sessions: { cs_test_123: { payment_status: "paid", customer_details: { email: "Buyer@Ex.com" } } } }, { stripe: "rk_test" });
  assert.deepEqual(res, { ok: true, route: "stripe", email: "buyer@ex.com" });
  const added = log.find((l) => l.url.endsWith("/subscribers") && l.method === "POST");
  assert.equal(added.body.email, "buyer@ex.com");
  assert.ok(log.some((l) => l.url.endsWith("/groups") && l.body && l.body.name === "Encore Diagnostic buyers"));
});

test("an unpaid or unknown session doesn't open it on its own", async () => {
  const a = await access({ session_id: "cs_test_9" }, { sessions: { cs_test_9: { payment_status: "unpaid" } } }, { stripe: "rk" });
  assert.equal(a.res.ok, false);
  const b = await access({ session_id: "cs_test_9", email: "jo@ex.com" }, { members: { "jo@ex.com": ["Encore Diagnostic buyers"] } }, { stripe: "rk" });
  assert.deepEqual(b.res, { ok: true, route: "buyer", email: "jo@ex.com" }, "falls back to the email");
  const c = await access({ session_id: "../etc" , email: "x@y.co" }, {}, { stripe: "rk" });
  assert.equal(c.res.ok, false);
  assert.ok(!c.log.some((l) => l.url.includes("stripe")), "a malformed session id is never sent to Stripe");
});

test("emails: buyers and delegates get in; everyone else doesn't", async () => {
  const world = { members: { "d@ex.com": ["Encore Programme delegates · Cohort 3"], "b@ex.com": ["Encore Diagnostic buyers"], "n@ex.com": ["Newsletter"] } };
  assert.equal((await access({ email: " D@ex.com " }, world)).res.route, "delegate");
  assert.equal((await access({ email: "b@ex.com" }, world)).res.route, "buyer");
  const n = await access({ email: "n@ex.com" }, world);
  assert.equal(n.status, 403);
  assert.equal(n.res.error, "not_found");
  assert.equal((await access({ email: "stranger@ex.com" }, world)).res.ok, false);
  assert.equal((await access({ email: "not-an-email" }, world)).res.error, "bad_email");
});

test("without a Stripe key, sessions are ignored and the email check still works", async () => {
  const { res, log } = await access({ session_id: "cs_test_1", email: "d@ex.com" }, { members: { "d@ex.com": ["Encore Programme delegates · Cohort 3"] } });
  assert.equal(res.route, "delegate");
  assert.ok(!log.some((l) => l.url.includes("stripe")));
});
