// The sign-up form on the Blueprint page (/blueprint/). Plain script: window.EncoreLead.
(function () {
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
      btn.disabled = false;
      opts.onDone(lead);
    });
  }
  window.EncoreLead = { source: source, wire: wire };
})();
