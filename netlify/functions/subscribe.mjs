// Adds an Encore Score respondent to MailerLite. Handles both scores:
//  - The Encore Score: Idea (/score, the default when no "quiz" is sent): joins "Encore Score results".
//  - The Encore Score: Mettle (/mettle, sends quiz: "mettle"): joins "Encore Mettle Score results".
//  - The Toolkit Licence (/toolkit, sends quiz: "licence"): joins "Encore Toolkit Licence accepted"
//    and returns the toolkit download link. Records the version, time and typed name in licence_agreed.
//  - The general licence page (/licence/?for=<slug>, quiz: "licence" plus item): the same, for anything listed
//    in public/licence/items.mjs. Adds the slug to licence_items and returns that item's download link, if set.
//  - The Encore Plan (/plan/, quiz: "plan"): joins "Encore Plan results".
//  - The Clubhouse waiting list (/clubhouse/, quiz: "clubhouse"): joins "Encore Clubhouse waiting room", never
//    the Newsletter (the box on that page covers Clubhouse news only). Keeps a phone number only with the WhatsApp tick.
//  - The Blueprint page (/blueprint/, quiz: "blueprint"): joins "Encore Blueprint downloads".
// Each Score results group triggers its own result email (set up as an automation in MailerLite).
// Only people who ticked the consent box also go into the "Newsletter" group.
// Needs the MAILERLITE_API_KEY environment variable in Netlify.

import { ITEMS, itemFor } from "../../public/licence/items.mjs";

const API = "https://connect.mailerlite.com/api";
const NEWSLETTER_GROUP = "Newsletter";
const clip = (v, n = 1000) => String(v ?? "").slice(0, n);

// UK numbers without a country code become +44...
function phone(v) {
  const t = clip(v, 30).replace(/\(0\)/, "").replace(/[^\d+]/g, "");
  if (!t) return "";
  if (t.startsWith("+")) return t;
  if (t.startsWith("00")) return "+" + t.slice(2);
  if (t.startsWith("0")) return "+44" + t.slice(1);
  return t.startsWith("44") ? "+" + t : "+44" + t;
}

const QUIZZES = {
  idea: {
    group: "Encore Score results",
    fields: {
      encore_score: "number", encore_band: "text", encore_profile: "text", encore_strongest: "text",
      encore_constraint: "text", encore_action: "text", encore_building: "text", encore_urgency: "text",
      encore_source: "text",
    },
    map: (d) => ({
      encore_score: Number(d.score) || 0,
      encore_band: clip(d.band, 40),
      encore_profile: clip(d.profile, 100),
      encore_strongest: clip(d.strongest, 100),
      encore_constraint: clip(d.constraint, 100),
      encore_action: clip(d.action, 500),
      encore_building: clip(d.building, 300),
      encore_urgency: clip(d.urgency, 40),
      encore_source: clip(d.source, 60),
    }),
  },
  mettle: {
    group: "Encore Mettle Score results",
    fields: {
      mettle_score: "number", mettle_band: "text", mettle_profile: "text", mettle_route: "text",
      mettle_strongest: "text", mettle_constraint: "text", mettle_action: "text", mettle_stage: "text",
      encore_source: "text",
    },
    map: (d) => ({
      mettle_score: Number(d.score) || 0,
      mettle_band: clip(d.band, 40),
      mettle_profile: clip(d.profile, 100),
      mettle_route: clip(d.route, 100),
      mettle_strongest: clip(d.strongest, 100),
      mettle_constraint: clip(d.constraint, 100),
      mettle_action: clip(d.action, 500),
      mettle_stage: clip(d.stage, 120),
      encore_source: clip(d.source, 60),
    }),
  },
  // The Encore Plan (/plan/, sends quiz: "plan").
  plan: {
    group: "Encore Plan results",
    fields: {
      plan_goal: "text", plan_tier: "text", plan_days: "text", plan_revenue_month: "text",
      plan_clients_year: "number", plan_conversations_week: "text", plan_fits: "text", plan_offers: "text",
      encore_source: "text",
    },
    map: (d) => ({
      plan_goal: clip(d.goal, 20),
      plan_tier: clip(d.tier, 20),
      plan_days: clip(d.days, 10),
      plan_revenue_month: clip(d.revenue_month, 20),
      plan_clients_year: Number(d.clients_year) || 0,
      plan_conversations_week: clip(d.conversations_week, 10),
      plan_fits: clip(d.fits, 40),
      plan_offers: clip(d.offers, 300),
      encore_source: clip(d.source, 60),
    }),
  },
  // The Encore Blueprint PDF (/blueprint/, sends quiz: "blueprint").
  blueprint: { group: "Encore Blueprint downloads", fields: { encore_source: "text" }, map: (d) => ({ encore_source: clip(d.source, 60) }) },
  // The Clubhouse waiting list (/clubhouse/, sends quiz: "clubhouse"). "phone" is a built-in MailerLite field.
  clubhouse: {
    group: "Encore Clubhouse waiting room",
    fields: { clubhouse_stage: "text", clubhouse_question: "text", whatsapp_consent: "text", encore_source: "text" },
    map: (d) => {
      const f = { clubhouse_stage: clip(d.stage, 40), clubhouse_question: clip(d.challenge, 1000), encore_source: clip(d.source, 60) };
      if (d.whatsapp_consent === true && phone(d.whatsapp)) {
        f.phone = phone(d.whatsapp);
        f.whatsapp_consent = `yes ${new Date().toISOString().slice(0, 10)}`;
      }
      return f;
    },
  },
  // Programme members accepting the Toolkit Licence (/toolkit, sends quiz: "licence").
  // Never joins the Newsletter. The reply carries the download link, so it isn't in the page source.
  licence: {
    group: "Encore Toolkit Licence accepted",
    fields: { licence_agreed: "text", licence_items: "text", company: "text" },
    map: (d) => ({
      licence_agreed: `v${clip(d.version, 10)} agreed ${new Date().toISOString()} by "${clip(d.full_name, 100)}"` +
        (d.item ? ` for ${itemFor(d.item)}` : ""),
      company: clip(d.company, 120),
    }),
  },
};

// Where the Toolkit download lives (e.g. a Google Drive link). Set TOOLKIT_DOWNLOAD_URL in Netlify
// to change it without a code change; empty means the page tells members Jo will share the link.
// Other items read their own variable, named in public/licence/items.mjs.
const downloadFor = (item) => (ITEMS[item].env ? process.env[ITEMS[item].env] || "" : "");

// Everything a person has accepted the licence for, as a comma list (e.g. "toolkit, doug").
async function licenceItems(email, item, key) {
  let had = "";
  try {
    const found = await ml(`/subscribers/${encodeURIComponent(email)}`, key);
    had = String(found?.data?.fields?.licence_items || "");
  } catch { /* not on the list yet */ }
  const list = had.split(",").map((x) => x.trim()).filter(Boolean);
  if (!list.includes(item)) list.push(item);
  return list.join(", ").slice(0, 1000);
}

const cache = {}; // group ids per quiz, kept while the function stays warm

async function ml(path, key, opts = {}) {
  const res = await fetch(API + path, {
    ...opts,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`MailerLite ${path} ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

async function groupId(name, key) {
  const found = await ml(`/groups?filter[name]=${encodeURIComponent(name)}&limit=50`, key);
  const g = (found.data || []).find((x) => x.name === name);
  if (g) return g.id;
  const made = await ml("/groups", key, { method: "POST", body: JSON.stringify({ name }) });
  return made.data.id;
}

async function setup(quiz, key) {
  if (cache[quiz]) return cache[quiz];
  const cfg = QUIZZES[quiz];
  const existing = await ml("/fields?limit=100", key);
  const have = new Set((existing.data || []).map((f) => f.key));
  for (const [k, type] of Object.entries(cfg.fields)) {
    if (!have.has(k)) {
      await ml("/fields", key, { method: "POST", body: JSON.stringify({ name: k, type }) }).catch(() => {});
    }
  }
  cache[quiz] = { results: await groupId(cfg.group, key), newsletter: await groupId(NEWSLETTER_GROUP, key) };
  return cache[quiz];
}

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const key = process.env.MAILERLITE_API_KEY;
  if (!key) return Response.json({ ok: false, error: "not_configured" }, { status: 503 });

  let d;
  try { d = await req.json(); } catch { return Response.json({ ok: false, error: "bad_json" }, { status: 400 }); }
  if (d.bot) return Response.json({ ok: true }); // honeypot
  const email = String(d.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ ok: false, error: "bad_email" }, { status: 400 });
  const quiz = Object.hasOwn(QUIZZES, d.quiz) ? d.quiz : "idea";

  if (quiz === "licence") {
    if (d.agree !== true || !String(d.full_name || "").trim()) {
      return Response.json({ ok: false, error: "not_agreed" }, { status: 400 });
    }
  }

  if (quiz === "clubhouse" && d.consent !== true) return Response.json({ ok: false, error: "no_consent" }, { status: 400 });

  try {
    const ids = await setup(quiz, key);
    const groups = [ids.results];
    if (quiz !== "licence" && quiz !== "clubhouse" && d.consent === true) groups.push(ids.newsletter);
    const name = quiz === "licence" ? clip(d.full_name, 100) : clip(d.first_name, 100);
    // The old /toolkit page sends no item: that's the weekly toolkit.
    const item = quiz === "licence" ? (d.item ? itemFor(d.item) : "toolkit") : "";
    const fields = { name, ...QUIZZES[quiz].map(d) };
    if (quiz === "licence") fields.licence_items = await licenceItems(email, item, key);
    await ml("/subscribers", key, {
      method: "POST",
      body: JSON.stringify({ email, fields, groups }),
    });
    if (quiz === "licence") return Response.json({ ok: true, item, download: downloadFor(item) });
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, error: "mailerlite_error" }, { status: 502 });
  }
};

export const config = { path: "/api/subscribe" };
