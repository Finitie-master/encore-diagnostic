// One sign-up for the free tools (/free/) and the Blueprint (/blueprint/).
// Remembers the person's first name and email on their own device for 30 days, so the Scores can go
// straight to the result without asking again. Plain script: window.EncoreLead.
(function () {
  var KEY = "encore-lead-v1", DAYS = 30;
  function get() {
    try {
      var l = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!l || !l.email || !l.name || Date.now() - l.at > DAYS * 864e5) return null;
      return l;
    } catch (e) { return null; }
  }
  function save(l) { try { localStorage.setItem(KEY, JSON.stringify({ name: l.name, email: l.email, consent: !!l.consent, at: Date.now() })); } catch (e) {} }
  function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function source(fallback) {
    try {
      var q = new URLSearchParams(location.search), s = q.get("src") || q.get("utm_source");
      if (s) return s.replace(/[^\w-]/g, "").slice(0, 40) || fallback;
    } catch (e) {}
    return fallback;
  }
  // opts: { quiz, formName, src, onDone(lead) }. Sends the details to MailerLite (/api/subscribe) and keeps
  // a backup in Netlify Forms, then opens the page even if either is slow or down.
  function wire(form, opts) {
    var err = form.querySelector(".err"), btn = form.querySelector("button[type=submit]");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.elements.first_name.value.trim(), email = form.elements.email.value.trim();
      err.textContent = "";
      if (!name) { err.textContent = "Please add your first name."; form.elements.first_name.focus(); return; }
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { err.textContent = "Please enter a valid email address, for example jo@example.com."; form.elements.email.focus(); return; }
      var lead = { name: name, email: email, consent: form.elements.consent.checked };
      var bot = form.elements["bot-field"].value;
      btn.disabled = true;
      var backup = { "form-name": opts.formName, "bot-field": bot, first_name: name, email: email, consent: lead.consent ? "yes" : "no", source: opts.src };
      fetch("/", { method: "POST", keepalive: true, headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(backup).toString() }).catch(function () {});
      fetch("/api/subscribe", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quiz: opts.quiz, first_name: name, email: email, consent: lead.consent, source: opts.src, bot: bot }) }).catch(function () {});
      save(lead);
      btn.disabled = false;
      opts.onDone(lead);
    });
  }
  window.EncoreLead = { get: get, save: save, clear: clear, source: source, wire: wire };
})();
