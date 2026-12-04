// Turns the on-screen result into a downloadable A4 PDF that looks like the screen.
// Used by the Encore Scores (Idea at /score, Mettle at /mettle) and The Encore Plan (/plan).
// The page is rendered at desktop width whatever device it's on, and every page gets a footer
// with the website and booking links.
// Pages: if the result marks its sections with data-sheet (cover, two result pages, closing page),
// each section becomes exactly one A4 page, scaled down if needed so it fits, so the PDF is the
// screen, page for page. Without data-sheet, the page is cut into A4 pages at sensible points.
// Links in the report (buttons) stay clickable in the PDF. The closing "Your next step"
// block (Diagnostic and Programme) comes from the page itself, see nextsteps.js.

export const SITE_URL = "https://theencorepartnership.com";
export const SITE_LABEL = "theencorepartnership.com";
export const CALL_URL = "https://calendar.app.google/BFMnsuQPBoSExbSV6";

const W = 1100;            // render width in CSS px (desktop layout)
const SCALE = 1.5;         // canvas pixels per CSS px (keeps iPhones under their canvas limit)
const MM_W = 210, MM_H = 297, FOOT_MM = 13, TOP_MM = 9;
const PX_PER_MM = W / MM_W;
const PAGE_PX = Math.floor((MM_H - FOOT_MM) * PX_PER_MM);          // first page
const NEXT_PX = Math.floor((MM_H - FOOT_MM - TOP_MM) * PX_PER_MM); // later pages have a top margin

// Places it's tidy to start a new page.
const BREAKS = "section, .topbar, .interp p, .pillars, .pair, .action, .routes .route, .callout, .qs li, .flags, .next, .prog, " +
  ".dims-grid, .dim, .grid > *, .cards > *, .teaser ul, .teaser li, .res-grid, .scale, .sect-lede, .eyebrow, .print-foot, .nx-wrap, " +
  ".qcard, .flag, .tiles, .rsec, table.t tr";
// Blocks that should never be split across two pages.
const KEEP = ".nx-wrap, .action, .route, .pair, .pillars, .next, .scorebox, .qs li, .flags, .res-grid, .callout, .qcard, .flag, .tiles";

function loadScript(src) {
  return new Promise((ok, fail) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = () => fail(new Error("Could not load " + src));
    document.head.appendChild(s);
  });
}

export async function downloadPdf({ filename, root = document.body }) {
  await Promise.all([loadScript("/vendor/html2canvas.min.js"), loadScript("/vendor/jspdf.umd.min.js")]);
  if (document.fonts && document.fonts.ready) await document.fonts.ready;

  let breaks = [], links = [], totalH = 0, sheets = [];
  const canvas = await window.html2canvas(root, {
    scale: SCALE, useCORS: true, backgroundColor: "#ffffff", logging: false,
    windowWidth: W, width: W, x: 0, y: 0, scrollX: 0, scrollY: 0,
    onclone: (doc) => {
      const st = doc.createElement("style");
      st.textContent = "*{animation:none!important;transition:none!important}" +
        ".no-print,#proto,form[hidden],.proto{display:none!important}" +
        ".print-foot{display:block!important;margin-top:28px;padding-top:14px;border-top:1px solid #ccc;font-size:12px;color:#555;line-height:1.6}" +
        "html,body{width:" + W + "px!important;overflow:visible!important}";
      doc.head.appendChild(st);
      // The cover fills a whole A4 page, as it fills the screen.
      const cover = doc.querySelector('[data-sheet="cover"]');
      if (cover) cover.style.minHeight = Math.max(0, PAGE_PX - Math.round(cover.getBoundingClientRect().top - doc.body.getBoundingClientRect().top)) + "px";
      const body = doc.body, top0 = body.getBoundingClientRect().top;
      totalH = Math.ceil(body.scrollHeight);
      breaks = [...new Set([...body.querySelectorAll(BREAKS)]
        .filter((el) => el.offsetParent !== null)
        .map((el) => Math.round(el.getBoundingClientRect().top - top0)))]
        .filter((y) => y > 0).sort((a, b) => a - b);
      const keep = [...body.querySelectorAll(KEEP)].map((el) => { const r = el.getBoundingClientRect(); return [r.top - top0, r.bottom - top0]; });
      breaks = breaks.filter((y) => !keep.some(([a, b]) => y > a + 1 && y < b - 1));
      // A heading label (eyebrow) should start the page with its heading: drop breaks just below an eyebrow.
      const eyebrowBottoms = [...body.querySelectorAll(".eyebrow")].map((el) => el.getBoundingClientRect().bottom - top0);
      breaks = breaks.filter((y) => !eyebrowBottoms.some((b) => y >= b - 2 && y - b < 40));
      const bodyBg = doc.defaultView.getComputedStyle(body).backgroundColor;
      const sh = [...body.querySelectorAll("[data-sheet]")].filter((el) => el.offsetParent !== null);
      const win = doc.defaultView, clear = (c) => !c || c === "rgba(0, 0, 0, 0)" || c === "transparent";
      // The colour behind a section: its own, or the nearest ancestor's (a section inside a white panel is white).
      const bgOf = (el) => { for (let n = el; n && n !== doc.documentElement; n = n.parentElement) { const c = win.getComputedStyle(n).backgroundColor; if (!clear(c)) return c; } return bodyBg; };
      const top = (el) => el.getBoundingClientRect().top;
      sheets = sh.map((el, i) => {
        const r = el.getBoundingClientRect();
        // The first section inside a panel starts its page at the panel's rounded top, as on screen.
        const own = el.closest(".panel"), prev = sh[i - 1];
        let t = r.top;
        if (own && own !== el && top(own) < r.top && (!prev || !own.contains(prev))) t = top(own);
        // A page ends where the panel holding the next section starts, so a panel's rounded
        // top never shows as a strip at the foot of the page before it.
        const nxt = sh[i + 1], box = nxt && (nxt.closest(".panel") || nxt);
        const bt = box ? top(box) : Infinity;
        const end = bt > r.top ? Math.min(r.bottom, bt) : r.bottom; // same panel: no change
        return { top: i === 0 ? 0 : Math.round(t - top0), bottom: Math.round(end - top0), bg: bgOf(el) };
      });
      // A section ends where the next one starts (panels overlap a little for their rounded tops).
      sheets.forEach((x, i) => { if (sheets[i + 1]) x.bottom = Math.min(x.bottom, sheets[i + 1].top); });
      links = [...body.querySelectorAll("a[href]")].filter((a) => a.offsetParent !== null).map((a) => {
        const r = a.getBoundingClientRect();
        return { url: a.href, x: r.left, y: r.top - top0, w: r.width, h: r.height };
      }).filter((l) => /^https?:|^mailto:/.test(l.url) && l.w > 0);
    },
  });

  const H = Math.min(totalH || canvas.height / SCALE, canvas.height / SCALE);
  if (sheets.length) return saveSheets({ canvas, sheets, links, filename });
  // Work out where each page starts.
  const starts = [0];
  const room = () => (starts.length === 1 ? PAGE_PX : NEXT_PX);
  while (starts[starts.length - 1] + room() < H) {
    const s = starts[starts.length - 1], limit = s + room();
    const ok = breaks.filter((y) => y > s + room() * 0.25 && y <= limit);
    starts.push(ok.length ? ok[ok.length - 1] : limit);
  }

  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const slice = document.createElement("canvas");
  starts.forEach((s, i) => {
    const e = i + 1 < starts.length ? starts[i + 1] : H;
    const hPx = Math.max(1, Math.round((e - s) * SCALE));
    slice.width = canvas.width; slice.height = hPx;
    const ctx = slice.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, slice.width, slice.height);
    ctx.drawImage(canvas, 0, Math.round(s * SCALE), canvas.width, hPx, 0, 0, canvas.width, hPx);
    const top = i > 0 ? TOP_MM : 0;
    if (i > 0) {
      pdf.addPage();
      // Fill the top margin with the colour the page's content starts on.
      const [r, g, b] = ctx.getImageData(4, 0, 1, 1).data;
      pdf.setFillColor(r, g, b); pdf.rect(0, 0, MM_W, top + 0.5, "F");
    }
    pdf.addImage(slice.toDataURL("image/jpeg", 0.9), "JPEG", 0, top, MM_W, (e - s) / PX_PER_MM);

    links.filter((l) => l.y >= s && l.y + l.h <= e).forEach((l) => {
      pdf.link(l.x / PX_PER_MM, top + (l.y - s) / PX_PER_MM, l.w / PX_PER_MM, l.h / PX_PER_MM, { url: l.url });
    });

    // Footer on every page: website, booking link, page number.
    const fy = MM_H - FOOT_MM;
    pdf.setFillColor(0, 0, 0); pdf.rect(0, fy, MM_W, FOOT_MM, "F");
    pdf.setFillColor(221, 29, 19); pdf.rect(0, fy, MM_W, 0.8, "F");
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(9); pdf.setTextColor(255, 255, 255);
    pdf.textWithLink(SITE_LABEL, 12, fy + 8, { url: SITE_URL });
    pdf.setFont("helvetica", "normal"); pdf.setTextColor(226, 217, 204);
    const book = "Book a free half hour with Jo  >";
    const bw = pdf.getTextWidth(book);
    pdf.textWithLink(book, (MM_W - bw) / 2, fy + 8, { url: CALL_URL });
    pdf.setTextColor(170, 166, 160);
    const pg = `${i + 1} / ${starts.length}`;
    pdf.text(pg, MM_W - 12 - pdf.getTextWidth(pg), fy + 8);
  });

  pdf.setProperties({ title: filename.replace(/\.pdf$/, ""), author: "The Encore Partnership", creator: SITE_LABEL });
  pdf.save(filename.endsWith(".pdf") ? filename : filename + ".pdf");
}

const rgb = (c) => (String(c).match(/\d+(\.\d+)?/g) || [255, 255, 255]).slice(0, 3).map(Number);

function footer(pdf, i, n) {
  const fy = MM_H - FOOT_MM;
  pdf.setFillColor(0, 0, 0); pdf.rect(0, fy, MM_W, FOOT_MM, "F");
  pdf.setFillColor(221, 29, 19); pdf.rect(0, fy, MM_W, 0.8, "F");
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(9); pdf.setTextColor(255, 255, 255);
  pdf.textWithLink(SITE_LABEL, 12, fy + 8, { url: SITE_URL });
  pdf.setFont("helvetica", "normal"); pdf.setTextColor(226, 217, 204);
  const book = "Book a free half hour with Jo  >";
  pdf.textWithLink(book, (MM_W - pdf.getTextWidth(book)) / 2, fy + 8, { url: CALL_URL });
  pdf.setTextColor(170, 166, 160);
  const pg = `${i + 1} / ${n}`;
  pdf.text(pg, MM_W - 12 - pdf.getTextWidth(pg), fy + 8);
}

// One A4 page per data-sheet section: scaled down (never up) to fit, centred, on the section's own colour.
function saveSheets({ canvas, sheets, links, filename }) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
  const room = MM_H - FOOT_MM, slice = document.createElement("canvas");
  sheets.forEach((sh, i) => {
    const s = sh.top, e = Math.min(sh.bottom, canvas.height / SCALE);
    const hPx = Math.max(1, Math.round((e - s) * SCALE));
    slice.width = canvas.width; slice.height = hPx;
    const ctx = slice.getContext("2d");
    ctx.drawImage(canvas, 0, Math.round(s * SCALE), canvas.width, hPx, 0, 0, canvas.width, hPx);
    const hMm = (e - s) / PX_PER_MM, k = Math.min(1, room / hMm), w = MM_W * k, x = (MM_W - w) / 2;
    if (i > 0) pdf.addPage();
    const [r, g, b] = rgb(sh.bg);
    pdf.setFillColor(r, g, b); pdf.rect(0, 0, MM_W, room + 0.5, "F");
    pdf.addImage(slice.toDataURL("image/jpeg", 0.9), "JPEG", x, 0, w, hMm * k);
    links.filter((l) => l.y >= s && l.y + l.h <= e).forEach((l) => {
      pdf.link(x + (l.x / PX_PER_MM) * k, ((l.y - s) / PX_PER_MM) * k, (l.w / PX_PER_MM) * k, (l.h / PX_PER_MM) * k, { url: l.url });
    });
    footer(pdf, i, sheets.length);
  });
  pdf.setProperties({ title: filename.replace(/\.pdf$/, ""), author: "The Encore Partnership", creator: SITE_LABEL });
  pdf.save(filename.endsWith(".pdf") ? filename : filename + ".pdf");
}

// Wires a button: shows progress, falls back to the print dialog if anything fails.
export function wirePdfButton(btn, getFilename) {
  if (!btn) return;
  const label = btn.textContent;
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = "Preparing your PDF…";
    try { await downloadPdf({ filename: getFilename() }); }
    catch (e) { console.error(e); window.print(); }
    finally { btn.disabled = false; btn.textContent = label; }
  };
}
