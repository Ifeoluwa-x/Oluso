# Oluso

Oluso is an automated security check for web apps built with AI tools such as Lovable, Bolt, v0 and Claude. Someone who built an app proves they own its domain, starts a scan, and gets a plain-language report. The report rates each finding, maps it to the OWASP Top 10:2025 and the Nigeria Data Protection Act (NDPA) 2023, and explains how to fix it.

Scans only read. Every request goes through a scope guard that refuses:

1. any host other than the verified domain and the backend it uses (Supabase or Firebase);
2. internal, private and cloud-metadata addresses;
3. any method other than GET, HEAD and OPTIONS, except two read-only POSTs (Supabase sign-in for the test accounts, and storage file listing).

This README covers:

1. what is in the repository and how a scan flows through it;
2. how to install and run it;
3. how to present the demo;
4. the web interface;
5. the checks, the evaluation and the ZAP comparison;
6. deployment and security.

## 1. The codebase

Everything is TypeScript in one npm workspace. Node 22.18 or later runs the `.ts` files directly, so only the web app has a build step.

### Apps

| Path | What it does |
|---|---|
| `apps/api` | Hono API on port 4000. Accounts and sessions, domains and ownership verification, scans, reports, PDF export and the audit log. Runs database migrations with `npm run db:migrate`. |
| `apps/worker` | BullMQ worker. Takes scan jobs from Redis, re-checks ownership, runs the scanner and stores the report. Deletes test-account passwords when the scan ends. |
| `apps/web` | Next.js 16 web app on port 3000. Calls the API through its own `/api` path, so the browser only talks to one origin. |

### Packages

| Path | What it does |
|---|---|
| `packages/catalogue` | The 15 checks (C01 to C15) as data: title, OWASP Top 10:2025, CWE and NDPA mapping, severity rule and plain-language fix steps. |
| `packages/scope-guard` | Domain verification (DNS TXT record or file), address policy, DNS pinning, rate limiting (5 requests per second by default) and the guarded HTTP client every request goes through. |
| `packages/scanner` | The crawler (headless Chrome through Playwright, or plain HTTP with `--http`) and the passive and active checks. |
| `packages/reporting` | Severity rating, OWASP and NDPA mapping, finding fingerprints, the new / still there / fixed comparison between scans, fix snippets, readability scoring and the PDF. |
| `packages/db` | Drizzle schema and migrations, and the AES-256-GCM box that encrypts test-account passwords. |
| `packages/testbed` | The synthetic testbed: 60 practice apps built from 12 templates, served on real PostgreSQL with row-level security, plus the answer key of planted weaknesses. |
| `packages/evaluation` | The evaluation harness: scoring, Wilson and bootstrap intervals, the test-key lock, the ablation, the safety suite, the ZAP mapping and comparison, and the real-app runner. |

### Other folders

| Path | What it holds |
|---|---|
| `results` | Evaluation output: `summary.md`, one JSON file per run, ZAP reports and `figures/`. |
| `evaluation/real-apps` | Prompts, templates and instructions for the Claude and Lovable case series. |
| `scripts` | Local PostgreSQL helper, the two ZAP scripts and the figure generator. |
| `deploy` | Dockerfiles for the API, worker and web app. |
| `DEVIATIONS.md` | Every recorded change from the design in the project report. |

### How a scan flows

1. The user adds a domain in the web app. The API stores it with a random verification token.
2. The user proves ownership with a DNS TXT record or a file at `/.well-known/oluso-verify.txt`. The API checks it.
3. The user starts a scan, optionally with two test accounts. The API checks rate limits, encrypts the test-account passwords and puts a job on the Redis queue.
4. The worker picks up the job and runs these stages, which the web app shows live:
   1. re-checks ownership;
   2. crawls the app and collects scripts and network requests;
   3. runs the checks on what visitors receive (C01 to C08);
   4. runs the backend checks (C09 to C13, C15);
   5. runs the two-account test (C14), if accounts were given;
   6. writes the report.
5. The reporting package rates each finding, maps it, compares it with the previous scan of the same domain, and stores the report. The web app shows it, and the API can export it as a PDF.

## 2. Install and run

You need Node 22.18 or later, Docker (for PostgreSQL, Redis and ZAP) and Google Chrome or Chromium.

### First time

```bash
npm install
cp .env.example .env
openssl rand -hex 32          # paste the result into ENCRYPTION_KEY in .env
docker compose up -d postgres redis
set -a && . ./.env && set +a
npm run db:migrate
```

On Linux, if Docker says "permission denied", run `sudo usermod -aG docker $USER`, then log out and back in.

### Every time

Open three terminals. In each one, run `cd` to the project and `set -a && . ./.env && set +a`, then start one part per terminal:

| Terminal | Command | Ready when you see |
|---|---|---|
| 1 | `npm run dev:api` | `Oluso API listening on port 4000` |
| 2 | `npm run dev:worker` | `Oluso worker waiting for scans` |
| 3 | `npm run dev:web` | Next.js ready on http://localhost:3000 |

A new terminal does not load `.env` on its own. If a command says `Set DATABASE_URL first`, run the `set -a` line in that terminal.

## 3. Presenting the demo

Demo mode scans the practice apps in the testbed instead of real sites, and shows guidance on every screen.

1. In `.env`, set `OLUSO_TESTBED=1`.
2. Start the API, worker and web app as above. If they were running, restart them.
3. In a fourth terminal, load `.env` and start the testbed with `npm run testbed`. It prints `Testbed running on port 54321 with 60 apps` and keeps running.
4. Open http://localhost:3000.

With `OLUSO_TESTBED=1`, the web app shows:

1. a **Demo** badge and a "How this demo works" panel on the sign-in and sign-up pages;
2. a **How the demo works** page (`/guide`), linked from the header, with the four steps, the practice apps and what Oluso checks;
3. a **progress strip** (Step 1 to Step 4) at the top of the Domains, New scan and Report screens, showing where the user is;
4. **practice domains** under the domain field, which fill it in with one click;
5. a **tip in the verification panel**, which also selects the file method, because practice apps already serve the proof file;
6. a **Fill in the demo accounts** button on the New scan screen, which enters both test accounts of the selected practice app;
7. a **"Reading the report"** note above the results.

None of this appears when `OLUSO_TESTBED=0`.

### A two-minute walkthrough

1. Create an account with any email.
2. Click `salon-v1.oluso.test` under the domain field, then **Add domain**.
3. In the verification panel, click **Check now**.
4. Click **Scan**, then **Fill in the demo accounts**, tick the permission box and click **Start scan**.
5. Watch the stages complete. The scan takes about five seconds.
6. Read the report. `salon-v1` has five planted weaknesses: a Supabase service-role key in the browser (C01), a Paystack secret key (C02), `/api/bookings` open without sign-in (C13), the `/.git` folder (C05) and a CORS misconfiguration (C15).
7. Click **Download PDF** to export it, then **Scan again**: every finding is now marked "Still there".

Other practice apps to try are `shop-v2.oluso.test` and `clinic-v3.oluso.test`. Test-account logins for all 60 are in `results/testbed-apps.json`.

The API limits sign-ups from one address. If you rehearse many times and see "Too many sign-ups from this address", restart the API.

## 4. The web interface

The interface follows the layout of the `remembrance-admin` reference, in Oluso's own colours.

1. **Type.** Cormorant Garamond for headings and large numbers, Instrument Sans for everything else, JetBrains Mono for domains, check IDs and code.
2. **Colour.** Oluso green (`#0f5132`) on a light grey page with white panels. Severity colours are kept for Critical, High, Medium and Low.
3. **Header.** The Oluso wordmark and the signed-in account, then underlined section tabs: Domains, New scan, Reports and Activity.
4. **Forms.** Labels above inputs that have only a bottom line, with hints below. Buttons have 10px corners in four styles: primary, outline, ghost and danger.
5. **No icons.** Text does the work: "Show details" and "Hide details", "Done", "In progress", "Waiting". The only icon is the eye on password fields, which shows or hides the password.

The main files:

| File | What it is |
|---|---|
| `apps/web/app/globals.css` | Colour and font tokens |
| `apps/web/lib/ui.ts` | Shared class names for buttons, inputs, panels and labels |
| `apps/web/lib/demo.ts` | The practice apps and their test accounts |
| `apps/web/components/demo.tsx` | Demo mode: the progress strip, tips and the guide panel |
| `apps/web/components/text-field.tsx` | Underlined input, with the eye toggle for passwords |
| `apps/web/components/app-header.tsx` | Header and section tabs |
| `apps/web/components/page-heading.tsx` | Eyebrow, serif title, description and actions |
| `apps/web/features/*` | One folder per area: `auth`, `domains`, `scans` |

## 5. Checks, tests and evaluation

### Code checks

```bash
npm run lint
npm run typecheck
TESTBED_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/postgres npm test
npm run check       # all three
```

The suite has 200 tests in 11 files. It includes:

1. the 54-case scope-guard attack suite;
2. a full scan of the development split, with database checksums taken before and after;
3. the API end to end, from sign-up to PDF;
4. the worker's failure path.

### The evaluation

The protocol runs in this order. The test split runs once, after its answer key and the scanner code are locked by SHA-256.

```bash
npm run evaluate -- dev          # development split
npm run evaluate -- val          # validation split
npm run evaluate -- lock         # records the test answer-key hash and the code hash
npm run evaluate -- test         # refuses to run if the key or code changed, or if it has already run
npm run evaluate -- ablation     # test split without C14, scored against the full key
npm run evaluate -- safety       # scope-guard attack suite
npm run evaluate -- readability  # Flesch Reading Ease of every check's text
npm run figures                  # charts for Chapter Five into results/figures
```

Every command rewrites `results/summary.md`, and anything not yet run is marked PENDING. Do not run `dev`, `val`, `test` or `ablation` again: they overwrite the results quoted in the report.

### The ZAP comparison (RQ1)

Both tools are scored against the same locked test key, using an alert mapping fixed before scoring. The success criterion is a higher F1 than ZAP on the access-control checks C09 to C14, with non-overlapping 95% intervals.

1. Start the testbed with only the test split: `npm run testbed -- --split=test`.
2. **Full scan (the planned comparison: crawler and active scan).** This takes 1 to 2 hours for 25 apps.
   ```bash
   bash scripts/zap-full-scan.sh jobs-v1     # try one app first
   bash scripts/zap-full-scan.sh             # then all 25
   npm run evaluate -- zap --full
   ```
3. **Baseline (secondary: crawler and passive rules only).**
   ```bash
   bash scripts/zap-baseline.sh
   npm run evaluate -- zap
   ```

The full-scan reports go to `results/zap-full/` and are scored into `zap-full-comparison.json`. The baseline reports go to `results/zap/` and are scored into `zap-comparison.json`. The summary shows both, with the full scan first.

The active scan sends attack requests, so the script only ever targets `*.oluso.test` on your own machine. Restart the testbed afterwards, because the active scan may leave junk data in it.

### The real-app case series

Follow `evaluation/real-apps/README.md` to build the apps with Claude and Lovable, write and hash the answer key, then run `npm run evaluate -- real`. The results are reported as counts per app, not as accuracy estimates.

## 6. Deploy

| Part | Where | Notes |
|---|---|---|
| PostgreSQL | Neon | Use the pooled connection string with `sslmode=require` as `DATABASE_URL` |
| Redis | Upstash | Use the `rediss://` URL as `REDIS_URL` |
| API | Railway or Render | `deploy/api.Dockerfile`, port 4000. Migrations run on start |
| Worker | Railway or Render | `deploy/worker.Dockerfile` (installs Chromium). No public port |
| Web | Vercel | Root directory `apps/web`. Set `API_URL` to the API's public URL |

Set these on the API and worker:

1. `DATABASE_URL`;
2. `REDIS_URL`;
3. `ENCRYPTION_KEY` (the same value on both);
4. `APP_ORIGIN` (the web app's address, for example `https://oluso.live`);
5. `NODE_ENV=production`;
6. `OLUSO_TESTBED=0`.

Set `OLUSO_TESTBED` on the web app too: `0` for the real service, `1` only for a demo deployment that also runs the testbed.

The full stack also runs with `docker compose --profile full up --build`.

## 7. Security notes

1. Passwords are hashed with scrypt. Sessions are random 256-bit tokens stored as SHA-256 hashes, in an HttpOnly, SameSite=Lax cookie that is Secure in production.
2. State-changing requests from any origin other than `APP_ORIGIN` are refused.
3. Ownership is checked again before every scan.
4. Test-account passwords are encrypted with AES-256-GCM and deleted when the scan ends, whether it succeeds or fails.
5. Stored evidence holds field names, counts and masked secrets, never row contents.
6. Blocked requests are counted per scan and sampled into the audit log.
