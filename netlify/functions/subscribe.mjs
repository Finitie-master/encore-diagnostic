// Adds people to MailerLite from the free set and the Toolkit Licence page:
//  - The Encore Score: Idea (/score, the default when no "quiz" is sent): joins "Encore Score results".
//  - The Encore Score: Mettle (/mettle, sends quiz: "mettle"): joins "Encore Mettle Score results".
//  - The Encore Plan (/plan/, sends quiz: "plan"): joins "Encore Plan results".
//  - The Toolkit Licence (/toolkit, sends quiz: "licence"): only for Programme members (an email in a
//    MailerLite group whose name starts with "Encore Programme delegates"). Joins "Encore Toolkit
//    Licence accepted" and returns the toolkit downloads. Records version, time and typed name in licence_agreed.
// Each results group triggers its own result email (set up as an automation in MailerLite).
// Only people who ticked the consent box also go into the "Newsletter" group.
// Needs the MAILERLITE_API_KEY environment variable in Netlify.

import { groupsFor, isDelegateGroup } from "../lib/members.mjs";

const API = "https://connect.mailerlite.com/api";
const NEWSLETTER_GROUP = "Newsletter";
const clip = (v, n = 1000) => String(v ?? "").slice(0, n);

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
  plan: {
    group: "Encore Plan results",
    fields: {
      plan_goal: "number", plan_tier: "text", plan_days: "text", plan_revenue_month: "number",
      plan_clients_year: "number", plan_conversations_week: "text", plan_fits: "text", plan_offers: "text",
      encore_source: "text",
    },
    map: (d) => ({
      plan_goal: Number(d.goal) || 0,
      plan_tier: clip(d.tier, 20),
      plan_days: clip(d.days, 10),
      plan_revenue_month: Number(d.revenue_month) || 0,
      plan_clients_year: Number(d.clients_year) || 0,
      plan_conversations_week: clip(d.conversations_week, 10),
      plan_fits: clip(d.fits, 10),
      plan_offers: clip(d.offers, 300),
      encore_source: clip(d.source, 60),
    }),
  },
  // Programme members accepting the Toolkit Licence (/toolkit, sends quiz: "licence").
  // Never joins the Newsletter. The reply carries the download link, so it isn't in the page source.
  licence: {
    group: "Encore Toolkit Licence accepted",
    fields: { licence_agreed: "text", company: "text" },
    map: (d) => ({
      licence_agreed: `v${clip(d.version, 10)} agreed ${new Date().toISOString()} by "${clip(d.full_name, 100)}"`,
      company: clip(d.company, 120),
    }),
  },
};

// Where the toolkits live. Set in Netlify, never in this public code:
//  - TOOLKIT_DOWNLOADS: one toolkit per line (or separated by ";"), "Label | link", for example
//      Week 1: Rediscover Your Value | https://drive.google.com/...
//      Week 2: Reposition Your Expertise | https://drive.google.com/...
//  - TOOLKIT_DOWNLOAD_URL: the older single link, still used if TOOLKIT_DOWNLOADS is empty.
// Empty both, and the page tells members Jo will share the link.
export function toolkitDownloads(env = process.env) {
  const list = String(env.TOOLKIT_DOWNLOADS || "").split(/\r?\n|;/).map((line) => {
    const i = line.lastIndexOf("|");
    if (i < 0) return null;
    const label = line.slice(0, i).trim(), url = line.slice(i + 1).trim();
    return label && /^https:\/\//.test(url) ? { label, url } : null;
  }).filter(Boolean);
  if (list.length) return list;
  return env.TOOLKIT_DOWNLOAD_URL ? [{ label: "Your toolkit", url: env.TOOLKIT_DOWNLOAD_URL }] : [];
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
  const quiz = ["mettle", "plan", "licence"].includes(d.quiz) ? d.quiz : "idea";

  if (quiz === "licence") {
    if (d.agree !== true || !String(d.full_name || "").trim()) {
      return Response.json({ ok: false, error: "not_agreed" }, { status: 400 });
    }
    // Only Programme members can accept the licence and download.
    try {
      if (!(await groupsFor(email, key)).some(isDelegateGroup)) return Response.json({ ok: false, error: "not_member" }, { status: 403 });
    } catch (e) {
      console.error(e);
      return Response.json({ ok: false, error: "mailerlite_error" }, { status: 502 });
    }
  }

  try {
    const ids = await setup(quiz, key);
    const groups = [ids.results];
    if (quiz !== "licence" && d.consent === true) groups.push(ids.newsletter);
    const name = quiz === "licence" ? clip(d.full_name, 100) : clip(d.first_name, 100);
    await ml("/subscribers", key, {
      method: "POST",
      body: JSON.stringify({ email, fields: { name, ...QUIZZES[quiz].map(d) }, groups }),
    });
    if (quiz === "licence") {
      const downloads = toolkitDownloads();
      return Response.json({ ok: true, downloads, download: downloads.length === 1 ? downloads[0].url : "" });
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, error: "mailerlite_error" }, { status: 502 });
  }
};

export const config = { path: "/api/subscribe" };
