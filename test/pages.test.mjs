import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Catch syntax errors in the browser scripts that the other tests don't load.
test("nextsteps.js parses and builds the block", () => {
  const src = readFileSync(new URL("../public/engine/nextsteps.js", import.meta.url), "utf8");
  const ctx = { window: {}, document: { createElement: () => ({}), head: { appendChild() {} } } };
  vm.runInNewContext(src, ctx);
  const html = ctx.window.EncoreNext.html({ diagUrl: "/?src=x" });
  assert.ok(html.includes("Get my full diagnostic") && html.includes("Book a free half hour"));
  for (const current of ["mettle", "idea", "plan"]) {
    const end = ctx.window.EncoreNext.html({ current }).split("nx-end")[1];
    assert.ok(end.includes("Book my 30-minute call") && end.includes(`diagnostic.theencorepartnership.com/clubhouse/?src=${current}-report`), current);
  }
});

test("inline scripts on every page parse", () => {
  for (const page of ["score", "mettle", "start", "free", "blueprint", "clubhouse", "toolkit", "plan", "licence"]) {
    const html = readFileSync(new URL(`../public/${page}/index.html`, import.meta.url), "utf8");
    const scripts = [...html.matchAll(/<script(?![^>]*src=)([^>]*)>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length > 0, page);
    for (const [, attrs, code] of scripts) {
      if (attrs.includes("module")) {
        // strip import lines so it parses as a plain script
        new vm.Script(code.replace(/^import .*$/gm, ""));
      } else new vm.Script(code);
    }
  }
});

test("Blueprint page: consent box starts unticked and the form is detected by Netlify", () => {
  for (const [page, name] of [["blueprint", "encore-blueprint"]]) {
    const html = readFileSync(new URL(`../public/${page}/index.html`, import.meta.url), "utf8");
    assert.match(html, new RegExp(`<form[^>]*name="${name}"[^>]*data-netlify="true"`));
    const box = html.match(/<input type="checkbox" name="consent"[^>]*>/)[0];
    assert.ok(!/checked/.test(box), page);
  }
});

test("/free/ links to all three tools and asks for no email itself", () => {
  const html = readFileSync(new URL("../public/free/index.html", import.meta.url), "utf8");
  for (const t of ["/mettle/", "/score/", "/plan/"]) assert.ok(html.includes(`data-score="${t}"`), t);
  assert.ok(!html.includes("<form"));
});

test("Clubhouse page: boxes start unticked, Netlify sees the form, no old dates or addresses", () => {
  const html = readFileSync(new URL("../public/clubhouse/index.html", import.meta.url), "utf8");
  assert.match(html, /<form[^>]*name="encore-clubhouse"[^>]*data-netlify="true"/);
  for (const b of html.match(/<input type="checkbox"[^>]*>/g)) assert.ok(!/checked/.test(b));
  assert.ok(!/December|clubhouse-join|assets\//.test(html));
});

test("Licence page: Netlify sees its log form, and the licence text matches the 7-day guarantee", () => {
  for (const page of ["licence", "toolkit"]) {
    const html = readFileSync(new URL(`../public/${page}/index.html`, import.meta.url), "utf8");
    assert.ok(html.includes("7-day money-back guarantee") && !html.includes("15-day"), page);
  }
  const html = readFileSync(new URL("../public/licence/index.html", import.meta.url), "utf8");
  assert.match(html, /<form[^>]*name="encore-licence"[^>]*data-netlify="true"/);
});
