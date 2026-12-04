// Opens The Encore Diagnostic (/start/) for the people allowed to take it:
//  - buyers arriving from Stripe (the payment link sends them to /start/?session_id={CHECKOUT_SESSION_ID});
//    they're added to the "Encore Diagnostic buyers" group so their email works on later visits;
//  - anyone in "Encore Diagnostic buyers" (Jo can add people by hand too);
//  - Programme members: anyone in a group whose name starts with "Encore Programme delegates".
// POST { email, session_id? } → { ok: true, route: "stripe" | "buyer" | "delegate", email } or { ok: false, error }.
// See netlify/lib/members.mjs for the lists and the settings this needs.

import { cleanEmail, validEmail, groupsFor, routeFromGroups, paidSessionEmail, addBuyer } from "../lib/members.mjs";

export default async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const key = process.env.MAILERLITE_API_KEY;
  if (!key) return Response.json({ ok: false, error: "not_configured" }, { status: 503 });
  let d;
  try { d = await req.json(); } catch { return Response.json({ ok: false, error: "bad_json" }, { status: 400 }); }

  try {
    // 1. Straight from Stripe: a paid session is enough on its own.
    if (d.session_id) {
      const paid = await paidSessionEmail(d.session_id, process.env.STRIPE_SECRET_KEY);
      if (paid) {
        await addBuyer(paid, key).catch((e) => console.error(e));
        return Response.json({ ok: true, route: "stripe", email: paid });
      }
    }
    // 2. Otherwise, by email.
    const email = cleanEmail(d.email);
    if (!validEmail(email)) return Response.json({ ok: false, error: d.session_id ? "session_not_paid" : "bad_email" }, { status: 400 });
    const route = routeFromGroups(await groupsFor(email, key));
    if (route) return Response.json({ ok: true, route, email });
    return Response.json({ ok: false, error: "not_found" }, { status: 403 });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, error: "check_failed" }, { status: 502 });
  }
};

export const config = { path: "/api/access" };
