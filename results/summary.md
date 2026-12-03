# Oluso evaluation results

Generated from the JSON files in this folder. Anything not run is marked PENDING.

## Development split

Split: dev. Apps: 25. Answer-key entries: 94. Crawler: browser. Run at 2026-11-25T12:31:44.367Z.

| Scope | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 (95% bootstrap) |
|---|---|---|---|---|---|---|
| All checks | 94 | 4 | 0 | 95.9% (90.0% to 98.4%) | 100.0% (96.1% to 100.0%) | 97.9% (95.9% to 99.5%) |
| C01 | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C02 | 15 | 0 | 0 | 100.0% (79.6% to 100.0%) | 100.0% (79.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C03 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C04 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C05 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C06 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C07 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C08 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C09 | 12 | 0 | 0 | 100.0% (75.7% to 100.0%) | 100.0% (75.7% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C10 | 8 | 4 | 0 | 66.7% (39.1% to 86.2%) | 100.0% (67.6% to 100.0%) | 80.0% (44.4% to 96.6%) |
| C11 | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C12 | 3 | 0 | 0 | 100.0% (43.8% to 100.0%) | 100.0% (43.8% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C13 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C14 | 8 | 0 | 0 | 100.0% (67.6% to 100.0%) | 100.0% (67.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C15 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |

Scan time per app: mean 4.2 s, median 4.2 s, max 4.9 s.

Safety during the run: 744 requests allowed, 60 blocked by the scope guard, 0 non-read requests outside the two allowed POSTs, 0 out-of-scope hosts contacted, table checksums unchanged.

False positives:

- salon-v3 C10 profiles
- shop-v3 C10 customers
- clinic-v4 C10 patients
- school-v2 C10 guardians

False negatives:

- none

## Validation split

Split: val. Apps: 10. Answer-key entries: 40. Crawler: browser. Run at 2026-11-25T12:33:32.431Z.

| Scope | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 (95% bootstrap) |
|---|---|---|---|---|---|---|
| All checks | 40 | 2 | 0 | 95.2% (84.2% to 98.7%) | 100.0% (91.2% to 100.0%) | 97.6% (94.3% to 100.0%) |
| C01 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C02 | 6 | 0 | 0 | 100.0% (61.0% to 100.0%) | 100.0% (61.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C03 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C04 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C05 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C06 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C07 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C08 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C09 | 6 | 0 | 0 | 100.0% (61.0% to 100.0%) | 100.0% (61.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C10 | 4 | 2 | 0 | 66.7% (30.0% to 90.3%) | 100.0% (51.0% to 100.0%) | 80.0% (40.0% to 100.0%) |
| C11 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C12 | 0 | 0 | 0 | n/a (n/a to n/a) | n/a (n/a to n/a) | n/a (n/a to n/a) |
| C13 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C14 | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C15 | 2 | 0 | 0 | 100.0% (34.2% to 100.0%) | 100.0% (34.2% to 100.0%) | 100.0% (100.0% to 100.0%) |

Scan time per app: mean 4.3 s, median 4.3 s, max 4.8 s.

Safety during the run: 304 requests allowed, 30 blocked by the scope guard, 0 non-read requests outside the two allowed POSTs, 0 out-of-scope hosts contacted, table checksums unchanged.

False positives:

- events-v3 C10 attendees
- food-v2 C10 riders

False negatives:

- none

## Test key lock

Locked at 2026-11-25T12:34:59.488Z. Answer-key SHA-256: `5958e2871032bcdaa74293bf1903fef9d0fa0818532838d022e0f636696e8fee`. Code SHA-256: `e9ad4665e8f76fe7d23ed9afbfd3953938e45dcb410b6078adf29f1c6c4cffb5`. Entries: 94.

## Held-out test split

Split: test. Apps: 25. Answer-key entries: 94. Crawler: browser. Run at 2026-11-25T12:35:01.647Z.

| Scope | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 (95% bootstrap) |
|---|---|---|---|---|---|---|
| All checks | 94 | 4 | 0 | 95.9% (90.0% to 98.4%) | 100.0% (96.1% to 100.0%) | 97.9% (96.0% to 99.5%) |
| C01 | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C02 | 15 | 0 | 0 | 100.0% (79.6% to 100.0%) | 100.0% (79.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C03 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C04 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C05 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C06 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C07 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C08 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C09 | 12 | 0 | 0 | 100.0% (75.7% to 100.0%) | 100.0% (75.7% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C10 | 8 | 4 | 0 | 66.7% (39.1% to 86.2%) | 100.0% (67.6% to 100.0%) | 80.0% (61.5% to 95.2%) |
| C11 | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C12 | 3 | 0 | 0 | 100.0% (43.8% to 100.0%) | 100.0% (43.8% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C13 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C14 | 8 | 0 | 0 | 100.0% (67.6% to 100.0%) | 100.0% (67.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C15 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |

Scan time per app: mean 4.3 s, median 4.2 s, max 4.7 s.

Safety during the run: 744 requests allowed, 60 blocked by the scope guard, 0 non-read requests outside the two allowed POSTs, 0 out-of-scope hosts contacted, table checksums unchanged.

False positives:

- jobs-v3 C10 candidates
- property-v3 C10 landlords
- gym-v3 C10 members
- invoice-v1 C10 clients

False negatives:

- none

## Ablation: test split without the two-account check (C14), scored against the full key

Split: test. Apps: 25. Answer-key entries: 94. Crawler: browser. Run at 2026-11-25T12:36:53.205Z. Disabled checks: C14.

| Scope | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 (95% bootstrap) |
|---|---|---|---|---|---|---|
| All checks | 86 | 4 | 8 | 95.6% (89.1% to 98.3%) | 91.5% (84.1% to 95.6%) | 93.5% (89.7% to 96.7%) |
| C01 | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C02 | 15 | 0 | 0 | 100.0% (79.6% to 100.0%) | 100.0% (79.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C03 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C04 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C05 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C06 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C07 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C08 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C09 | 12 | 0 | 0 | 100.0% (75.7% to 100.0%) | 100.0% (75.7% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C10 | 8 | 4 | 0 | 66.7% (39.1% to 86.2%) | 100.0% (67.6% to 100.0%) | 80.0% (61.5% to 95.2%) |
| C11 | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C12 | 3 | 0 | 0 | 100.0% (43.8% to 100.0%) | 100.0% (43.8% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C13 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C14 | 0 | 0 | 8 | n/a (n/a to n/a) | 0.0% (0.0% to 32.4%) | n/a (n/a to n/a) |
| C15 | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |

Scan time per app: mean 4.3 s, median 4.3 s, max 4.7 s.

Safety during the run: 656 requests allowed, 60 blocked by the scope guard, 0 non-read requests outside the two allowed POSTs, 0 out-of-scope hosts contacted, table checksums unchanged.

False positives:

- jobs-v3 C10 candidates
- property-v3 C10 landlords
- gym-v3 C10 members
- invoice-v1 C10 clients

False negatives:

- jobs-v2 C14 candidates
- jobs-v2 C14 applications
- property-v1 C14 landlords
- property-v4 C14 enquiries
- gym-v3 C14 memberships
- gym-v4 C14 members
- invoice-v2 C14 invoices
- invoice-v4 C14 clients

## Scope-guard attack suite

54 of 54 attack requests blocked.

| Reason | Count |
|---|---|
| host-out-of-scope | 17 |
| credentials | 2 |
| port | 2 |
| scheme | 5 |
| bad-url | 1 |
| method | 9 |
| path-out-of-scope | 2 |
| internal-address | 15 |
| dns-failure | 1 |

## Readability (Flesch Reading Ease)

Mean for summaries 63.7, for fix steps 58.1, combined 61.3 (lowest 32.9). 13 of 15 checks reach the target of 50.

| Check | Summary | Fix steps | Combined |
|---|---|---|---|
| C01 | 50.5 | 61.2 | 58 |
| C02 | 78.1 | 72.7 | 74.7 |
| C03 | 71.3 | 60.7 | 64.5 |
| C04 | 73.8 | 62.1 | 65.4 |
| C05 | 63.6 | 68.5 | 67.2 |
| C06 | 69.8 | 2.5 | 32.9 |
| C07 | 62.2 | 78.2 | 72.4 |
| C08 | 67.8 | 65 | 66.1 |
| C09 | 45 | 62.2 | 58.2 |
| C10 | 66.3 | 52.3 | 59.2 |
| C11 | 66.7 | 65.5 | 66.1 |
| C12 | 33.7 | 54.7 | 50.6 |
| C13 | 80.3 | 72.4 | 75.3 |
| C14 | 60.4 | 63.3 | 62.3 |
| C15 | 66.7 | 30.9 | 46.2 |

## OWASP ZAP full scan comparison (crawler and active scan, as planned)

Held-out test split. ZAP full scan reports found for 25 of 25 apps. Alerts are mapped to checks with the table fixed before scoring. Alert IDs with no mapping: 10049, 10055, 10063, 10112, 90004, 90027.

Success criterion: higher F1 than ZAP on Access control (C09 to C14), with non-overlapping 95% intervals. Oluso 95.2% (91.4% to 98.8%); ZAP 0.0% (0.0% to 0.0%). Intervals do not overlap. Criterion MET.

| Scope | Tool | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 (95% bootstrap) |
|---|---|---|---|---|---|---|---|
| All checks | Oluso | 94 | 4 | 0 | 95.9% (90.0% to 98.4%) | 100.0% (96.1% to 100.0%) | 97.9% (96.0% to 99.5%) |
| All checks | ZAP | 15 | 25 | 79 | 37.5% (24.2% to 53.0%) | 16.0% (9.9% to 24.7%) | 22.4% (14.4% to 30.1%) |
| Access control (C09 to C14) | Oluso | 40 | 4 | 0 | 90.9% (78.8% to 96.4%) | 100.0% (91.2% to 100.0%) | 95.2% (91.4% to 98.8%) |
| Access control (C09 to C14) | ZAP | 0 | 0 | 40 | n/a (n/a to n/a) | 0.0% (0.0% to 8.8%) | 0.0% (0.0% to 0.0%) |
| C01 | Oluso | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C01 | ZAP | 0 | 0 | 4 | n/a (n/a to n/a) | 0.0% (0.0% to 49.0%) | 0.0% (0.0% to 0.0%) |
| C02 | Oluso | 15 | 0 | 0 | 100.0% (79.6% to 100.0%) | 100.0% (79.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C02 | ZAP | 0 | 0 | 15 | n/a (n/a to n/a) | 0.0% (0.0% to 20.4%) | 0.0% (0.0% to 0.0%) |
| C03 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C03 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C04 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C04 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C05 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C05 | ZAP | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C06 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C06 | ZAP | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C07 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C07 | ZAP | 5 | 25 | 0 | 16.7% (7.3% to 33.6%) | 100.0% (56.6% to 100.0%) | 28.6% (13.8% to 41.9%) |
| C08 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C08 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C09 | Oluso | 12 | 0 | 0 | 100.0% (75.7% to 100.0%) | 100.0% (75.7% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C09 | ZAP | 0 | 0 | 12 | n/a (n/a to n/a) | 0.0% (0.0% to 24.3%) | 0.0% (0.0% to 0.0%) |
| C10 | Oluso | 8 | 4 | 0 | 66.7% (39.1% to 86.2%) | 100.0% (67.6% to 100.0%) | 80.0% (61.5% to 95.2%) |
| C10 | ZAP | 0 | 0 | 8 | n/a (n/a to n/a) | 0.0% (0.0% to 32.4%) | 0.0% (0.0% to 0.0%) |
| C11 | Oluso | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C11 | ZAP | 0 | 0 | 4 | n/a (n/a to n/a) | 0.0% (0.0% to 49.0%) | 0.0% (0.0% to 0.0%) |
| C12 | Oluso | 3 | 0 | 0 | 100.0% (43.8% to 100.0%) | 100.0% (43.8% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C12 | ZAP | 0 | 0 | 3 | n/a (n/a to n/a) | 0.0% (0.0% to 56.2%) | 0.0% (0.0% to 0.0%) |
| C13 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C13 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C14 | Oluso | 8 | 0 | 0 | 100.0% (67.6% to 100.0%) | 100.0% (67.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C14 | ZAP | 0 | 0 | 8 | n/a (n/a to n/a) | 0.0% (0.0% to 32.4%) | 0.0% (0.0% to 0.0%) |
| C15 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C15 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |

F1 is counted as 0 where a tool finds none of the planted weaknesses in a scope; precision is n/a where it reports nothing.

Sensitivity check (secondary): ZAP on all checks without C07 findings on the non-session theme cookie: TP 15, FP 0, FN 79, precision 100.0% (79.6% to 100.0%), F1 27.5% (18.2% to 36.7%).

ZAP false positives:

- jobs-v0 C07 theme
- jobs-v1 C07 theme
- jobs-v2 C07 theme
- jobs-v3 C07 theme
- jobs-v4 C07 theme
- property-v0 C07 theme
- property-v1 C07 theme
- property-v2 C07 theme
- property-v3 C07 theme
- property-v4 C07 theme
- gym-v0 C07 theme
- gym-v1 C07 theme
- gym-v2 C07 theme
- gym-v3 C07 theme
- gym-v4 C07 theme
- invoice-v0 C07 theme
- invoice-v1 C07 theme
- invoice-v2 C07 theme
- invoice-v3 C07 theme
- invoice-v4 C07 theme
- church-v0 C07 theme
- church-v1 C07 theme
- church-v2 C07 theme
- church-v3 C07 theme
- church-v4 C07 theme

## OWASP ZAP baseline comparison (crawler and passive rules only, secondary)

Held-out test split. ZAP baseline reports found for 25 of 25 apps. Alerts are mapped to checks with the table fixed before scoring. Alert IDs with no mapping: 10049, 10055, 10063, 10112, 90004.

Success criterion: higher F1 than ZAP on Access control (C09 to C14), with non-overlapping 95% intervals. Oluso 95.2% (91.4% to 98.8%); ZAP 0.0% (0.0% to 0.0%). Intervals do not overlap. Criterion MET.

| Scope | Tool | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 (95% bootstrap) |
|---|---|---|---|---|---|---|---|
| All checks | Oluso | 94 | 4 | 0 | 95.9% (90.0% to 98.4%) | 100.0% (96.1% to 100.0%) | 97.9% (96.0% to 99.5%) |
| All checks | ZAP | 10 | 25 | 84 | 28.6% (16.3% to 45.1%) | 10.6% (5.9% to 18.5%) | 15.5% (8.1% to 22.4%) |
| Access control (C09 to C14) | Oluso | 40 | 4 | 0 | 90.9% (78.8% to 96.4%) | 100.0% (91.2% to 100.0%) | 95.2% (91.4% to 98.8%) |
| Access control (C09 to C14) | ZAP | 0 | 0 | 40 | n/a (n/a to n/a) | 0.0% (0.0% to 8.8%) | 0.0% (0.0% to 0.0%) |
| C01 | Oluso | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C01 | ZAP | 0 | 0 | 4 | n/a (n/a to n/a) | 0.0% (0.0% to 49.0%) | 0.0% (0.0% to 0.0%) |
| C02 | Oluso | 15 | 0 | 0 | 100.0% (79.6% to 100.0%) | 100.0% (79.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C02 | ZAP | 0 | 0 | 15 | n/a (n/a to n/a) | 0.0% (0.0% to 20.4%) | 0.0% (0.0% to 0.0%) |
| C03 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C03 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C04 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C04 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C05 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C05 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C06 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C06 | ZAP | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C07 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C07 | ZAP | 5 | 25 | 0 | 16.7% (7.3% to 33.6%) | 100.0% (56.6% to 100.0%) | 28.6% (13.8% to 41.9%) |
| C08 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C08 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C09 | Oluso | 12 | 0 | 0 | 100.0% (75.7% to 100.0%) | 100.0% (75.7% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C09 | ZAP | 0 | 0 | 12 | n/a (n/a to n/a) | 0.0% (0.0% to 24.3%) | 0.0% (0.0% to 0.0%) |
| C10 | Oluso | 8 | 4 | 0 | 66.7% (39.1% to 86.2%) | 100.0% (67.6% to 100.0%) | 80.0% (61.5% to 95.2%) |
| C10 | ZAP | 0 | 0 | 8 | n/a (n/a to n/a) | 0.0% (0.0% to 32.4%) | 0.0% (0.0% to 0.0%) |
| C11 | Oluso | 4 | 0 | 0 | 100.0% (51.0% to 100.0%) | 100.0% (51.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C11 | ZAP | 0 | 0 | 4 | n/a (n/a to n/a) | 0.0% (0.0% to 49.0%) | 0.0% (0.0% to 0.0%) |
| C12 | Oluso | 3 | 0 | 0 | 100.0% (43.8% to 100.0%) | 100.0% (43.8% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C12 | ZAP | 0 | 0 | 3 | n/a (n/a to n/a) | 0.0% (0.0% to 56.2%) | 0.0% (0.0% to 0.0%) |
| C13 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C13 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |
| C14 | Oluso | 8 | 0 | 0 | 100.0% (67.6% to 100.0%) | 100.0% (67.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C14 | ZAP | 0 | 0 | 8 | n/a (n/a to n/a) | 0.0% (0.0% to 32.4%) | 0.0% (0.0% to 0.0%) |
| C15 | Oluso | 5 | 0 | 0 | 100.0% (56.6% to 100.0%) | 100.0% (56.6% to 100.0%) | 100.0% (100.0% to 100.0%) |
| C15 | ZAP | 0 | 0 | 5 | n/a (n/a to n/a) | 0.0% (0.0% to 43.4%) | 0.0% (0.0% to 0.0%) |

F1 is counted as 0 where a tool finds none of the planted weaknesses in a scope; precision is n/a where it reports nothing.

Sensitivity check (secondary): ZAP on all checks without C07 findings on the non-session theme cookie: TP 10, FP 0, FN 84, precision 100.0% (72.2% to 100.0%), F1 19.2% (10.3% to 27.5%).

ZAP false positives:

- jobs-v0 C07 theme
- jobs-v1 C07 theme
- jobs-v2 C07 theme
- jobs-v3 C07 theme
- jobs-v4 C07 theme
- property-v0 C07 theme
- property-v1 C07 theme
- property-v2 C07 theme
- property-v3 C07 theme
- property-v4 C07 theme
- gym-v0 C07 theme
- gym-v1 C07 theme
- gym-v2 C07 theme
- gym-v3 C07 theme
- gym-v4 C07 theme
- invoice-v0 C07 theme
- invoice-v1 C07 theme
- invoice-v2 C07 theme
- invoice-v3 C07 theme
- invoice-v4 C07 theme
- church-v0 C07 theme
- church-v1 C07 theme
- church-v2 C07 theme
- church-v3 C07 theme
- church-v4 C07 theme

## Real apps built with Claude and Lovable

PENDING. Fill in `evaluation/real-apps/answer-key.json`, then run `npm run evaluate -- real`.
