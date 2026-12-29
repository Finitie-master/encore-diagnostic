// "Your next step" block shared by the free set (Mettle, Idea and The Encore Plan), on screen and in the PDF.
// Two options: The Encore Diagnostic (£397, buy) and The Encore Programme (book a call, or read about it).
// Then "Complete the set": the other two free tools, so every result points to the rest of the set.
// Last, a closing box: a 30-minute call about a place on the Programme, and the Clubhouse sign-up.
// Plain script (not a module) so the Idea Score's classic script can use it: window.EncoreNext.html({...}).
(function () {
  var CALL_URL = "https://calendar.app.google/BFMnsuQPBoSExbSV6";
  // The free community's sign-up page (waiting list until it opens in January).
  var CLUB_URL = "https://diagnostic.theencorepartnership.com/clubhouse/";
  // Change this to the Programme page on the website once there is one.
  var PROGRAMME_URL = "https://theencorepartnership.com";

  var css = "" +
    ".nx{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:3px;margin-top:36px;background:var(--line);border:1px solid var(--line)}" +
    ".nx>div{background:var(--paper);padding:30px 30px 32px;display:flex;flex-direction:column}" +
    ".nx .price-tag{font-family:var(--f-display);font-size:44px;line-height:1;margin:14px 0 4px}" +
    ".nx h3{font-family:var(--f-display);font-weight:400;font-size:34px;line-height:1.05;margin:10px 0 10px}" +
    ".nx p{margin:0 0 14px;font-size:16px;color:var(--char)}" +
    ".nx ul{list-style:none;padding:0;margin:4px 0 18px;display:grid;gap:9px}" +
    ".nx li{display:grid;grid-template-columns:18px minmax(0,1fr);gap:10px;font-size:15px;color:var(--char)}" +
    ".nx li::before{content:'';width:8px;height:8px;background:var(--red);margin-top:7px}" +
    ".nx li b{font-weight:600;color:var(--ink)}" +
    ".nx .acts{margin-top:auto;display:flex;gap:10px;flex-wrap:wrap}" +
    ".nx .btn-line{display:inline-flex;align-items:center;font:500 13px/1 var(--f-mono);letter-spacing:.08em;text-transform:uppercase;padding:15px 18px;border:1px solid var(--ink);color:var(--ink);text-decoration:none}" +
    ".nx small{display:block;margin-top:14px;font-size:13px;color:var(--stone);line-height:1.5}" +
    ".nx .on{background:#000}.nx .on h3,.nx .on .price-tag{color:#fff}.nx .on p,.nx .on li{color:#D8D4CE}.nx .on li b{color:#fff}" +
    ".nx .on .btn-line{border-color:#8a857e;color:#fff}.nx .on small{color:#A9A39B}" +
    ".nx .on .nx-offer{color:#fff;font-size:15px;margin:auto 0 16px;padding-top:6px}.nx .on .nx-offer+.acts{margin-top:0}" +
    ".nx-offer b{display:inline-block;background:var(--red);color:#fff;font:600 11px/1 var(--f-mono);letter-spacing:.08em;text-transform:uppercase;padding:5px 7px;margin-right:6px;vertical-align:1px}" +
    ".nx-h{font-size:clamp(38px,6vw,64px)!important;margin-top:12px}" +
    ".nx-intro{font-size:18px;color:var(--char);max-width:640px;margin:16px 0 0}" +
    ".nx-set{margin-top:40px;padding-top:26px;border-top:1px solid var(--line)}" +
    ".nx-set h3{font-family:var(--f-display);font-weight:400;font-size:34px;line-height:1.05;margin:8px 0 6px}" +
    ".nx-set>p{margin:0 0 18px;font-size:16px;color:var(--stone)}" +
    ".nx-set .cards2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}" +
    ".nx-set .card{border:1px solid var(--line);background:var(--paper);padding:22px 24px;display:flex;flex-direction:column}" +
    ".nx-set .card .q{font-family:var(--f-display);font-size:28px;line-height:1.05;margin:8px 0 2px}" +
    ".nx-set .card .q em{font-style:italic;color:var(--red)}" +
    ".nx-set .card h4{font:600 15px/1.3 var(--f-body);margin:0 0 8px;color:var(--ink)}" +
    ".nx-set .card p{font-size:15px;color:var(--char);margin:0 0 16px}" +
    ".nx-set .card .btn{margin-top:auto;align-self:flex-start}" +
    ".nx-end{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:32px;background:#000;color:#fff;border-top:4px solid var(--red)}" +
    ".nx-end>div{padding:28px 30px 30px;display:flex;flex-direction:column}" +
    ".nx-end>div+div{border-left:1px solid #3a3733}" +
    ".nx-end h3{font-family:var(--f-display);font-weight:400;font-size:32px;line-height:1.05;margin:10px 0 8px;color:#fff}" +
    ".nx-end p{margin:0 0 18px;font-size:16px;color:#D8D4CE}" +
    ".nx-end a{margin-top:auto;align-self:flex-start}" +
    ".nx-end .btn-line{display:inline-flex;align-items:center;font:500 13px/1 var(--f-mono);letter-spacing:.08em;text-transform:uppercase;padding:15px 18px;border:1px solid #8a857e;color:#fff;text-decoration:none}" +
    "@media (max-width:760px){.nx-end{grid-template-columns:minmax(0,1fr)}.nx-end>div{padding:24px}.nx-end>div+div{border-left:0;border-top:1px solid #3a3733}.nx{grid-template-columns:minmax(0,1fr)}.nx>div{padding:24px}.nx-set .cards2{grid-template-columns:minmax(0,1fr)}}" +
    "@media print{.nx>div{break-inside:avoid}}";
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  // The free set. Each result shows the other two.
  var SET = {
    mettle: { url: "/mettle", q: "Are you <em>fit for this?</em>", name: "The Encore Score™: Mettle", meta: "Free · about 8 minutes",
      text: "Tests you: whether you're built for working for yourself, and which of five routes to an encore suits you best.", go: "Test my mettle →" },
    idea: { url: "/score", q: "Is the idea <em>fit for this?</em>", name: "The Encore Score™: Idea", meta: "Free · about 7 minutes",
      text: "Tests the business you have in mind: how it stacks up across eight areas, and the one constraint most likely to cost you time or money.", go: "Score my idea →" },
    plan: { url: "/plan/", q: "Will it suit <em>the life you want?</em>", name: "The Encore Plan", meta: "Free · about 15 minutes",
      text: "Works back from the income you want and the week you want to work to the clients and conversations it takes, month by month.", go: "Build my plan →" }
  };
  function setHtml(current) {
    var keys = Object.keys(SET).filter(function (k) { return k !== current; });
    if (keys.length === 3) return "";
    return '<div class="nx-set">' +
      '<div class="eyebrow label-red">Complete the set · free</div>' +
      '<h3>Three questions before you commit</h3>' +
      '<p>Are you fit for this, is the idea fit for this, and will it suit the life you want? You\'ve answered one. These two answer the others.</p>' +
      '<div class="cards2">' + keys.map(function (k) {
        var t = SET[k];
        return '<div class="card"><div class="eyebrow label-red">' + t.meta + '</div><div class="q">' + t.q + '</div><h4>' + t.name + '</h4><p>' + t.text + '</p>' +
          '<a class="btn btn-red" href="' + t.url + '?src=' + current + '-result">' + t.go + '</a></div>';
      }).join("") + '</div></div>';
  }

  function endHtml(current) {
    return '<div class="nx-end">' +
      '<div><div class="eyebrow label-red">Your place on the accelerator</div>' +
        '<h3>Talk it through with me</h3>' +
        '<p>Bring this report to a free 30-minute call. We\'ll go through what it says and whether The Encore Programme™ is the right next step for you.</p>' +
        '<a class="btn btn-red" href="' + CALL_URL + '" target="_blank" rel="noopener">Book my 30-minute call →</a></div>' +
      '<div><div class="eyebrow label-red">The Encore Clubhouse · free</div>' +
        '<h3>Not ready yet? Come and join us</h3>' +
        '<p>My free community for people who\'ve just gone solo, or are thinking about it. Doors open in January, and founding members go in first.</p>' +
        '<a class="btn-line" href="' + CLUB_URL + '?src=' + current + '-report" target="_blank" rel="noopener">Save my seat →</a></div>' +
    '</div>';
  }

  // opts: { diagUrl, intro, heading, current }  (heading/intro optional; current = "mettle", "idea" or "plan" adds the rest of the set)
  function html(opts) {
    opts = opts || {};
    var heading = opts.heading || "Two ways to go further. <em>Pick yours.</em>";
    var intro = opts.intro || "Go deeper on your own with the full diagnostic, or build it properly with Jo beside you on The Encore Programme.";
    return '<div class="nx-wrap">' +
      '<div class="eyebrow label-red">Your next step</div>' +
      '<h2 class="display nx-h">' + heading + '</h2>' +
      '<p class="nx-intro">' + intro + '</p>' +
      '<div class="nx">' +
        '<div>' +
          '<div class="eyebrow label-red">The Encore Diagnostic™</div>' +
          '<div class="price-tag">£397</div>' +
          '<h3>Get the full verdict on your move</h3>' +
          '<p>30 to 40 minutes of deeper questions, then The Encore Verdict: a 20 to 30 page personal report on whether your move stacks up, what is proven, what is assumed and exactly what to do next.</p>' +
          '<ul>' +
            '<li><span><b>Your Encore Verdict.</b> Back it, adapt it or bin it, with a confidence level.</span></li>' +
            '<li><span><b>Evidence versus assumption.</b> What you know, what you\'re guessing and what to test.</span></li>' +
            '<li><span><b>The right business model.</b> Consulting, fractional, advisory, productised or portfolio.</span></li>' +
            '<li><span><b>Your risk register and 90-day priorities.</b> Plus what not to do yet.</span></li>' +
          '</ul>' +
          '<div class="acts"><a class="btn btn-red" id="buy" href="' + (opts.diagUrl || "/") + '">Get my full diagnostic →</a></div>' +
          '<small>Your Verdict arrives within 24 hours. The £397 is credited in full if you join The Encore Programme within 14 days.</small>' +
        '</div>' +
        '<div class="on">' +
          '<div class="eyebrow label-red">The Encore Programme™</div>' +
          '<div class="price-tag">12 weeks</div>' +
          '<h3>Build it with Jo beside you</h3>' +
          '<p>A private accelerator for experienced professionals. Weekly workshops in a small cohort plus monthly one-to-one time with Jo, from first idea to first paying clients.</p>' +
          '<ul>' +
            '<li><span><b>Evaluate.</b> Find what people will pay you for, and who.</span></li>' +
            '<li><span><b>Build.</b> Your offer and price, and how you\'ll find buyers, with AI as your intern.</span></li>' +
            '<li><span><b>Grow.</b> Your first clients, your numbers and your next 90 days.</span></li>' +
            '<li><span><b>Diagnostic and Verdict included.</b></span></li>' +
          '</ul>' +
          '<p class="nx-offer"><b>10% off</b> Book your free half hour from these results and, if you decide to join, you\'ll get 10% off The Encore Programme. Just mention your score when we talk.</p>' +
          '<div class="acts"><a class="btn btn-red" href="' + CALL_URL + '" target="_blank" rel="noopener">Book a free half hour →</a><a class="btn-line" href="' + PROGRAMME_URL + '" target="_blank" rel="noopener">About the Programme →</a></div>' +
          '<small>Start with a free half hour, just us, to see whether it\'s right for you. No charge, and definitely no catch.</small>' +
        '</div>' +
      '</div>' + (opts.current ? setHtml(opts.current) : '') + endHtml(opts.current || 'result') + '</div>';
  }

  window.EncoreNext = { html: html, SET: SET, CALL_URL: CALL_URL, CLUB_URL: CLUB_URL, PROGRAMME_URL: PROGRAMME_URL };
})();
