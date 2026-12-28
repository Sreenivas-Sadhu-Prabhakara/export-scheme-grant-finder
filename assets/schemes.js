/* Export Scheme & Grant Finder — THE data file. Every rate, cap, limit, status and source the tool uses lives here
   and nowhere else. Money: BigInt minor units (paise for INR, centavos for PHP). Shares: BigInt basis points
   (1% = 100). Change a figure here, with its source and date, when the rules change. Browser global or CommonJS. */
(function (root) {
  "use strict";
  var LAKH = 10000000n, CRORE = 1000000000n; // in paise
  var PESO = 100n;                           // centavos in ₱1

  var SRC = {
    pibEpm: { title: "PIB backgrounder, Export Promotion Mission: Building an Integrated Pathway for MSMEs in Global Trade", date: "24 Feb 2026",
      url: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/feb/doc2026224799801.pdf" },
    epmNov: { title: "Department of Commerce amends four EPM interventions (report, The Policy Edge)", date: "18 Nov 2026",
      url: "https://www.policyedge.in/p/export-promotion-mission-widens-airfare-certification-and-freight-support-for-exporters" },
    epmNov2: { title: "Centre amends rules to enhance support for exporters (IANS, The Hans India)", date: "18 Nov 2026",
      url: "https://www.thehansindia.com/business/centre-amends-rules-to-enhance-support-for-exporters-1143285" },
    dgftMas: { title: "DGFT, Market Access Support page", date: "read 29 Dec 2026", url: "https://www.dgft.gov.in/CP/?opt=market-access-support" },
    tmaClose: { title: "Department of Commerce notification No. 17/2/2021-EP (Agri.IV), foreclosing Revised TMA (reproduced by TaxGuru)", date: "25 Mar 2022",
      url: "https://taxguru.in/dgft/govt-forecloses-tma-scheme-specified-agriculture-products.html" },
    pibDeh: { title: "PIB backgrounder, Districts as Export Hubs: Taking India's Exports to Every District", date: "2 Sep 2026",
      url: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/sep/doc_9769_20260902_11373401.pdf" },
    udyam: { title: "Udyam Registration portal (limits under S.O. 1364(E), 21 Mar 2025, from 1 Apr 2025)", date: "1 Apr 2025", url: "https://udyamregistration.gov.in/" },
    citemCharter: { title: "CITEM Citizen's Charter 2026, First Edition (IFEX Philippines and Manila FAME)", date: "2026",
      url: "https://citem.gov.ph/official_content/2026-CITEM-Citizens-Charter.pdf" },
    citemPavilion: { title: "CITEM fact sheet, Philippine pavilion at CIIE 2025", date: "2025", url: "https://citem.gov.ph/files/ciie_2025_fast-facts.pdf" },
    sbcorp: { title: "SBCorp allots P20M for exporters expanding market reach (Daily Tribune)", date: "22 Jun 2026",
      url: "https://tribune.net.ph/2026/06/21/sbcorp-allots-p20m-for-exporters-expanding-market-reach" },
    sbcorpLaunch: { title: "DTI targets P12B MSME loans, launches P3B exporter fund (PNA via SunStar)", date: "13 Mar 2026",
      url: "https://www.sunstar.com.ph/cebu/dti-targets-p12b-msme-loans-launches-p3b-exporter-fund" },
    embNews: { title: "MSME support to sustain export growth momentum (The Philippine Star)", date: "2 Jun 2026",
      url: "https://www.philstar.com/metro/2026/06/02/2532087/msme-support-sustain-export-growth-momentum" },
    pttc: { title: "PTTC Global MSME Academy", date: "read 29 Dec 2026", url: "https://pttc.gov.ph" }
  };

  // Every figure a verdict or an amount depends on. unit: "inr" (paise), "php" (centavos), "pct" (bps), "km", "months", "years".
  // verified: false = the source is a news report or is truncated, or law_check (22 Dec 2026) says the figure was amended
  // on 17 Nov 2026 and must be rechecked; the UI marks it "check current rules". The full MAS/TRACE/LIFT guidelines were not read.
  var PARAMS = [
    { key: "udyamMicroInv", group: "Udyam class (India)", label: "Micro: investment up to", unit: "inr", value: 25n * CRORE / 10n, src: "udyam", verified: true },
    { key: "udyamMicroTo", group: "Udyam class (India)", label: "Micro: turnover up to", unit: "inr", value: 10n * CRORE, src: "udyam", verified: true },
    { key: "udyamSmallInv", group: "Udyam class (India)", label: "Small: investment up to", unit: "inr", value: 25n * CRORE, src: "udyam", verified: true },
    { key: "udyamSmallTo", group: "Udyam class (India)", label: "Small: turnover up to", unit: "inr", value: 100n * CRORE, src: "udyam", verified: true },
    { key: "udyamMedInv", group: "Udyam class (India)", label: "Medium: investment up to", unit: "inr", value: 125n * CRORE, src: "udyam", verified: true },
    { key: "udyamMedTo", group: "Udyam class (India)", label: "Medium: turnover up to", unit: "inr", value: 500n * CRORE, src: "udyam", verified: true },
    { key: "masAirMS", group: "MAS airfare (India)", label: "Airfare share, micro and small", unit: "pct", value: 9500n, src: "epmNov", verified: false },
    { key: "masAirOther", group: "MAS airfare (India)", label: "Airfare share, others", unit: "pct", value: 8000n, src: "epmNov", verified: false },
    { key: "masTurnoverMax", group: "MAS airfare (India)", label: "Export turnover last year, at most", unit: "inr", value: 50n * CRORE, src: "epmNov", verified: false },
    { key: "epcMonthsMin", group: "MAS airfare (India)", label: "Export Promotion Council membership, at least", unit: "months", value: 3n, src: "epmNov", verified: false },
    { key: "traceStd", group: "TRACE (India)", label: "Share, Positive List certificate", unit: "pct", value: 6000n, src: "pibEpm", verified: true },
    { key: "tracePriority", group: "TRACE (India)", label: "Share, Priority Positive List certificate", unit: "pct", value: 7500n, src: "pibEpm", verified: true },
    { key: "traceCertCap", group: "TRACE (India)", label: "Cap per certificate", unit: "inr", value: 25n * LAKH, src: "pibEpm", verified: true },
    { key: "traceAnnualCap", group: "TRACE (India)", label: "Cap per exporter per year", unit: "inr", value: 25n * LAKH, src: "pibEpm", verified: true },
    { key: "liftShare", group: "LIFT (India)", label: "Share of actual transport cost", unit: "pct", value: 3000n, src: "pibEpm", verified: false },
    { key: "liftAnnualCap", group: "LIFT (India)", label: "Cap per exporter per financial year", unit: "inr", value: 20n * LAKH, src: "pibEpm", verified: false },
    { key: "liftMinKm", group: "LIFT (India)", label: "Distance to the port, at least", unit: "km", value: 100n, src: "epmNov", verified: false },
    { key: "sbMin", group: "SB Corp exporter loan (Philippines)", label: "Smallest loan", unit: "php", value: 30000n * PESO, src: "sbcorp", verified: false },
    { key: "sbMax", group: "SB Corp exporter loan (Philippines)", label: "Largest loan", unit: "php", value: 20000000n * PESO, src: "sbcorp", verified: false },
    { key: "sbYears", group: "SB Corp exporter loan (Philippines)", label: "Years in operation for the largest loans", unit: "years", value: 2n, src: "sbcorp", verified: false }
  ];

  // The day a person last read every source above. Each scheme carries its own date too.
  var CHECKED = "2026-12-29";

  // status: "open" (the tool checks its conditions), "info" (no grant to claim: free help), "closed" (do not apply).
  var SCHEMES = [
    { id: "mas", country: "IN", status: "open", checked: CHECKED, srcs: ["pibEpm", "epmNov", "dgftMas"],
      name: "Market Access Support (MAS), Export Promotion Mission, Niryat Disha",
      what: "Support for trade fairs, buyer-seller meets, trade delegations and reverse buyer-seller meets abroad. For you as an exporter, the money that reaches you directly is airfare support when you take part in an approved MAS event.",
      apply: ["MAS works on approved proposals: an Export Promotion Council or other eligible organisation applies on trade.gov.in for the event, and the EPM Division, a Sub-Committee and the Steering Committee approve it.",
        "Ask your Export Promotion Council which of its events are approved under MAS before you book travel, and how it collects airfare claims.",
        "Keep your IEC valid and your council membership current."],
      replaces: "the Market Access Initiative (MAI)" },
    { id: "trace", country: "IN", status: "open", checked: CHECKED, srcs: ["pibEpm", "epmNov"],
      name: "TRACE: Trade Regulations, Accreditation and Compliance Enablement",
      what: "Pays part of the cost of the international testing, inspection and certification a buyer's market demands (for example CE marking, FDA, ISO, SABER/SASO; priority list: BRCGS, FSSC 22000, HACCP, MSC, ASC, SMETA).",
      apply: ["File an Intent-to-Claim on trade.gov.in BEFORE you pay for the certification.",
        "After the export, file the Reimbursement Claim on trade.gov.in with the bills and a self-certification.",
        "Check that your certificate is on the notified Positive List or Priority Positive List (the November 2026 change took the list from 462 to 600 certificates)."] },
    { id: "lift", country: "IN", status: "open", checked: CHECKED, srcs: ["pibEpm", "epmNov", "epmNov2"],
      name: "LIFT: Logistics Interventions for Freight and Transport",
      what: "Pays part of the inland freight from your premises to an ICD, CFS, seaport, air cargo complex, Land Customs Station or Integrated Check Post, if you are in a notified low-export district.",
      apply: ["File an Intent-to-Claim on trade.gov.in BEFORE you book the transport.",
        "After the export, file the Reimbursement Claim on trade.gov.in with the freight bills and a self-certification.",
        "Ask your DGFT Regional Authority whether your district is on the notified list (it covers 34 States and Union Territories since November 2026)."] },
    { id: "deh", country: "IN", status: "info", checked: CHECKED, srcs: ["pibDeh"],
      name: "Districts as Export Hubs (DEH)",
      what: "Not a grant. The government calls it a convergence framework, not a funding scheme: your District Export Promotion Committee draws up a District Export Action Plan and points exporters to central and state schemes, training and outreach.",
      apply: ["Ask your District Industries Centre or the DGFT Regional Authority for your district's export action plan and its nodal officer.",
        "Check whether your product is on your district's DEH product list; outreach and training go first to those products."] },
    { id: "mai", country: "IN", status: "closed", checked: CHECKED, srcs: ["pibEpm"],
      name: "Market Access Initiative (MAI)",
      what: "The government now calls it the erstwhile scheme and is only clearing its old arrears. Do not apply under MAI.",
      replacedBy: "mas" },
    { id: "tma", country: "IN", status: "closed", checked: CHECKED, srcs: ["tmaClose"],
      name: "Transport and Marketing Assistance (TMA) for Specified Agriculture Products",
      what: "Foreclosed by notification of 25 March 2022 so it could be redesigned. No successor under that name was found; inland freight help now comes through LIFT.",
      replacedBy: "lift" },
    { id: "ifex", country: "PH", status: "open", checked: CHECKED, srcs: ["citemCharter"],
      name: "IFEX Philippines exhibitor slot (CITEM, DTI)",
      what: "A booth at the Philippines' food and beverage trade show, run by CITEM, the DTI's trade-fair agency. The charter lists no application fee; the participation package is billed after approval.",
      apply: ["Register as an exhibitor at ifexconnect.com (\"Be an Exhibitor\").",
        "Upload: DTI or SEC registration, BIR Form 2303, Mayor's Permit, FDA License to Operate, FDA Certificate of Product Registration, company or product brochure.",
        "A new exhibitor gets a factory visit before approval."] },
    { id: "fame", country: "PH", status: "open", checked: CHECKED, srcs: ["citemCharter"],
      name: "Manila FAME exhibitor slot (CITEM, DTI)",
      what: "A booth at the Philippines' home, fashion and lifestyle (creative goods) trade show, run by CITEM. The charter lists no application fee; the participation package is billed after approval.",
      apply: ["Apply at fameplus.com (new exhibitors register; returning exhibitors log in).",
        "Have ready: Mayor's or business permit, any certifications, an email address, a website or social media page, three high-resolution photos of your newest collection.",
        "A new exhibitor gets a factory visit before approval."] },
    { id: "pavilion", country: "PH", status: "open", checked: CHECKED, srcs: ["citemPavilion", "embNews"],
      name: "Philippine pavilion at an overseas trade fair (CITEM) and EMB business matching",
      what: "CITEM books space in a Philippine pavilion at fairs abroad and invites MSMEs; slots are limited and go first come, first served by the pavilion's product focus. The DTI Export Marketing Bureau runs business matching and missions. No published subsidy figure was found.",
      apply: ["Ask CITEM for its overseas fair calendar and what the pavilion package costs you.",
        "Ask the DTI Export Marketing Bureau or your DTI provincial office about business matching and missions for your product."] },
    { id: "sbcorp", country: "PH", status: "open", checked: CHECKED, srcs: ["sbcorp", "sbcorpLaunch"],
      name: "SB Corp Export Business Expansion Financing (DTI)",
      what: "A LOAN, not a grant: from the ₱3 billion exporter facility available since 12 March 2026, for production expansion and equipment upgrades. The interest rate for this facility was not published in the sources found.",
      apply: ["Apply to SB Corporation (Small Business Corporation, a DTI agency) or through your DTI provincial office.",
        "A news report says endorsement needs an active PHILEXPORT membership: ask SB Corp whether that applies to you."] },
    { id: "pttc", country: "PH", status: "info", checked: CHECKED, srcs: ["pttc", "embNews"],
      name: "Export training and counselling (PTTC-GMEA and DTI-EMB)",
      what: "Not a grant. Free or low-cost export-readiness training (PTTC Global MSME Academy), export counselling, and DTI help with Halal certification.",
      apply: ["See pttc.gov.ph for export courses, or ask the DTI Export Marketing Bureau or your Negosyo Center."] }
  ];

  var api = { SRC: SRC, PARAMS: PARAMS, SCHEMES: SCHEMES, CHECKED: CHECKED, LAKH: LAKH, CRORE: CRORE, PESO: PESO };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SchemeData = api;
})(this);
