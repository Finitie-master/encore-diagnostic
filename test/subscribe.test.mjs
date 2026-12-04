import { test } from "node:test";
import assert from "node:assert/strict";

// Fake MailerLite: records calls, knows no groups or fields yet. "members" maps an email to the
// names of the groups it's already in (for the Programme member check).
function fakeFetch(log, members = {}) {
  let n = 0;
  return async (url, opts = {}) => {
    const path = url.replace("https://connect.mailerlite.com/api", "");
    const body = opts.body ? JSON.parse(opts.body) : null;
    log.push({ path, method: opts.method || "GET", body });
    let data = {};
    const sub = path.match(/^\/subscribers\/(.+)$/);
    if (sub) {
      const g = members[decodeURIComponent(sub[1])];
      if (!g) return { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ data: { groups: g.map((name) => ({ name })) } }) };
    }
    if (path.startsWith("/groups?")) data = { data: [] };
    else if (path === "/groups") data = { data: { id: "g" + ++n, name: body.name } };
    else if (path.startsWith("/fields?")) data = { data: [] };
    return { ok: true, status: 200, json: async () => data };
  };
}

async function call(payload, members) {
  const log = [];
  global.fetch = fakeFetch(log, members);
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
  const { res, log } = await call({ quiz: "licence", version: "1.0", email: "A@B.co", full_name: "Ann Example", company: "Ann Ltd", agree: true, consent: true },
    { "a@b.co": ["Encore Programme delegates · Cohort 3"] });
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

test("Toolkit Licence is refused without the tick or a name", async () => {
  const a = await call({ quiz: "licence", email: "a@b.co", full_name: "Ann", agree: false });
  assert.equal(a.res.ok, false);
  assert.equal(a.log.length, 0);
  const b = await call({ quiz: "licence", email: "a@b.co", full_name: "  ", agree: true });
  assert.equal(b.res.ok, false);
});

test("Toolkit Licence is refused for someone who isn't a Programme delegate", async () => {
  process.env.TOOLKIT_DOWNLOAD_URL = "https://example.com/toolkit.zip";
  const a = await call({ quiz: "licence", version: "1.1", email: "x@y.co", full_name: "Xan", agree: true }, { "x@y.co": ["Newsletter", "Encore Diagnostic buyers"] });
  const b = await call({ quiz: "licence", version: "1.1", email: "new@y.co", full_name: "New", agree: true });
  delete process.env.TOOLKIT_DOWNLOAD_URL;
  for (const r of [a, b]) {
    assert.equal(r.res.ok, false);
    assert.equal(r.res.error, "not_member");
    assert.ok(!r.log.some((l) => l.path === "/subscribers" && l.method === "POST"), "nothing added");
    assert.equal(r.res.download, undefined);
  }
});

test("Toolkit downloads: one per line from TOOLKIT_DOWNLOADS, older single link as a fallback", async () => {
  const { toolkitDownloads } = await import("../netlify/functions/subscribe.mjs?" + Math.random());
  assert.deepEqual(toolkitDownloads({ TOOLKIT_DOWNLOADS: "Week 1: Rediscover | https://d/1\nnot a line\nWeek 2 | http://insecure\nWeek 3 | https://d/3" }),
    [{ label: "Week 1: Rediscover", url: "https://d/1" }, { label: "Week 3", url: "https://d/3" }]);
  assert.deepEqual(toolkitDownloads({ TOOLKIT_DOWNLOADS: "Week 2 | https://d/2; Week 3 | https://d/3" }),
    [{ label: "Week 2", url: "https://d/2" }, { label: "Week 3", url: "https://d/3" }], "semicolons work for one-line settings");
  assert.deepEqual(toolkitDownloads({ TOOLKIT_DOWNLOAD_URL: "https://d/all" }), [{ label: "Your toolkit", url: "https://d/all" }]);
  assert.deepEqual(toolkitDownloads({}), []);
  const { res } = await (async () => { process.env.TOOLKIT_DOWNLOADS = "Week 1 | https://d/1\nWeek 2 | https://d/2";
    const r = await call({ quiz: "licence", version: "1.1", email: "a@b.co", full_name: "Ann", agree: true }, { "a@b.co": ["Encore Programme delegates · Cohort 4"] });
    delete process.env.TOOLKIT_DOWNLOADS; return r; })();
  assert.equal(res.ok, true);
  assert.equal(res.downloads.length, 2);
  assert.equal(res.download, "", "more than one toolkit: the page lists them");
});

test("Plan payload goes to its own group with plan fields", async () => {
  const { res, log } = await call({ quiz: "plan", email: "a@b.co", first_name: "Ann", consent: true, goal: "£70,000", tier: "Happy", days: "4", revenue_month: "£6,233", clients_year: 16, conversations_week: "1.9", fits: "Fits your week", offers: "Ops review, Fractional ops director", source: "linkedin" });
  assert.equal(res.ok, true);
  const groups = log.filter((l) => l.path === "/groups").map((l) => l.body.name);
  assert.deepEqual(groups, ["Encore Plan results", "Newsletter"]);
  const sub = log.find((l) => l.path === "/subscribers").body;
  assert.equal(sub.fields.plan_goal, "£70,000");
  assert.equal(sub.fields.plan_fits, "Fits your week");
  assert.equal(sub.fields.encore_source, "linkedin");
  assert.equal(sub.groups.length, 2);
});
