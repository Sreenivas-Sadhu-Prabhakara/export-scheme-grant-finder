/* Export Scheme & Grant Finder — DOM wiring. Logic is in finder.js, figures in schemes.js. */
(function () {
  "use strict";
  var F = window.Finder, D = F.data, KEY = "omsme-esgf-v1";
  var MONEY = ["investment", "turnover", "exports", "airfare", "traceCost", "traceClaimed", "liftCost", "liftClaimed", "phLoan"];
  var COUNT = ["epcMonths", "liftKm", "phYears"];
  var PICK = ["iec", "udyamReg", "masEvent", "traceList", "traceIc", "liftDistrict", "liftNegative", "liftMode", "liftAir", "liftIc",
    "phReg", "phLocal", "phSector", "phExport", "phClean", "phFda", "phPhilexport"];
  var $ = function (id) { return document.getElementById(id); };
  var state = { country: "IN", fields: {}, params: {} }, loadProblem = "";

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function longDate(iso) { var m = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; return +iso.slice(8) + " " + m[+iso.slice(5, 7) - 1] + " " + iso.slice(0, 4); }

  // ---- storage: a damaged copy is kept and named, never silently replaced by an empty form ----
  function load() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { loadProblem = "This browser blocks saving, so your answers will not be kept after you close the page."; return; }
    if (raw == null) return;
    try {
      var s = JSON.parse(raw);
      if (!s || typeof s !== "object" || (s.country !== "IN" && s.country !== "PH")) throw new Error("bad shape");
      state.country = s.country; state.fields = s.fields || {}; state.params = s.params || {};
    } catch (e) {
      try { localStorage.setItem(KEY + "-damaged", raw); } catch (e2) { /* nothing more we can do */ }
      loadProblem = "Your saved answers could not be read, so the form starts empty. The damaged copy is kept in this browser under \"" + KEY + "-damaged\".";
    }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); $("saved").textContent = "Saved in this browser."; }
    catch (e) { $("saved").textContent = "Could not save in this browser: your answers will be lost when you close the page."; }
  }

  // ---- read the form ----------------------------------------------------------------------
  function readProfile() {
    var p = { country: state.country }, bad = 0;
    MONEY.concat(COUNT).forEach(function (id) {
      var r = F.parseAmount($(id).value, COUNT.indexOf(id) >= 0 ? 0 : 2), err = $("e-" + id);
      err.textContent = r.ok ? "" : r.err;
      $(id).setAttribute("aria-invalid", r.ok ? "false" : "true");
      if (!r.ok) bad++;
      p[id] = r.ok ? r.value : null; // a refused number counts as unanswered, never as zero
    });
    PICK.forEach(function (id) { p[id] = $(id).value; });
    if (p.liftMode !== "air") p.liftAir = ""; // the region only matters for air freight
    return { p: p, bad: bad };
  }
  function readParams() {
    var o = {}, errs = [];
    D.PARAMS.forEach(function (m) {
      var t = state.params[m.key]; if (t == null) return;
      var r = F.parseParam(m, t);
      if (r.ok) o[m.key] = r.value; else errs.push(r.err + " The sourced figure is used instead.");
    });
    return { o: o, errs: errs };
  }

  // ---- render -------------------------------------------------------------------------------
  var STATUS = { match: ["Matches", "match"], confirm: ["Confirm first", "confirm"], no: ["Does not match", "no"], info: ["Free help, not a grant", "info"], closed: ["Closed: do not apply", "closed"] };
  function render() {
    var rp = readProfile(), pp = readParams(), now = new Date(); // "today" is taken now, not when the page opened
    $("liftAir-f").hidden = $("liftMode").value !== "air";
    var r = F.evaluate(rp.p, pp.o, now);
    $("udyam-out").textContent = state.country === "IN" ? (r.udyam.err || r.udyam.why || "") : "";
    $("udyam-out").className = "fine" + (r.udyam.err ? " err" : "");

    var banner = $("banner"); banner.textContent = "";
    var msgs = [];
    if (loadProblem) msgs.push(loadProblem);
    if (rp.bad) msgs.push(rp.bad + (rp.bad === 1 ? " number was" : " numbers were") + " not understood (see the red notes). They count as unanswered until you fix them.");
    msgs = msgs.concat(r.errors, pp.errs);
    if (r.changed.length) msgs.push("You changed " + r.changed.length + " sourced figure" + (r.changed.length > 1 ? "s" : "") + ": " + r.changed.map(function (k) { return F.meta(k).label; }).join("; ") + ". Results use your figures.");
    msgs.forEach(function (m) { banner.appendChild(el("p", "warnline", m)); });

    var n = { match: 0, confirm: 0, no: 0 };
    r.results.forEach(function (x) { if (n[x.status] != null) n[x.status]++; });
    $("summary").textContent = n.match + " match · " + n.confirm + " to confirm · " + n.no + " do not match, out of " +
      (n.match + n.confirm + n.no) + " open programmes checked" + (state.country === "IN" ? " (plus Districts as Export Hubs, and two closed schemes)." : " (plus free training).");

    var box = $("results"); box.textContent = "";
    var rank = 0;
    r.results.forEach(function (x) { box.appendChild(card(x, x.status === "match" || x.status === "confirm" ? ++rank : null)); });
  }

  function card(x, rank) {
    var s = x.scheme, a = el("article", "scheme " + STATUS[x.status][1]);
    var h = el("header"); h.appendChild(el("span", "rk", rank ? String(rank) : "·"));
    var t = el("div"); t.appendChild(el("h3", null, s.name)); t.appendChild(el("p", "what", s.what)); h.appendChild(t);
    h.appendChild(el("span", "st " + STATUS[x.status][1], STATUS[x.status][0])); a.appendChild(h);

    var body = el("div", "body");
    if (s.status === "closed") {
      var rep = D.SCHEMES.filter(function (y) { return y.id === s.replacedBy; })[0];
      body.appendChild(el("p", "fine", "Use instead: " + rep.name + "."));
    }
    if (x.benefit) {
      var dl = el("dl", "facts"), d = el("div");
      d.appendChild(el("dt", null, "What you could get")); var dd = el("dd");
      if (x.benefit.amount != null) dd.appendChild(el("b", "amt", (s.country === "PH" ? F.php : F.inr)(x.benefit.amount)));
      dd.appendChild(el("span", "fine blk", x.benefit.text)); d.appendChild(dd); dl.appendChild(d); body.appendChild(dl);
    }
    if (x.checks.length) {
      var ul = el("ul", "conds");
      x.checks.forEach(function (c) {
        var li = el("li", c.ok === true ? "ok" : c.ok === false ? "bad" : "ask");
        li.appendChild(el("span", "mk", c.ok === true ? "✓" : c.ok === false ? "✗" : "?"));
        li.appendChild(el("span", null, c.text)); ul.appendChild(li);
      });
      body.appendChild(ul);
    }
    if (s.apply) {
      body.appendChild(el("h4", null, "How to apply"));
      var ol = el("ol", "apply"); s.apply.forEach(function (st) { ol.appendChild(el("li", null, st)); }); body.appendChild(ol);
    }
    var flags = [];
    if (x.unverified.length) flags.push("Uses figures from a news report (" + x.unverified.map(function (k) { return F.meta(k).label.toLowerCase(); }).join(", ") + "): check current rules.");
    if (x.changed.length) flags.push("Uses a figure you changed: " + x.changed.map(function (k) { return F.meta(k).label; }).join(", ") + ".");
    if (x.stale) flags.push("These terms were last checked " + x.age + " days ago. Check them again before relying on them.");
    flags.forEach(function (f) { body.appendChild(el("p", "warnline", f)); });

    var src = el("p", "fine src"); src.appendChild(document.createTextNode("Last checked " + longDate(s.checked) + ". Sources: "));
    s.srcs.forEach(function (k, i) {
      var q = D.SRC[k], ln = el("a", null, q.title); ln.href = q.url; ln.rel = "noopener noreferrer";
      if (i) src.appendChild(document.createTextNode("; ")); src.appendChild(ln); src.appendChild(document.createTextNode(" (" + q.date + ")"));
    });
    body.appendChild(src); a.appendChild(body);
    return a;
  }

  // ---- rates panel ------------------------------------------------------------------------------
  function buildParams() {
    var box = $("params"), groups = {};
    box.textContent = "";
    D.PARAMS.forEach(function (m) {
      if (!groups[m.group]) { box.appendChild(el("h3", null, m.group)); groups[m.group] = box.appendChild(el("div", "pgrid")); }
      var f = el("div", "field"), id = "p-" + m.key, lab = el("label", null, m.label + " ");
      lab.htmlFor = id; lab.appendChild(el("span", "hint", { inr: "₹", php: "₱", pct: "%", km: "km", months: "months", years: "years" }[m.unit]));
      var inp = el("input"); inp.type = "text"; inp.id = id; inp.inputMode = "decimal"; inp.autocomplete = "off";
      inp.value = state.params[m.key] != null ? state.params[m.key] : F.paramInput(m, m.value);
      var note = el("p", "fine"); note.id = id + "-n"; inp.setAttribute("aria-describedby", note.id);
      function mark() {
        var r = F.parseParam(m, inp.value), changed = r.ok && r.value !== m.value;
        note.textContent = (r.ok ? "= " + F.paramText(m, r.value) + ". " : r.err + " ") + (changed ? "Changed by you; sourced figure " + F.paramText(m, m.value) + ". " : "") +
          (m.verified ? "" : "Check current rules. ") + D.SRC[m.src].title + ", " + D.SRC[m.src].date + ".";
        note.className = "fine" + (!r.ok || changed || !m.verified ? " flag" : "");
      }
      inp.addEventListener("input", function () {
        var r = F.parseParam(m, inp.value);
        if (r.ok && r.value === m.value) delete state.params[m.key]; else state.params[m.key] = inp.value;
        mark(); save(); render();
      });
      mark(); f.appendChild(lab); f.appendChild(inp); f.appendChild(note); groups[m.group].appendChild(f);
    });
  }

  // ---- country switch: the other country's answers are kept but not used ----------------------
  function setCountry(c) {
    state.country = c;
    document.querySelectorAll("[data-country]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-country") === c)); });
    $("form-IN").hidden = c !== "IN"; $("form-PH").hidden = c !== "PH";
  }

  load();
  MONEY.concat(COUNT, PICK).forEach(function (id) {
    var e = $(id), v = state.fields[id];
    if (typeof v === "string") {
      if (e.tagName === "SELECT" && !Array.prototype.some.call(e.options, function (o) { return o.value === v; })) v = ""; // unknown saved choice: unanswered
      e.value = v;
    }
    e.addEventListener(e.tagName === "SELECT" ? "change" : "input", function () { state.fields[id] = e.value; save(); render(); });
  });
  document.querySelectorAll("[data-country]").forEach(function (b) {
    b.addEventListener("click", function () { setCountry(b.getAttribute("data-country")); save(); render(); });
  });
  $("print").addEventListener("click", function () { window.print(); });
  $("clear").addEventListener("click", function () {
    if (!window.confirm("Clear all your answers on this device? Your changed rates are kept.")) return;
    state.fields = {}; MONEY.concat(COUNT, PICK).forEach(function (id) { $(id).value = ""; }); save(); render();
  });
  $("reset-params").addEventListener("click", function () { state.params = {}; buildParams(); save(); render(); });
  $("checked-on").textContent = longDate(D.CHECKED);
  setCountry(state.country); buildParams(); render();
})();
