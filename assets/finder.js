/* Export Scheme & Grant Finder — pure logic, no DOM, no network. Browser global or CommonJS.
   Money is BigInt minor units (paise / centavos); shares are BigInt basis points; amounts round DOWN to the
   minor unit, so the tool never shows more support than the rule gives. */
(function (root) {
  "use strict";
  var D = (typeof module !== "undefined" && module.exports) ? require("./schemes.js") : root.SchemeData;
  var BPS = 10000n;

  // ---- numbers as typed --------------------------------------------------
  // A comma is accepted only as a well-formed thousands separator: international (100,000) or Indian (1,00,000).
  // Anything else ("1,5", "1,00,00", "80,50") is refused with a message naming what was typed.
  var INTL = /^\d{1,3}(,\d{3})+$/, INDIAN = /^\d{1,2}(,\d{2})*,\d{3}$/;
  function parseAmount(text, dp) {
    if (dp === undefined) dp = 2;
    var t = String(text == null ? "" : text).trim().replace(/\s+/g, "");
    if (t === "") return { ok: true, value: null };
    var m = /^([\d,]+)(?:\.(\d+))?$/.exec(t);
    if (!m) return { ok: false, err: "\"" + text + "\" is not a number. Type digits only, for example 150000 or 1,50,000" + (dp ? " or 1500.50." : ".") };
    var whole = m[1], frac = m[2] || "";
    if (whole.indexOf(",") >= 0 && !INTL.test(whole) && !INDIAN.test(whole)) {
      return { ok: false, err: "\"" + text + "\" has a comma in the wrong place. Write 1,50,000 or 150,000 or 150000; a comma is not a decimal point here." };
    }
    if (frac.length > dp) return { ok: false, err: dp ? "\"" + text + "\" has more than " + dp + " decimal places." : "\"" + text + "\" must be a whole number." };
    return { ok: true, value: BigInt(whole.replace(/,/g, "") + (frac + "0".repeat(dp)).slice(0, dp)) };
  }

  // ---- formatting ----------------------------------------------------------
  function groupIN(s) {
    if (s.length <= 3) return s;
    var head = s.slice(0, -3), out = s.slice(-3);
    while (head.length > 2) { out = head.slice(-2) + "," + out; head = head.slice(0, -2); }
    return head + "," + out;
  }
  function groupIntl(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function money(v, cur) {
    var neg = v < 0n; if (neg) v = -v;
    var whole = (v / 100n).toString(), minor = (v % 100n).toString().padStart(2, "0");
    return (neg ? "−" : "") + (cur === "PHP" ? "₱" + groupIntl(whole) : "₹" + groupIN(whole)) + (minor === "00" ? "" : "." + minor);
  }
  function inr(v) { return money(v, "INR"); }
  function php(v) { return money(v, "PHP"); }
  // ₹ in crore / lakh words for limits, exact (no rounding): "₹2.5 crore", "₹25 lakh".
  function inrWords(v) {
    function w(unit, word) { var f = (v % unit).toString().padStart(unit.toString().length - 1, "0").replace(/0+$/, ""); return "₹" + groupIN((v / unit).toString()) + (f ? "." + f : "") + " " + word; }
    if (v >= D.CRORE) return w(D.CRORE, "crore");
    if (v >= D.LAKH) return w(D.LAKH, "lakh");
    return inr(v);
  }
  function pct(bps) { var f = (bps % 100n).toString().padStart(2, "0").replace(/0+$/, ""); return (bps / 100n).toString() + (f ? "." + f : "") + "%"; }
  function share(v, bps) { return v * bps / BPS; } // BigInt division truncates: rounds down for v >= 0

  // ---- parameters ----------------------------------------------------------
  function meta(key) { return D.PARAMS.filter(function (m) { return m.key === key; })[0]; }
  function paramText(m, v) {
    if (m.unit === "inr") return inrWords(v);
    if (m.unit === "php") return php(v);
    if (m.unit === "pct") return pct(v);
    return v.toString() + " " + m.unit;
  }
  // The string a parameter field edits: rupees/pesos as plain digits, % with decimals, counts as integers.
  function paramInput(m, v) {
    if (m.unit === "pct") return pct(v).replace("%", "");
    if (m.unit === "inr" || m.unit === "php") { var r = (v / 100n).toString(), p = v % 100n; return r + (p ? "." + p.toString().padStart(2, "0") : ""); }
    return v.toString();
  }
  function parseParam(m, text) {
    var r = parseAmount(text, m.unit === "pct" || m.unit === "inr" || m.unit === "php" ? 2 : 0);
    if (r.ok && r.value === null) return { ok: false, err: m.label + ": enter a value." };
    if (r.ok && m.unit === "pct" && r.value > BPS) return { ok: false, err: m.label + " cannot be more than 100%." };
    return r;
  }
  // Defaults merged with the user's overrides. Unknown keys and non-BigInt values are dropped.
  function params(overrides) {
    var P = {}, changed = [];
    D.PARAMS.forEach(function (m) {
      var o = overrides && overrides[m.key];
      if (typeof o === "bigint" && o >= 0n && o !== m.value && !(m.unit === "pct" && o > BPS)) { P[m.key] = o; changed.push(m.key); }
      else P[m.key] = m.value;
    });
    return { P: P, changed: changed };
  }
  function validateParams(P) {
    var e = [];
    if (!(P.udyamMicroInv <= P.udyamSmallInv && P.udyamSmallInv <= P.udyamMedInv)) e.push("Udyam investment limits must rise from micro to small to medium.");
    if (!(P.udyamMicroTo <= P.udyamSmallTo && P.udyamSmallTo <= P.udyamMedTo)) e.push("Udyam turnover limits must rise from micro to small to medium.");
    if (P.sbMin > P.sbMax) e.push("SB Corp: the smallest loan cannot be more than the largest.");
    return e;
  }

  // ---- Udyam class: BOTH tests, exports left out of turnover -----------------
  // inv, turnover, exports: BigInt paise or null. Returns { cls, err, why }. cls null = cannot tell.
  function classify(inv, turnover, exports, P) {
    if (inv === null || turnover === null) return { cls: null, why: "Enter investment and turnover to work out your Udyam class." };
    var ex = exports === null ? 0n : exports;
    if (ex > turnover) return { cls: null, err: "Export turnover (" + inr(ex) + ") cannot be more than total turnover (" + inr(turnover) + ")." };
    var to = turnover - ex;
    var tiers = [["micro", P.udyamMicroInv, P.udyamMicroTo], ["small", P.udyamSmallInv, P.udyamSmallTo], ["medium", P.udyamMedInv, P.udyamMedTo]];
    for (var i = 0; i < tiers.length; i++) {
      if (inv <= tiers[i][1] && to <= tiers[i][2]) {
        return { cls: tiers[i][0], to: to, why: cap(tiers[i][0]) + ": investment " + inr(inv) + " is within " + inrWords(tiers[i][1]) +
          " and turnover without exports " + inr(to) + " is within " + inrWords(tiers[i][2]) + "." + (exports === null ? " (No export turnover entered, so none was left out.)" : "") };
      }
    }
    return { cls: "none", to: to, why: "Not an MSME: investment " + inr(inv) + " or turnover without exports " + inr(to) + " is above the medium limit (" +
      inrWords(P.udyamMedInv) + " / " + inrWords(P.udyamMedTo) + ")." };
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  // ---- checks ----------------------------------------------------------------
  // A check is { ok: true | false | null, text }. null = the tool cannot see it: the user must confirm it.
  function chk(ok, text) { return { ok: ok, text: text }; }
  function yn(v, yes, no, ask) { return v === "yes" ? chk(true, yes) : v === "no" ? chk(false, no) : chk(null, ask); }
  function statusOf(checks) {
    if (checks.some(function (c) { return c.ok === false; })) return "no";
    if (checks.some(function (c) { return c.ok === null; })) return "confirm";
    return "match";
  }
  function icCheck(v) {
    if (v === "before") return chk(true, "Intent-to-Claim filed on trade.gov.in before the cost was incurred.");
    if (v === "notyet") return chk(true, "Not paid yet: file the Intent-to-Claim on trade.gov.in FIRST, then pay.");
    if (v === "after") return chk(false, "Cost already incurred without an Intent-to-Claim: that cost cannot be claimed. File one before your next spend.");
    return chk(null, "Say whether you filed an Intent-to-Claim before paying. It must come first.");
  }
  function msmeCheck(u, scheme) {
    if (u.cls === null) return chk(null, (u.err || u.why) + " " + scheme + " is for MSME exporters.");
    if (u.cls === "none") return chk(false, u.why + " " + scheme + " is for MSME exporters.");
    return chk(true, u.why);
  }
  // A refused number is unanswered, never zero: blank "already claimed" means nothing claimed, a mistyped one means unknown.
  function refused(p, k) { return !!(p.refused && p.refused[k]); }
  function capLeft(capV, claimed, label, bad) {
    if (bad) return { left: null, c: chk(null, "The " + label + " amount already claimed was not understood: fix it to see what is left of the " + inrWords(capV) + " yearly cap.") };
    var left = capV - (claimed || 0n);
    if (left <= 0n) return { left: 0n, c: chk(false, "Your " + label + " cap of " + inrWords(capV) + " for this year is used up (already claimed " + inr(claimed) + ").") };
    return { left: left, c: chk(true, (claimed ? "Already claimed " + inr(claimed) + " this year; " : "") + inr(left) + " of the " + inrWords(capV) + " yearly cap is left.") };
  }
  function nn(v) { return v === undefined || v === "" ? null : v; }

  function evalMas(p, P, u) {
    var c = [];
    c.push(yn(p.iec, "Valid IEC.", "MAS is for valid IEC holders. Get an IEC from DGFT first.", "Do you hold a valid IEC? MAS needs one."));
    if (u.cls === "none") c.push(chk(null, u.why + " Airfare support was announced for MSMEs (February 2026); the November 2026 change gives 80% to \"other eligible exporters\". Ask your council whether that includes you."));
    else c.push(msmeCheck(u, "Airfare support"));
    if (nn(p.epcMonths) === null) c.push(chk(null, "Enter how many months you have been a member of an Export Promotion Council. At least " + P.epcMonthsMin + " are needed."));
    else c.push(p.epcMonths >= P.epcMonthsMin ? chk(true, p.epcMonths + " months of council membership (at least " + P.epcMonthsMin + " needed).") :
      chk(false, "Only " + p.epcMonths + " months of council membership; at least " + P.epcMonthsMin + " are needed."));
    if (nn(p.exports) === null) c.push(chk(null, "Enter last year's export turnover: airfare support stops above " + inrWords(P.masTurnoverMax) + "."));
    else c.push(p.exports <= P.masTurnoverMax ? chk(true, "Last year's export turnover " + inr(p.exports) + " is within " + inrWords(P.masTurnoverMax) + ".") :
      chk(false, "Last year's export turnover " + inr(p.exports) + " is above the " + inrWords(P.masTurnoverMax) + " limit for airfare support."));
    c.push(yn(p.masEvent, "The event is approved under MAS.", "The event is not approved under MAS: no airfare support for it.", "Ask your council whether the event is approved under MAS. Only approved events qualify."));
    var b = null;
    if (nn(p.airfare) !== null && u.cls !== null) {
      var rate = (u.cls === "micro" || u.cls === "small") ? P.masAirMS : P.masAirOther;
      b = { amount: share(p.airfare, rate), text: "Up to " + pct(rate) + " of " + inr(p.airfare) + " airfare (" + (rate === P.masAirMS ? "micro and small" : "other exporters") +
        "), rounded down to the paisa. Per-event and per-person limits in the MAS guidelines are not checked here." };
    } else if (nn(p.airfare) !== null) b = { amount: null, text: "Enter investment and turnover: the share is " + pct(P.masAirMS) + " for micro and small, " + pct(P.masAirOther) + " for others." };
    return { checks: c, benefit: b, uses: ["masAirMS", "masAirOther", "masTurnoverMax", "epcMonthsMin"] };
  }

  function evalTrace(p, P, u) {
    var c = [];
    c.push(yn(p.iec, "Valid IEC.", "TRACE needs a valid IEC.", "Do you hold a valid IEC? TRACE needs one."));
    c.push(yn(p.udyamReg, "Registered on Udyam.", "TRACE needs a valid Udyam Registration Number. Register free at udyamregistration.gov.in.", "Are you registered on Udyam? TRACE needs it."));
    c.push(msmeCheck(u, "TRACE"));
    var list = p.traceList, rate = list === "priority" ? P.tracePriority : P.traceStd;
    if (list === "priority") c.push(chk(true, "Certificate on the Priority Positive List: " + pct(P.tracePriority) + "."));
    else if (list === "positive") c.push(chk(true, "Certificate on the Positive List: " + pct(P.traceStd) + "."));
    else if (list === "none") c.push(chk(false, "The certificate is not on either notified list: TRACE does not cover it."));
    else c.push(chk(null, "Check that the certificate is on the notified Positive List (" + pct(P.traceStd) + ") or Priority Positive List (" + pct(P.tracePriority) + ")."));
    c.push(icCheck(p.traceIc));
    var cl = capLeft(P.traceAnnualCap, p.traceClaimed || 0n, "TRACE", refused(p, "traceClaimed")); c.push(cl.c);
    var b = null;
    if (nn(p.traceCost) !== null) {
      var raw = share(p.traceCost, rate), amt = raw, why = pct(rate) + " of " + inr(p.traceCost) + " (cost without taxes) = " + inr(raw);
      if (amt > P.traceCertCap) { amt = P.traceCertCap; why += ", held to the " + inrWords(P.traceCertCap) + " cap per certificate"; }
      if (cl.left === null) { amt = null; why += "; what you could get depends on the yearly cap left, unknown until the amount already claimed is fixed"; }
      else if (amt > cl.left) { amt = cl.left; why += ", held to the " + inr(cl.left) + " left of your yearly cap"; }
      b = { amount: amt, text: why + ". Rounded down to the paisa." + (list === "priority" || list === "positive" ? "" : " Worked at " + pct(P.traceStd) + "; " + pct(P.tracePriority) + " if the certificate is on the Priority list.") };
    }
    return { checks: c, benefit: b, uses: ["traceStd", "tracePriority", "traceCertCap", "traceAnnualCap"] };
  }

  function evalLift(p, P, u) {
    var c = [];
    c.push(msmeCheck(u, "LIFT"));
    if (p.udyamReg === "no") c.push(chk(null, "Not registered on Udyam: LIFT is for MSME exporters, and Udyam is how you show it. Register free at udyamregistration.gov.in."));
    c.push(yn(p.liftDistrict, "Your district is notified for LIFT.", "LIFT only covers notified low-export districts.", "Ask your DGFT Regional Authority whether your district is notified for LIFT."));
    c.push(p.liftNegative === "no" ? chk(true, "The product is not on the LIFT negative list.") : p.liftNegative === "yes" ? chk(false, "The product is on the LIFT negative list.") :
      chk(null, "Check that your product is not on the LIFT negative list."));
    if (nn(p.liftKm) === null) c.push(chk(null, "Enter the distance from your premises to the port, ICD or CFS: at least " + P.liftMinKm + " km."));
    else c.push(p.liftKm >= P.liftMinKm ? chk(true, p.liftKm + " km to the port (at least " + P.liftMinKm + " km).") : chk(false, "Only " + p.liftKm + " km to the port; LIFT needs at least " + P.liftMinKm + " km."));
    if (p.liftMode === "road" || p.liftMode === "rail" || p.liftMode === "water") c.push(chk(true, "Mode: " + { road: "road", rail: "rail", water: "waterway" }[p.liftMode] + "."));
    else if (p.liftMode === "air") c.push(yn(p.liftAir, "Air freight from the North-Eastern Region, Jammu and Kashmir or Ladakh.",
      "Air freight is covered only from the North-Eastern Region, Jammu and Kashmir and Ladakh.", "Air freight counts only from the North-Eastern Region, Jammu and Kashmir or Ladakh: say whether you are there."));
    else c.push(chk(null, "Choose how the goods travel to the port."));
    c.push(icCheck(p.liftIc));
    var cl = capLeft(P.liftAnnualCap, p.liftClaimed || 0n, "LIFT", refused(p, "liftClaimed")); c.push(cl.c);
    var b = null;
    if (nn(p.liftCost) !== null) {
      var raw = share(p.liftCost, P.liftShare), amt = cl.left === null ? null : raw < cl.left ? raw : cl.left;
      b = { amount: amt, text: pct(P.liftShare) + " of " + inr(p.liftCost) + " actual freight = " + inr(raw) + (amt === null ? "; what you could get depends on the yearly cap left, unknown until the amount already claimed is fixed" :
        amt < raw ? ", held to the " + inr(cl.left) + " left of your yearly cap" : "") + ". Rounded down to the paisa." };
    }
    return { checks: c, benefit: b, uses: ["liftShare", "liftAnnualCap", "liftMinKm"] };
  }

  function phCommon(p) {
    return [
      yn(p.phReg, "Registered with DTI or SEC.", "CITEM takes only duly registered manufacturing, export or trading firms.", "Is the business registered with DTI or SEC?"),
      yn(p.phLocal, "Products are made in the Philippines.", "Philippine-based exhibitors must carry locally manufactured products.", "Are your products manufactured in the Philippines?"),
      yn(p.phClean, "No pending complaints, no unpaid CITEM bills or reports, not on the DTI watchlist.",
        "A pending complaint, an unpaid CITEM obligation or a DTI watchlist listing bars you.", "Confirm: no pending complaints, nothing owed to CITEM, not on the DTI watchlist.")
    ];
  }
  function phExport(p) {
    return p.phExport === "experience" ? chk(true, "At least one year of direct exports.") : p.phExport === "potential" ?
      chk(true, "No direct exports yet: CITEM also takes firms \"with export potential\"; the factory visit decides.") : chk(null, "Say whether you have at least a year of direct exports, or a product with export potential.");
  }
  function evalIfex(p) {
    var c = phCommon(p);
    c.push(p.phSector === "food" ? chk(true, "Food or beverage products: the IFEX show.") : p.phSector ? chk(false, "IFEX Philippines is the food and beverage show; see Manila FAME for home, fashion and lifestyle goods.") : chk(null, "Choose what you make."));
    c.push(phExport(p));
    c.push(yn(p.phFda, "FDA License to Operate and Certificate of Product Registration in hand.", "IFEX asks Philippine exhibitors for a valid FDA License to Operate and Certificate of Product Registration.", "Do you hold a valid FDA License to Operate and Certificate of Product Registration? IFEX asks for both."));
    return { checks: c, benefit: { amount: null, text: "A booth at the show. The participation package is billed after approval; its price is not in the charter." }, uses: [] };
  }
  function evalFame(p) {
    var c = phCommon(p);
    c.push(p.phSector === "creative" ? chk(true, "Home, fashion or lifestyle goods: the Manila FAME show.") : p.phSector ? chk(false, "Manila FAME is for home, fashion and lifestyle (creative) goods; see IFEX for food.") : chk(null, "Choose what you make."));
    c.push(phExport(p));
    return { checks: c, benefit: { amount: null, text: "A booth at the show. The participation package is billed after approval; its price is not in the charter." }, uses: [] };
  }
  function evalPavilion(p) {
    return { checks: phCommon(p), benefit: { amount: null, text: "Space in the Philippine pavilion. What you pay, and any subsidy, was not published in the sources found: ask CITEM." }, uses: [] };
  }
  function evalSbcorp(p, P) {
    var c = [];
    c.push(yn(p.phReg, "Registered with DTI or SEC.", "SB Corp lends to registered businesses.", "Is the business registered with DTI or SEC?"));
    if (nn(p.phLoan) === null) c.push(chk(null, "Enter the loan you need: the facility lends " + php(P.sbMin) + " to " + php(P.sbMax) + "."));
    else if (p.phLoan < P.sbMin || p.phLoan > P.sbMax) c.push(chk(false, php(p.phLoan) + " is outside the " + php(P.sbMin) + " to " + php(P.sbMax) + " range of this facility."));
    else c.push(chk(true, php(p.phLoan) + " is within " + php(P.sbMin) + " to " + php(P.sbMax) + "."));
    if (nn(p.phYears) === null) c.push(chk(null, "Enter years in operation: a report says at least " + P.sbYears + " for loans up to " + php(P.sbMax) + "."));
    else if (p.phYears >= P.sbYears) c.push(chk(true, p.phYears + " years in operation (a report says " + P.sbYears + " for loans up to " + php(P.sbMax) + ")."));
    else c.push(chk(null, "Under " + P.sbYears + " years in operation: the report found covers only the " + P.sbYears + "-year tier. Ask SB Corp what you can borrow."));
    c.push(p.phPhilexport === "yes" ? chk(true, "Active PHILEXPORT member.") : chk(null, "A news report says endorsement needs active PHILEXPORT membership. Confirm with SB Corp."));
    return { checks: c, benefit: { amount: null, text: "A loan you must repay, not a grant. Interest rate and term for this facility were not published in the sources found." }, uses: ["sbMin", "sbMax", "sbYears"] };
  }

  var EVAL = { mas: evalMas, trace: evalTrace, lift: evalLift, ifex: evalIfex, fame: evalFame, pavilion: evalPavilion, sbcorp: evalSbcorp };
  var ORDER = { match: 0, confirm: 1, info: 2, no: 3, closed: 4 };

  function daysBetween(iso, today) {
    var a = Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
    var b = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.round((b - a) / 86400000);
  }
  var STALE_DAYS = 180;

  // profile: see app.js. overrides: { key: BigInt }. today: Date, taken at the moment of the call.
  function evaluate(profile, overrides, today) {
    var pr = params(overrides), P = pr.P, errs = validateParams(P);
    var u = profile.country !== "IN" ? { cls: null } :
      ["investment", "turnover", "exports"].some(function (k) { return refused(profile, k); }) ? { cls: null, why: "A size figure you typed (investment, turnover or exports) was not understood: fix it to work out your Udyam class." } :
      classify(nn(profile.investment), nn(profile.turnover), nn(profile.exports), P);
    if (u.err) errs.push(u.err);
    var out = D.SCHEMES.filter(function (s) { return s.country === profile.country; }).map(function (s) {
      var age = daysBetween(s.checked, today);
      var r = { id: s.id, scheme: s, age: age, stale: age > STALE_DAYS, checks: [], benefit: null, unverified: [], changed: [] };
      if (s.status === "closed" || s.status === "info") { r.status = s.status; return r; }
      var e = EVAL[s.id](profile, P, u);
      r.checks = e.checks; r.benefit = e.benefit; r.status = statusOf(e.checks);
      // A failed condition means nothing to claim: never show an amount as "what you could get" on a card that does not match.
      if (r.status === "no" && r.benefit && r.benefit.amount != null) r.benefit = { amount: null, text: "Nothing to claim while a condition below is not met (✗). For reference only: " + r.benefit.text };
      e.uses.forEach(function (k) { if (!meta(k).verified) r.unverified.push(k); if (pr.changed.indexOf(k) >= 0) r.changed.push(k); });
      return r;
    });
    out.sort(function (a, b) { return ORDER[a.status] - ORDER[b.status]; }); // Array.prototype.sort is stable
    return { results: out, udyam: u, errors: errs, changed: pr.changed, P: P };
  }

  // The saved answers as read back from storage. Throws on anything that is not the shape the page writes,
  // so a damaged copy is named and kept instead of half-loading (a number for "fields" broke every input).
  function parseSaved(raw) {
    var s = JSON.parse(raw);
    function obj(x) { return x != null && typeof x === "object" && !Array.isArray(x); }
    if (!obj(s) || (s.country !== "IN" && s.country !== "PH") || (s.fields != null && !obj(s.fields)) || (s.params != null && !obj(s.params))) throw new Error("bad shape");
    return { country: s.country, fields: s.fields || {}, params: s.params || {} };
  }

  var api = { parseSaved: parseSaved, parseAmount: parseAmount, inr: inr, php: php, inrWords: inrWords, pct: pct, share: share, params: params, validateParams: validateParams,
    paramText: paramText, paramInput: paramInput, parseParam: parseParam, meta: meta, classify: classify, statusOf: statusOf, evaluate: evaluate,
    daysBetween: daysBetween, STALE_DAYS: STALE_DAYS, data: D };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Finder = api;
})(this);
