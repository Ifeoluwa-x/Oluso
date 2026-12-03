# Deviations from the design in Chapter Three

For the Deviations table in Chapter Four. Each entry says what changed, why, and its effect on the results.

| # | Design (Chapter Three) | What was built | Reason | Effect |
|---|---|---|---|---|
| 1 | Testbed backend served by PostgREST | A small Supabase-compatible gateway written for the testbed (REST, auth, storage, Firebase RTDB and Firestore endpoints) on real PostgreSQL | Downloading PostgREST was not possible in the build environment, and a gateway in TypeScript keeps the testbed in one language | Row-level security is still enforced by PostgreSQL roles (`anon`, `authenticated`, `service_role`) and real policies. Only the eq filter of PostgREST's query language is supported |
| 2 | Crawler and checks as two components | One scanner package with separate crawler, passive and active modules | Simpler wiring; the modules keep the same boundaries | None on results |
| 3 | OWASP ZAP run with crawler and active scan | Run on 30 November 2026 in Docker on the author's laptop, scored against the locked test key with the mapping fixed before scoring. The first harness gave the ZAP container no route to the testbed (which listens on 127.0.0.1) and ignored ZAP failures, so it was corrected before any ZAP result was used: host networking, a reachability check per app, and a stop on missing or empty reports. The baseline (passive) run was done first; the full scan with the active scan, as planned, is scored separately with `--full`, and the summary reports both | Docker was not available in the original build environment, and the first script could not have reached the testbed | Baseline: RQ1 criterion met on C09 to C14. Full scan: PENDING until run |
| 4 | Scope guard allows only verified domains | Evaluation mode (`OLUSO_TESTBED=1`) lets the guard resolve `*.oluso.test` hosts to the local testbed, and accepts the testbed's fixed verification file | The testbed hosts are not real DNS names | Off by default. Internal-address blocking still applies to every other host |
| 5 | ERD has no sessions table | `sessions` table added | Server-side sign-out and session expiry | None on results |
| 6 | `report_pdf_key` stores a generated PDF | PDF is generated on request; the column is kept but unused | Avoids object storage for a small deployment | None on results |
| 7 | Testbed fixed before development | During development on the dev split, the Firebase template's bundle was found not to reference its private API route, so the planted C13 weakness could not be discovered by any scanner. The bundle was corrected before the validation run | A testbed defect, not a scanner change | Affects only Firebase apps. Found and fixed on the dev split, before validation and before the test key was locked |
| 8 | C10 "likely writable" | Inferred, never tested by writing: raised when an anonymously readable table shows records from two or more owners | A write test would break the read-only rule (NFR1) | Tables with an open read policy but closed writes are reported as likely writable. This gave 4 false positives on the test split (precision for C10: 66.7%) |
| 9 | C14 for any backend | Automated for Supabase only. Firebase apps get a manual-review note | The Firebase sign-in flow is not reproduced in the testbed | No C14 entries exist for Firebase apps in the answer key |
| 10 | Not in the design | Ownership is re-checked before every scan | The approved UI draft promises it; it closes the gap where a domain changes hands after verification | One extra DNS or HTTP request per scan |
| 11 | Not in the design | Activity page that lists the audit log (FR13) | Makes the audit trail visible to the user | None on results |
| 12 | Personal-data rule for C09 | C09 is raised only when an exposed table holds personal data or an ownership column; a public catalogue table is recorded as a note | A public price list is not a weakness | Avoids false positives on public tables |

Notes for Chapter Five:

- In browser mode, requests that the page itself makes to the backend during the crawl are blocked, because the backend host is added to the scope only after it has been detected. These appear as blocked requests in the safety record (60 on the test split). They are the scope guard working, not errors.
- The testbed and the scanner were written by the same person, so the synthetic results are an upper bound. The real-app evaluation exists to test this.
