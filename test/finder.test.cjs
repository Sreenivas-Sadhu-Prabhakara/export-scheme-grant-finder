const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../assets/finder.js");
const D = F.data;
const L = D.LAKH, CR = D.CRORE;
const TODAY = new Date(2026, 11, 29);

function rupees(n) { return BigInt(n) * 100n; }
function find(res, id) { return res.results.find((r) => r.id === id); }
// A fully-answered Indian small exporter: every condition the tool checks is met.
function goodIN(extra) {
  return Object.assign({ country: "IN", udyamReg: "yes", iec: "yes", investment: 3n * CR, turnover: 40n * CR, exports: 30n * CR, epcMonths: 4n,
    masEvent: "yes", airfare: rupees(80000), traceList: "positive", traceIc: "before", traceCost: rupees(400000), traceClaimed: null,
    liftDistrict: "yes", liftNegative: "no", liftKm: 250n, liftMode: "road", liftIc: "before", liftCost: rupees(300000), liftClaimed: null }, extra || {});
}

// Risk 1: a closed, replaced or non-grant scheme shown as something you can claim.
test("MAI and TMA are closed, DEH is not a grant, and none of them is ever a match", () => {
  const r = F.evaluate(goodIN(), {}, TODAY);
  assert.equal(find(r, "mai").status, "closed");
  assert.equal(find(r, "tma").status, "closed");
  assert.equal(find(r, "deh").status, "info");
  assert.match(find(r, "deh").scheme.what, /Not a grant/);
  assert.equal(find(r, "mai").scheme.replacedBy, "mas");
  assert.equal(find(r, "tma").scheme.replacedBy, "lift");
  const ids = r.results.map((x) => x.id);
  assert.ok(ids.indexOf("mai") > ids.indexOf("mas") && ids.indexOf("tma") > ids.indexOf("lift"), "closed schemes sort last");
});

test("every scheme names a source that exists and a last-checked date; old terms are flagged stale", () => {
  for (const s of D.SCHEMES) {
    assert.ok(s.srcs.length > 0, s.id);
    for (const k of s.srcs) assert.ok(D.SRC[k] && /^https:\/\//.test(D.SRC[k].url), s.id + " " + k);
    assert.match(s.checked, /^\d{4}-\d{2}-\d{2}$/);
  }
  for (const m of D.PARAMS) assert.ok(D.SRC[m.src], m.key);
  assert.equal(find(F.evaluate(goodIN(), {}, TODAY), "mas").stale, false);
  const later = new Date(2027, 6, 1); // 184 days on
  assert.equal(find(F.evaluate(goodIN(), {}, later), "mas").stale, true);
  assert.equal(F.daysBetween("2026-12-29", later), 184);
});

// Risk 2: an unknown condition read as a match.
test("an unanswered condition gives 'confirm', never 'match'", () => {
  for (const [k, id] of [["masEvent", "mas"], ["traceList", "trace"], ["liftDistrict", "lift"], ["liftNegative", "lift"], ["iec", "mas"], ["traceIc", "trace"]]) {
    const r = F.evaluate(goodIN({ [k]: "" }), {}, TODAY);
    assert.equal(find(r, id).status, "confirm", k);
  }
  assert.equal(find(F.evaluate(goodIN(), {}, TODAY), "mas").status, "match");
  // nothing answered at all: no scheme is a match
  const blank = F.evaluate({ country: "IN" }, {}, TODAY);
  assert.ok(blank.results.every((r) => r.status !== "match"));
  const ph = F.evaluate({ country: "PH" }, {}, TODAY);
  assert.ok(ph.results.every((r) => r.status !== "match"));
});

test("a failed condition gives 'no' even when others are unknown", () => {
  const r = F.evaluate(goodIN({ masEvent: "", epcMonths: 2n }), {}, TODAY);
  assert.equal(find(r, "mas").status, "no");
  assert.equal(find(F.evaluate(goodIN({ liftMode: "air", liftAir: "no" }), {}, TODAY), "lift").status, "no");
  assert.equal(find(F.evaluate(goodIN({ liftMode: "air", liftAir: "yes" }), {}, TODAY), "lift").status, "match");
  assert.equal(find(F.evaluate(goodIN({ liftKm: 99n }), {}, TODAY), "lift").status, "no");
  assert.equal(find(F.evaluate(goodIN({ liftKm: 100n }), {}, TODAY), "lift").status, "match");
  assert.equal(find(F.evaluate(goodIN({ exports: 50n * CR + 1n, turnover: 60n * CR }), {}, TODAY), "mas").status, "no");
  assert.equal(find(F.evaluate(goodIN({ exports: 50n * CR, turnover: 60n * CR }), {}, TODAY), "mas").status, "match");
});

test("Philippine loan reads as a loan, and its news-sourced figures are marked unverified", () => {
  const r = F.evaluate({ country: "PH", phReg: "yes", phLoan: rupees(500000), phYears: 3n, phPhilexport: "yes" }, {}, TODAY);
  const sb = find(r, "sbcorp");
  assert.equal(sb.status, "match");
  assert.match(sb.benefit.text, /loan you must repay, not a grant/);
  assert.deepEqual(sb.unverified.sort(), ["sbMax", "sbMin", "sbYears"]);
  assert.equal(find(F.evaluate({ country: "PH", phReg: "yes", phLoan: rupees(20000001), phYears: 3n, phPhilexport: "yes" }, {}, TODAY), "sbcorp").status, "no");
  // IFEX is the food show: a garment maker does not match it, but does match FAME
  const g = F.evaluate({ country: "PH", phReg: "yes", phLocal: "yes", phClean: "yes", phSector: "creative", phExport: "potential" }, {}, TODAY);
  assert.equal(find(g, "ifex").status, "no");
  assert.equal(find(g, "fame").status, "match");
  assert.equal(find(g, "pavilion").benefit.amount, null);
});

// Risk 3: wrong amount — share, per-certificate cap, yearly cap left, rounding.
test("TRACE: 60% / 75%, held to the per-certificate cap and the yearly cap left", () => {
  assert.equal(find(F.evaluate(goodIN(), {}, TODAY), "trace").benefit.amount, rupees(240000)); // 60% of 4,00,000
  assert.equal(find(F.evaluate(goodIN({ traceList: "priority" }), {}, TODAY), "trace").benefit.amount, rupees(300000));
  // 75% of 40 lakh = 30 lakh, cap 25 lakh
  const big = find(F.evaluate(goodIN({ traceList: "priority", traceCost: 40n * L }), {}, TODAY), "trace").benefit;
  assert.equal(big.amount, 25n * L);
  assert.match(big.text, /cap per certificate/);
  // 23 lakh already claimed: only 2 lakh left, under the 2.4 lakh share
  const left = find(F.evaluate(goodIN({ traceClaimed: 23n * L }), {}, TODAY), "trace");
  assert.equal(left.benefit.amount, 2n * L);
  assert.match(left.benefit.text, /left of your yearly cap/);
});

test("a used-up yearly cap is a named failure, not a silent zero", () => {
  const t = find(F.evaluate(goodIN({ traceClaimed: 25n * L }), {}, TODAY), "trace");
  assert.equal(t.status, "no");
  assert.ok(t.checks.some((c) => c.ok === false && /used up/.test(c.text)));
  const l = find(F.evaluate(goodIN({ liftClaimed: 21n * L }), {}, TODAY), "lift");
  assert.equal(l.status, "no");
  assert.ok(l.checks.some((c) => /used up/.test(c.text)));
});

test("LIFT 30% capped at what is left of 20 lakh; MAS airfare 95% small, 80% medium; rounding is down", () => {
  assert.equal(find(F.evaluate(goodIN(), {}, TODAY), "lift").benefit.amount, rupees(90000));
  assert.equal(find(F.evaluate(goodIN({ liftCost: 100n * L, liftClaimed: 5n * L }), {}, TODAY), "lift").benefit.amount, 15n * L);
  assert.equal(find(F.evaluate(goodIN(), {}, TODAY), "mas").benefit.amount, rupees(76000)); // small: 95% of 80,000
  const med = goodIN({ investment: 30n * CR }); // above the small investment limit
  assert.equal(find(F.evaluate(med, {}, TODAY), "mas").benefit.amount, rupees(64000));
  // 30% of ₹0.33 = 9.9 paise -> 9 paise, never 10
  assert.equal(find(F.evaluate(goodIN({ liftCost: 33n }), {}, TODAY), "lift").benefit.amount, 9n);
  assert.equal(F.share(1n, 9500n), 0n);
});

test("a changed rate is used, flagged on the scheme, and a rate over 100% is refused", () => {
  const r = F.evaluate(goodIN(), { liftShare: 2500n }, TODAY);
  assert.equal(find(r, "lift").benefit.amount, rupees(75000));
  assert.deepEqual(find(r, "lift").changed, ["liftShare"]);
  assert.deepEqual(r.changed, ["liftShare"]);
  assert.equal(F.params({ liftShare: 20000n }).P.liftShare, 3000n);
  assert.equal(F.parseParam(F.meta("liftShare"), "101").ok, false);
  assert.equal(F.parseParam(F.meta("liftShare"), "").ok, false);
  assert.deepEqual(F.validateParams(F.params({ udyamMicroInv: 30n * CR }).P).length, 1);
});

// Risk 4: Udyam class on one test only, or with exports counted.
test("Udyam class needs BOTH tests, leaves exports out, and limits are inclusive", () => {
  const P = F.params({}).P;
  assert.equal(F.classify(25n * CR / 10n, 10n * CR, null, P).cls, "micro");
  assert.equal(F.classify(25n * CR / 10n + 1n, 10n * CR, null, P).cls, "small");       // investment crosses
  assert.equal(F.classify(1n * CR, 10n * CR + 1n, null, P).cls, "small");              // turnover crosses
  assert.equal(F.classify(1n * CR, 60n * CR, 51n * CR, P).cls, "micro");               // 9 cr without exports
  assert.equal(F.classify(1n * CR, 501n * CR, null, P).cls, "none");
  assert.equal(F.classify(126n * CR, 1n * CR, null, P).cls, "none");
  assert.ok(F.classify(1n * CR, 1n * CR, 2n * CR, P).err);
  assert.equal(F.classify(null, 1n * CR, null, P).cls, null);
  // exports counted wrongly would make this small and cut MAS airfare from... still 95%; LIFT/TRACE need MSME: a large firm fails them
  const big = F.evaluate(goodIN({ investment: 200n * CR }), {}, TODAY);
  assert.equal(find(big, "trace").status, "no");
  assert.equal(find(big, "lift").status, "no");
  assert.equal(find(big, "mas").status, "confirm"); // "other eligible exporters" is unclear for a non-MSME
});

// Risk 5: spending before the Intent-to-Claim.
test("cost paid without an Intent-to-Claim cannot be claimed; not-yet-paid says file first", () => {
  const t = find(F.evaluate(goodIN({ traceIc: "after" }), {}, TODAY), "trace");
  assert.equal(t.status, "no");
  assert.ok(t.checks.some((c) => /cannot be claimed/.test(c.text)));
  const l = find(F.evaluate(goodIN({ liftIc: "notyet" }), {}, TODAY), "lift");
  assert.equal(l.status, "match");
  assert.ok(l.checks.some((c) => /FIRST/.test(c.text)));
  assert.match(D.SCHEMES.find((s) => s.id === "lift").apply[0], /Intent-to-Claim on trade\.gov\.in BEFORE/);
});

// Risk 6: a number misread.
test("commas only as thousands separators, Indian or international", () => {
  const ok = (t, v) => { const r = F.parseAmount(t); assert.equal(r.ok, true, t); assert.equal(r.value, v, t); };
  const bad = (t) => assert.equal(F.parseAmount(t).ok, false, t);
  ok("1,50,000", 15000000n); ok("150,000", 15000000n); ok("150000", 15000000n); ok("10,00,000.5", 100000050n);
  ok("1,000,000", 100000000n); ok(" 2,500 ", 250000n); ok("", null); ok("0", 0n);
  bad("1,5"); bad("1,00,00"); bad("80,50"); bad("1.234"); bad("-5"); bad("1e5"); bad("₹100"); bad("12,34,5678"); bad(",100");
  assert.match(F.parseAmount("1,5").err, /"1,5"/);
  assert.equal(F.parseAmount("3.5", 0).ok, false);
  ok("3", 300n);
});

test("money and words print exactly", () => {
  assert.equal(F.inr(1234567891n), "₹1,23,45,678.91");
  assert.equal(F.php(2000000000n), "₱20,000,000");
  assert.equal(F.inrWords(25n * CR / 10n), "₹2.5 crore");
  assert.equal(F.inrWords(25n * L), "₹25 lakh");
  assert.equal(F.inrWords(105n * CR / 100n), "₹1.05 crore");
  assert.equal(F.pct(9500n), "95%");
  assert.equal(F.paramInput(F.meta("masTurnoverMax"), 50n * CR), "500000000");
  assert.equal(F.paramInput(F.meta("liftShare"), 3000n), "30");
});

// The empty result must not read as "nothing exists".
test("every country always lists its programmes, so an empty list cannot happen", () => {
  assert.ok(F.evaluate({ country: "IN" }, {}, TODAY).results.length >= 6);
  assert.ok(F.evaluate({ country: "PH" }, {}, TODAY).results.length >= 5);
});

// Review fixes (MSME-185 review, 29 Dec 2026).
test("a mistyped 'already claimed' is unknown, not zero: confirm, and no amount on the full cap", () => {
  const t = find(F.evaluate(goodIN({ traceClaimed: null, refused: { traceClaimed: true } }), {}, TODAY), "trace");
  assert.equal(t.status, "confirm");
  assert.equal(t.benefit.amount, null);
  assert.ok(t.checks.some((c) => c.ok === null && /already claimed was not understood/.test(c.text)));
  const l = find(F.evaluate(goodIN({ liftClaimed: null, refused: { liftClaimed: true } }), {}, TODAY), "lift");
  assert.equal(l.status, "confirm");
  assert.equal(l.benefit.amount, null);
  // a blank one still means nothing claimed yet
  assert.equal(find(F.evaluate(goodIN(), {}, TODAY), "trace").benefit.amount, rupees(240000));
});

test("a mistyped export figure leaves the Udyam class unknown, never computed with exports counted", () => {
  // 600 cr turnover, 550 cr exports: medium with exports left out, 'not an MSME' if they were counted
  const r = F.evaluate(goodIN({ turnover: 600n * CR, exports: null, refused: { exports: true } }), {}, TODAY);
  assert.equal(r.udyam.cls, null);
  assert.equal(find(r, "trace").status, "confirm");
  assert.equal(find(r, "lift").status, "confirm");
});

test("a card that does not match shows no amount as 'what you could get'", () => {
  const t = find(F.evaluate(goodIN({ traceIc: "after" }), {}, TODAY), "trace");
  assert.equal(t.status, "no");
  assert.equal(t.benefit.amount, null);
  assert.match(t.benefit.text, /^Nothing to claim/);
  const m = find(F.evaluate(goodIN({ exports: 51n * CR, turnover: 60n * CR }), {}, TODAY), "mas");
  assert.equal(m.status, "no");
  assert.equal(m.benefit.amount, null);
  assert.equal(find(F.evaluate(goodIN({ traceClaimed: 25n * L }), {}, TODAY), "trace").benefit.amount, null);
});

test("saved answers of the wrong shape are refused, not half-loaded", () => {
  for (const raw of ['{"country":"IN","fields":5}', '{"country":"IN","fields":[]}', '{"country":"PH","params":7}', '{"country":"XX"}', "[]", "null", "", "{"]) {
    assert.throws(() => F.parseSaved(raw), undefined, raw);
  }
  assert.deepEqual(F.parseSaved('{"country":"PH"}'), { country: "PH", fields: {}, params: {} });
  assert.deepEqual(F.parseSaved('{"country":"IN","fields":{"iec":"yes"},"params":{}}').fields, { iec: "yes" });
});

test("figures taken from news reports, or amended since their source, are marked 'check current rules'", () => {
  const r = F.evaluate(goodIN(), {}, TODAY);
  assert.deepEqual(find(r, "mas").unverified.sort(), ["epcMonthsMin", "masAirMS", "masAirOther", "masTurnoverMax"]);
  assert.deepEqual(find(r, "lift").unverified.sort(), ["liftAnnualCap", "liftMinKm", "liftShare"]);
  for (const m of D.PARAMS) if (/^(epmNov|epmNov2|sbcorp)$/.test(m.src)) assert.equal(m.verified, false, m.key);
});
