# Export scheme and grant finder

A free, single-page tool that checks an export business against the government programmes that pay for market access,
certification and freight, in **India** and the **Philippines**. For each programme it shows the conditions it checked
(met, not met, or "you must confirm"), the amount you could claim where the rule fixes one, how to apply, and the source and
date behind every figure. Part of **Open MSME**, open-source tools for micro and small businesses in India and the Philippines.

## What it does

- **India, Export Promotion Mission (Niryat Disha).** Market Access Support (MAS) airfare support for approved trade fairs
  and buyer-seller meets, TRACE certification support, and LIFT inland-freight support. It works out the amount, applying the
  share, the per-certificate cap and what is left of the yearly cap after your earlier claims.
- **India, status of older schemes.** The Market Access Initiative (MAI) is shown as closed (replaced by MAS),
  and Transport and Marketing Assistance (TMA) as foreclosed (25 March 2022). Districts as Export Hubs is shown as free
  district-level help, **not** a grant.
- **India, Udyam class.** Both tests (investment and turnover), with export turnover left out, under the limits in force from
  1 April 2025. The class decides the 95% / 80% MAS airfare share and whether TRACE and LIFT apply.
- **Philippines.** CITEM exhibitor slots at IFEX Philippines and Manila FAME (conditions from CITEM's 2026 Citizen's Charter),
  CITEM's overseas Philippine pavilions and DTI-EMB business matching, the SB Corp Export Business Expansion Financing loan
  (shown as a loan, not a grant), and PTTC / DTI-EMB training.
- Every rate and limit is editable in a "Rates and limits used" panel. A changed figure is named above the results, and on each scheme whose own rates or caps it changes.
- Answers are kept in this browser (localStorage) and can be printed or saved as PDF.

## Who it's for

SME exporters, and the people who help them (export councils, district industry centres, consultants), who want to know which
market-development schemes to ask about, and what to have ready, before they spend money.

## Rules it implements

Every figure lives in one file, `assets/schemes.js`, with its source. Sources read on 29 December 2026.

| Rule | Figure used | Source (date) |
|---|---|---|
| MAI is the "erstwhile" scheme; only arrears are being cleared. MAS replaces it | MAS: trade fairs, BSMs, delegations up to ₹5 crore per event, RBSMs ₹10 crore; airfare support to MSMEs; proposal-based approval on trade.gov.in | [PIB backgrounder, Export Promotion Mission](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/feb/doc2026224799801.pdf) (24 Feb 2026); [DGFT MAS page](https://www.dgft.gov.in/CP/?opt=market-access-support) |
| MAS airfare, as amended (**check current rules: news reports**) | Up to 95% micro and small, 80% others; preceding-year export turnover at most ₹50 crore (was ₹75 lakh); Export Promotion Council membership at least 3 months (was 6) | [The Policy Edge](https://www.policyedge.in/p/export-promotion-mission-widens-airfare-certification-and-freight-support-for-exporters) (18 Nov 2026); [IANS / The Hans India](https://www.thehansindia.com/business/centre-amends-rules-to-enhance-support-for-exporters-1143285) (18 Nov 2026) |
| TRACE | MSME exporters with valid IEC and Udyam; 60% of cost net of taxes (75% on the Priority Positive List), at most ₹25 lakh per certificate and ₹25 lakh per exporter per year; Intent-to-Claim on trade.gov.in before the service | PIB backgrounder (24 Feb 2026); list widened from 462 to 600 certificates: The Policy Edge (18 Nov 2026) |
| LIFT | MSME exporters of notified products from notified districts; 30% of actual transport cost, at most ₹20 lakh per exporter per financial year (**check current rules**: amended 17 Nov 2026, no amended figure found); Intent-to-Claim before the service | PIB backgrounder (24 Feb 2026) |
| LIFT, as amended (**check current rules: news reports**) | Minimum distance 100 km (was 200); waterways added; LCS and ICP count as ports; air freight only from the North-Eastern Region, Jammu and Kashmir and Ladakh; all merchandise except a negative list; 34 States/UTs | The Policy Edge; IANS / The Hans India (18 Nov 2026) |
| TMA foreclosed | Notification No. 17/2/2021-EP (Agri.IV) | [TaxGuru reproduction](https://taxguru.in/dgft/govt-forecloses-tma-scheme-specified-agriculture-products.html) (25 Mar 2022) |
| Districts as Export Hubs | "A convergence framework, not a funding scheme"; DEPCs prepare District Export Action Plans | [PIB backgrounder, Districts as Export Hubs](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/sep/doc_9769_20260902_11373401.pdf) (2 Sep 2026) |
| MSME class, S.O. 1364(E) of 21 Mar 2025 | Micro ≤ ₹2.5 cr investment and ≤ ₹10 cr turnover; small ≤ ₹25 cr / ₹100 cr; medium ≤ ₹125 cr / ₹500 cr; exports left out of turnover; registration free | [udyamregistration.gov.in](https://udyamregistration.gov.in/) (from 1 Apr 2025) |
| CITEM IFEX Philippines and Manila FAME | Duly registered manufacturing, export or trading firm; locally made products; no pending complaints, no CITEM arrears, not on DTI watchlist; at least 1 year direct exports or export potential; IFEX documents include FDA LTO and CPR | [CITEM Citizen's Charter 2026](https://citem.gov.ph/official_content/2026-CITEM-Citizens-Charter.pdf) (2026, first edition) |
| CITEM overseas pavilions | Limited slots, first come first served by product focus; no subsidy figure found | [CITEM CIIE 2025 fact sheet](https://citem.gov.ph/files/ciie_2025_fast-facts.pdf) (2025); [Philippine Star](https://www.philstar.com/metro/2026/06/02/2532087/msme-support-sustain-export-growth-momentum) (2 Jun 2026) |
| SB Corp Export Business Expansion Financing (**unverified: news report**) | ₱30,000 to ₱20,000,000; at least 2 years in operation for the top tier; PHILEXPORT endorsement reported | [Daily Tribune](https://tribune.net.ph/2026/06/21/sbcorp-allots-p20m-for-exporters-expanding-market-reach) (22 Jun 2026); [PNA via SunStar](https://www.sunstar.com.ph/cebu/dti-targets-p12b-msme-loans-launches-p3b-exporter-fund) (13 Mar 2026) |

## Install and run

A static page: no build step, no dependencies, no network calls.

```sh
python3 -m http.server 8137
```

Then open <http://localhost:8137/>. Tests (Node 20 or later): `node --test`.

## Scope and accuracy

- **It does not make anyone eligible.** "Matches" means every condition the tool can check from your answers is met.
  The agency decides. Conditions only an official list can settle (a notified district, the TRACE certificate lists, the LIFT
  negative list, whether an event is approved under MAS) are shown as "?" until you confirm them.
- **Amounts are ceilings worked from the published shares and caps.** They are rounded down to the paisa. Per-event and
  per-person MAS limits, the ₹5 / ₹10 crore event budgets, and other conditions in the full scheme guidelines are **not**
  checked. The MAS, TRACE and LIFT guidelines on trade.gov.in were not read in full. The figures come from the PIB backgrounder
  and reports of the November 2026 amendments.
- **Not confirmed:** whether a non-MSME can get the 80% MAS airfare share ("other eligible exporters" is not defined in
  the sources read); the SB Corp interest rate, term and full eligibility; CITEM participation package prices; any
  Philippine subsidy amounts. Figures taken only from news reports (the November 2026 MAS and LIFT terms, the SB Corp loan), and the LIFT share and cap that
  were amended with no amended figure found, are marked "check current rules" in the page.
- **Not covered:** India's export-credit interventions under Niryat Protsahan (interest subvention, collateral support,
  factoring), the INSIGHT and FLOW interventions (for institutions, not individual exporters), state government schemes, and
  regional DTI programmes.
- **Data stays on your device.** Answers are saved in this browser's localStorage under `omsme-esgf-v1`. Anyone who uses this
  browser profile on this device can read them. Nothing is sent anywhere. Different devices do not sync.

MIT licensed.
