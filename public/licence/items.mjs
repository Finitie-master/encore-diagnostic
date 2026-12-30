// What can be shared through the licence page (/licence/?for=<slug>).
// One entry per thing. Used by the page (what it says) and by /api/subscribe (which slugs are allowed,
// and which Netlify environment variable holds the download link).
//
// To share something new:
//   1. Add an entry below (copy "doug" and change the words).
//   2. Optional: set the entry's `env` variable in Netlify to the download link (for a Google Drive file,
//      https://drive.google.com/uc?export=download&id=<file id>, with the file shared "anyone with the link").
//      Leave it unset and the page says Jo will share access instead.
//   3. Send people to diagnostic.theencorepartnership.com/licence/?for=<slug>
// Download links never go in this file: anyone can read it.
// Words: plain text only. In `heading`, the part between *stars* shows in red italics.

export const LICENCE_VERSION = "1.0";

export const ITEMS = {
  // Used when the link has no ?for=, or an unknown one.
  general: {
    eyebrow: "The Encore Programme™ · AI Advantage Toolkit™",
    heading: "Before we share it, *one quick tick.*",
    intro: "Jo is about to share something from your AI Advantage Toolkit. It's yours to use in your business and keep. Please read and accept the Toolkit Licence first. It takes a minute.",
    button: "Agree and continue",
    env: "",
    ready: "Your agreement is saved.",
    noDownload: "Your agreement is saved. Reply to Jo's email with \"Done\" and she'll share access with you.",
    downloadLabel: "",
    next: null,
  },

  // The weekly Programme toolkit. Same download link as /toolkit/ (TOOLKIT_DOWNLOAD_URL).
  toolkit: {
    eyebrow: "The Encore Programme™ · AI Advantage Toolkit™",
    heading: "Your toolkit. *Yours to keep.*",
    intro: "Everything in it is built to help you run your own business, and it stays yours after the twelve weeks. Please read and accept the Toolkit Licence first. It takes a minute, and then your download appears right here.",
    button: "Agree and get my toolkit",
    env: "TOOLKIT_DOWNLOAD_URL",
    ready: "Your agreement is saved. Here's your toolkit.",
    noDownload: "Your agreement is saved. Jo will share the download link with you in the session chat.",
    downloadLabel: "Download your toolkit",
    next: null,
  },

  // Doug, the Drive Organiser skill.
  doug: {
    eyebrow: "AI Advantage Toolkit™ · Doug, your Drive Organiser",
    heading: "Meet Doug. *Your Drive, sorted.*",
    intro: "Doug plans a tidy set of Google Drive folders for your business, builds them when you say yes, and keeps your files where they belong. He never deletes anything. Please read and accept the Toolkit Licence first. It takes a minute.",
    button: "Agree and get Doug",
    env: "LICENCE_DOWNLOAD_DOUG",
    ready: "Your agreement is saved. Download Doug, then open the set-up guide and start at Step 1.",
    noDownload: "Your agreement is saved. Reply to Jo's email with \"Done\" and she'll share Doug's file with you. Then open the set-up guide and start at Step 1.",
    downloadLabel: "Download Doug",
    next: { label: "Open the set-up guide", url: "https://claude.ai/artifact/CRjhEsntb8PCBnJLo8H312" },
  },
};

export function itemFor(slug) {
  const s = String(slug || "").toLowerCase();
  return Object.hasOwn(ITEMS, s) ? s : "general";
}
