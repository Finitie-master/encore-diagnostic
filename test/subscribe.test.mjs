import { test } from "node:test";
import assert from "node:assert/strict";

// Fake MailerLite: records calls, knows no groups or fields yet.
function fakeFetch(log) {
  let n = 0;
  return async (url, opts = {}) => {
    const path = url.replace("https://connect.mailerlite.com/api", "");
    const body = opts.body ? JSON.parse(opts.body) : null;
    log.push({ path, method: opts.method || "GET", body });
    let data = {};
    if (path.startsWith("/groups?")) data = { data: [] };
    else if (path === "/groups") data = { data: { id: "g" + ++n, name: body.name } };
    else if (path.startsWith("/fields?")) data = { data: [] };
    return { ok: true, json: async () => data };
  };
}

async function call(payload) {
  const log = [];
  global.fetch = fakeFetch(log);
  process.env.MAILERLITE_API_KEY = "test";
  const mod = await import("../netlify/functions/subscribe.mjs?" + Math.random());
  const res = await mod.default(new Request("http://x/api/subscribe", { method: "POST", body: JSON.stringify(payload) }));
  return { res: await res.json(), log };
}

test("Idea Score payload (no quiz) keeps the original group and fields", async () => {
  const { res, log } = await call({ email: "a@b.co", first_name: "Ann", consent: true, score: 61, band: "Unproven", building: "x", source: "webinar" });
  assert.equal(res.ok, true);
  const groups = log.filter((l) => l.path === "/groups").map((l) => l.body.name);
  assert.deepEqual(groups, ["Encore Score results", "Newsletter"]);
  const sub = log.find((l) => l.path === "/subscribers").body;
  assert.equal(sub.fields.encore_score, 61);
  assert.equal(sub.fields.encore_source, "webinar");
  assert.equal(sub.groups.length, 2);
});

test("Mettle payload goes to its own group with mettle fields", async () => {
  const { res, log } = await call({ quiz: "mettle", email: "a@b.co", first_name: "Ann", consent: false, score: 72, band: "Ready, with backup", route: "Partnering up", stage: "Recently left or made redundant", source: "instagram" });
  assert.equal(res.ok, true);
  const groups = log.filter((l) => l.path === "/groups").map((l) => l.body.name);
  assert.deepEqual(groups, ["Encore Mettle Score results", "Newsletter"]);
  const sub = log.find((l) => l.path === "/subscribers").body;
  assert.equal(sub.fields.mettle_score, 72);
  assert.equal(sub.fields.mettle_route, "Partnering up");
  assert.equal(sub.fields.encore_source, "instagram");
  assert.equal(sub.groups.length, 1, "no consent, so no Newsletter group");
  const made = log.filter((l) => l.path === "/fields" && l.method === "POST").map((l) => l.body.name);
  assert.ok(made.includes("mettle_route") && !made.includes("encore_building"));
});

test("Toolkit Licence payload joins its own group, never the Newsletter, and returns the download link", async () => {
  process.env.TOOLKIT_DOWNLOAD_URL = "https://example.com/toolkit.zip";
  const { res, log } = await call({ quiz: "licence", version: "1.0", email: "A@B.co", full_name: "Ann Example", company: "Ann Ltd", agree: true, consent: true });
  delete process.env.TOOLKIT_DOWNLOAD_URL;
  assert.equal(res.ok, true);
  assert.equal(res.download, "https://example.com/toolkit.zip");
  const sub = log.find((l) => l.path === "/subscribers").body;
  assert.equal(sub.email, "a@b.co");
  assert.equal(sub.fields.name, "Ann Example");
  assert.equal(sub.fields.company, "Ann Ltd");
  assert.match(sub.fields.licence_agreed, /^v1\.0 agreed \d{4}-\d\d-\d\dT.* by "Ann Example"$/);
  assert.equal(sub.groups.length, 1, "licence acceptance never adds the Newsletter");
});

test("Licence page item: records the item, adds it to licence_items and returns that item's link", async () => {
  process.env.LICENCE_DOWNLOAD_DOUG = "https://example.com/doug.skill";
  const { res, log } = await call({ quiz: "licence", item: "doug", version: "1.0", email: "a@b.co", full_name: "Ann Example", agree: true });
  delete process.env.LICENCE_DOWNLOAD_DOUG;
  assert.equal(res.ok, true);
  assert.equal(res.item, "doug");
  assert.equal(res.download, "https://example.com/doug.skill");
  const sub = log.find((l) => l.path === "/subscribers").body;
  assert.match(sub.fields.licence_agreed, / by "Ann Example" for doug$/);
  assert.equal(sub.fields.licence_items, "doug");
  assert.equal(sub.groups.length, 1, "never the Newsletter");
});

test("Licence page item: no link set means no download, and unknown items fall back to general", async () => {
  const a = await call({ quiz: "licence", item: "doug", version: "1.0", email: "a@b.co", full_name: "Ann", agree: true });
  assert.equal(a.res.download, "");
  const b = await call({ quiz: "licence", item: "../../secret", version: "1.0", email: "a@b.co", full_name: "Ann", agree: true });
  assert.equal(b.res.item, "general");
  assert.equal(b.res.download, "");
});

test("licence_items keeps what was accepted before", async () => {
  const log = [];
  const base = fakeFetch(log);
  global.fetch = async (url, opts) => {
    if (url.endsWith("/subscribers/a%40b.co")) return { ok: true, json: async () => ({ data: { fields: { licence_items: "toolkit" } } }) };
    return base(url, opts);
  };
  process.env.MAILERLITE_API_KEY = "test";
  const mod = await import("../netlify/functions/subscribe.mjs?" + Math.random());
  const r = await mod.default(new Request("http://x/api/subscribe", { method: "POST", body: JSON.stringify({ quiz: "licence", item: "doug", version: "1.0", email: "a@b.co", full_name: "Ann", agree: true }) }));
  assert.equal((await r.json()).ok, true);
  assert.equal(log.find((l) => l.path === "/subscribers").body.fields.licence_items, "toolkit, doug");
});

test("Every licence item has the words the page needs", async () => {
  const { ITEMS } = await import("../public/licence/items.mjs");
  assert.ok(ITEMS.general && ITEMS.toolkit && ITEMS.doug);
  for (const [slug, c] of Object.entries(ITEMS)) {
    for (const k of ["eyebrow", "heading", "intro", "button", "ready", "noDownload"]) assert.ok(String(c[k] || "").trim(), `${slug}.${k}`);
    if (c.env) assert.ok(c.downloadLabel, `${slug} has a download link variable but no button label`);
    assert.ok(!/https?:\/\/drive\.google|uc\?export/.test(JSON.stringify(c)), `${slug}: no download links in the public file`);
  }
});

test("Toolkit Licence is refused without the tick or a name", async () => {
  const a = await call({ quiz: "licence", email: "a@b.co", full_name: "Ann", agree: false });
  assert.equal(a.res.ok, false);
  assert.equal(a.log.length, 0);
  const b = await call({ quiz: "licence", email: "a@b.co", full_name: "  ", agree: true });
  assert.equal(b.res.ok, false);
});

test("Blueprint sign-ups join their own group, and the Newsletter only with the tick", async () => {
  for (const [quiz, group] of [["blueprint", "Encore Blueprint downloads"]]) {
    const no = await call({ quiz, email: "a@b.co", first_name: "Ann", consent: false, source: "linkedin" });
    assert.equal(no.res.ok, true);
    assert.equal(no.log.find((l) => l.path === "/groups").body.name, group);
    const sub = no.log.find((l) => l.path === "/subscribers").body;
    assert.equal(sub.groups.length, 1);
    assert.deepEqual(sub.fields, { name: "Ann", encore_source: "linkedin" });
    const yes = await call({ quiz, email: "a@b.co", first_name: "Ann", consent: true, source: "linkedin" });
    assert.equal(yes.log.find((l) => l.path === "/subscribers").body.groups.length, 2);
  }
});

test("Plan payload goes to its own group with plan fields", async () => {
  const { res, log } = await call({ quiz: "plan", email: "a@b.co", first_name: "Ann", consent: false, goal: "£70,000", tier: "Happy", days: "4", revenue_month: "£6,233", clients_year: 16, conversations_week: "1.9", fits: "Fits your week", offers: "Ops review", source: "linkedin" });
  assert.equal(res.ok, true);
  const sub = log.find((l) => l.path === "/subscribers").body;
  assert.equal(log.find((l) => l.path === "/groups").body.name, "Encore Plan results");
  assert.equal(sub.fields.plan_goal, "£70,000");
  assert.equal(sub.groups.length, 1, "no tick, so no Newsletter group");
});

test("Clubhouse sign-ups join the waiting room only, and a number is kept only with the WhatsApp tick", async () => {
  const base = { quiz: "clubhouse", email: "a@b.co", first_name: "Ann", consent: true, stage: "Just started", challenge: "Price?", source: "linkedin" };
  const yes = await call({ ...base, whatsapp: "07700 900123", whatsapp_consent: true });
  const sub = yes.log.find((l) => l.path === "/subscribers").body;
  assert.equal(yes.log.find((l) => l.path === "/groups").body.name, "Encore Clubhouse waiting room");
  assert.equal(sub.groups.length, 1, "never the Newsletter");
  assert.equal(sub.fields.phone, "+447700900123");
  assert.match(sub.fields.whatsapp_consent, /^yes \d{4}-/);
  const no = await call({ ...base, whatsapp: "07700 900123", whatsapp_consent: false });
  assert.ok(!("phone" in no.log.find((l) => l.path === "/subscribers").body.fields));
  const none = await call({ ...base, consent: false });
  assert.equal(none.res.ok, false);
  assert.equal(none.log.length, 0);
});
