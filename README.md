# The Encore Diagnostic™

Home of the three free tools in the Encore set, and the paid **Encore Diagnostic™** (£397), which produces **The Encore Verdict** report. Served at `diagnostic.theencorepartnership.com`.

## The free set
Three questions before you commit:

| Tool | Address | The question it answers |
|---|---|---|
| **The Encore Score™: Mettle** | `/mettle` | Are you fit for this? |
| **The Encore Score™: Idea** | `/score` | Is the idea fit for this? |
| **The Encore Plan** | `/plan/` | Will it suit the life you want? |

Each result is the same shape: four pages (a cover, two result pages and a closing page with *Two ways to go further* and *Complete the set*, which links to the other two tools). The PDF download is the screen, page for page. Add `?src=<channel>` to any shared link to record where people came from (for example `?src=linkedin`).
The free Encore Blueprint (a fill-in PDF) sits alongside the set but isn't hosted here.

## Pages
- `/` (`public/index.html`): **The Encore Diagnostic™** sales page (£397). Link to this from the main website. Paste the Stripe Payment Link into `CHECKOUT_URL` at the bottom of the file.
- `/start` (`public/start/index.html`): the live paid diagnostic (premium v3), locked to buyers and Programme members (see **Who can use the paid parts** below). Stripe redirects here after payment. Welcome screen, twelve sections in human wording (`engine/questions.mjs`), a live numbers calculator (`engine/economics.mjs`), an evidence log, and business-model fit (`engine/models.mjs`). Progress saves in the browser. On submit it scores everything and sends it to Netlify Forms (form `encore-diagnostic`) for Jo to produce the Encore Verdict within 24 hours. The original v1 page is in git history; `engine/questions_v1.mjs` is kept for its reverse-scoring test.
- `/preview/start/` redirects to `/start/` (the v3 review address before launch).
- `/score` (`public/score/index.html`): the free **Encore Score™** landing page, for sharing from socials, webinars and emails. Not linked from the main site. Add `?src=webinar` (or any `utm_source`) to a shared link to record where leads came from. Answers are scored in the browser.
- Leads are captured with Netlify Forms (form name `encore-score`): name, email, consent, plan, urgency, score, band, profile, strongest area, constraint, dimension scores and raw answers. View them in Netlify under **Forms**.
- Add `#preview` to the Encore Score URL to show buttons that jump to sample results for the five test personas (David A–E).

- `netlify/functions/subscribe.mjs` (`/api/subscribe`): adds each respondent to MailerLite. Everyone joins the **Encore Score results** group (which triggers the result email); people who tick the consent box also join **Newsletter**. Groups and custom fields (`encore_score`, `encore_band`, `encore_profile`, `encore_strongest`, `encore_constraint`, `encore_action`, `encore_building`, `encore_urgency`) are created automatically on first use.
- `/mettle` (`public/mettle/index.html`): the free **Encore Score: Mettle**, the partner to the Idea Score. The Idea Score tests the idea; Mettle tests the person: aptitude (self-direction, comfort with uncertainty), ability (selling yourself, commercial range, reach) and tenacity (bounce-back, staying power). 20 questions: one context question, 14 statements (three reverse-scored) and five scenario questions. Gives a 0 to 100 Mettle score with five bands, one of 11 named profiles, pillar and dimension scores, strongest area and what to work on first, a "Do this week" action, five routes ranked (own business, fractional or portfolio, partnering up, interim, salary plus something of your own) with a test for the top two, two challenge questions, flags where answers contradict each other, PDF download, and a close to the Idea Score and a free call. Scoring lives in `public/engine/mettle.mjs` (tested in `test/mettle.test.mjs`). `#preview` shows David A to E samples. `?src=` works the same as on `/score`.
- Mettle leads: Netlify Forms (form name `encore-mettle`) and MailerLite via `/api/subscribe` with `quiz: "mettle"`: everyone joins **Encore Mettle Score results**, consenters also join **Newsletter**. Fields `mettle_score`, `mettle_band`, `mettle_profile`, `mettle_route`, `mettle_strongest`, `mettle_constraint`, `mettle_action`, `mettle_stage` (and the shared `encore_source`) are created on first use. The result email is a MailerLite automation triggered by joining that group: set it up in MailerLite.
- To show the Next Move webinar in the Mettle close, set `WEBINAR_URL` near the top of the script in `public/mettle/index.html`.
- `/plan/` (`public/plan/index.html`): the free **Encore Plan**, the third tool in the set. It works back from the income someone wants (minimum, happy and stretch), the days and weeks they want to work and their offers, to the clients, sales conversations, marketing activity and time it takes, laid out as a 12-month plan in four 90-day sections. Questions cover income and running costs, the working week and fixed commitments, offers and prices, paid work already lined up, starting network, sales cycle and conversion rates, comfort with selling, quiet months, things they won't do, and time and budget for finding clients. The result has the four headline figures, the climb to full pace month by month, reality checks (for example capacity, one big client, too little repeat income), the three versions side by side and everything the plan is built on. *What if?* stays on screen as a live tool and isn't part of the PDF. "See a sample plan" loads a worked example (David). Calculations live in `public/engine/plan.mjs` (pure functions, tested in `test/plan.test.mjs`).
- Plan leads: like the Scores, the Plan asks for first name and email (plus the optional newsletter tick) after the last step and before showing the plan. "See a sample plan" skips this. Details go to Netlify Forms (form `encore-plan`) and to MailerLite via `/api/subscribe` with `quiz: "plan"`: everyone joins **Encore Plan results**, consenters also join **Newsletter**. Fields `plan_goal`, `plan_tier`, `plan_days`, `plan_revenue_month`, `plan_clients_year`, `plan_conversations_week`, `plan_fits`, `plan_offers` (and `encore_source`) are created on first use. The result email is a MailerLite automation triggered by joining that group: set it up in MailerLite. `?src=` works the same as on the Scores.
- `/free/` (`public/free/index.html`): a landing page for all three free tools, passing `?src=` on to each (default `free-page`).
- Single-tool landing pages, for sharing one tool at a time without showing the other two: `/free/mettle/`, `/free/idea/` and `/free/plan/`. Same look as `/free/`, each with its own photo, what you get, and a button to the tool. They pass `?src=` on (defaults `mettle-page`, `idea-page`, `plan-page`). The Idea page's photo is `public/assets/seats.jpg`, the same picture the Idea Score uses.
- PDF results (all three free tools): the download button builds a real A4 PDF in the browser (`public/engine/pdf.mjs`, using jsPDF and html2canvas hosted in `public/vendor/`, MIT). It renders the result at desktop width on any device and keeps buttons clickable. Each result marks its four sections with `data-sheet` (`cover`, `results-1`, `results-2`, `closing`), and each section becomes exactly one A4 page, scaled down only if needed to fit, so the PDF matches the screen. The closing page is the shared block from `public/engine/nextsteps.js`: *Two ways to go further* (Diagnostic and Programme) and *Complete the set* (pass `current: "mettle"`, `"idea"` or `"plan"` and it shows the other two). theencorepartnership.com and the booking link go in a footer on every page. If anything fails it falls back to the print dialog. Pages without `data-sheet` still work: they're cut into A4 pages between blocks.
- Requires the `MAILERLITE_API_KEY` environment variable in Netlify. Without it, Netlify Forms still captures every lead.

## Who can use the paid parts
The lists live in MailerLite, so they're managed there, not in code:
- **Encore Diagnostic buyers**: people who paid for the Diagnostic. Buyers are added automatically when they arrive from Stripe; you can also add someone by hand.
- **Encore Programme delegates · Cohort N**: one group per cohort. Any group whose name starts with "Encore Programme delegates" counts. Add each cohort's emails before their first session.

`/start/` (the Diagnostic) opens for buyers and delegates. Someone arriving from the Stripe payment link with `?session_id=…` is checked with Stripe and let straight in; anyone else enters their email, which `/api/access` (`netlify/functions/access.mjs`) checks against the two lists. The route (stripe, buyer or delegate, with the email) is sent with the answers so Jo can see how each person got in. Demo mode skips the lock. It's a check in the browser, not a hard security wall: the questions are public, and what's protected is Jo writing a Verdict, which she only does for submissions she recognises.

`/toolkit/` (the Toolkit Licence) only accepts delegates, then lists each toolkit as its own download.

Settings in Netlify:
- `MAILERLITE_API_KEY` (already set).
- `STRIPE_SECRET_KEY`: a restricted Stripe key that can read Checkout Sessions. Without it, buyers can still get in by email once they're in the buyers group.
- `TOOLKIT_DOWNLOADS`: one toolkit per line, or all on one line separated by `;`, each as `Label | link`, for example `Week 1: Rediscover Your Value | https://drive.google.com/...`. Never put these links in the code (this repository is public). `TOOLKIT_DOWNLOAD_URL` (one link) still works if `TOOLKIT_DOWNLOADS` is empty.
- In Stripe, set the Diagnostic payment link's after-payment page to `https://diagnostic.theencorepartnership.com/start/?session_id={CHECKOUT_SESSION_ID}`.
The shared checks are in `netlify/lib/members.mjs`.

## Code and tests
- `public/engine/`: the paid Encore Diagnostic scoring engine, a direct port of the calibrated test harness (v2): 43 scored questions, eight weighted dimensions, gates G1–G7, patterns X01–X12 and the verdict precedence. Public verdict language uses "Ready to Implement" in place of "Proceed".
- `test/`: run `npm test`. Checks every calibration persona (David A–E, Edge A–B) against its expected verdict, plus reverse scoring, urgency and question-level gates; the Mettle scoring; the Plan's sums (revenue, ramp, offers, quarters, flags, tiers); the subscribe function; the access checks (Stripe sessions, buyers, delegates, refusals) and the toolkit membership check; and that the inline scripts on every page (score, mettle, start, free, toolkit, plan) parse.

## Coming next
- Stripe checkout for the £397 diagnostic (with webinar promotion code)
- Paid diagnostic questions, scoring engine (from the calibrated test harness) and The Encore Verdict PDF
- Self-hosted brand fonts (Apéritif Serif, Neue Swiss, IBM Plex Mono)

## Hosting
Netlify. Publish directory: `public` (set in `netlify.toml`).

## Demo mode (for showing the diagnostic to people)

Open `https://diagnostic.theencorepartnership.com/start/?demo=encore-show-jo`. A dark bar appears at the bottom of the page: nothing is required, you can jump to any section, "Fill sample answers" loads a worked example, and the last step shows what Jo would receive instead of submitting. Nothing is sent to Netlify Forms. Demo answers are stored separately from real ones, and demo mode lasts until "Exit demo" or the tab is closed. To change the code, edit `DEMO_CODE` in `public/start/index.html`. It hides the bar from ordinary visitors; it isn't a security control, as there's nothing private behind it.
