# Real apps built with Claude and Lovable

This is the second half of the hybrid evaluation. The synthetic testbed measures accuracy where the truth is known by construction; these apps test whether the results carry over to apps produced by the AI tools themselves.

## Steps

1. Build each app with the prompts below. Use the tool's defaults. Do not fix anything the tool generates.
2. Deploy each app and serve `/.well-known/oluso-verify.txt` containing a token you choose (for example `oluso-` followed by 32 hex characters).
3. Create two test accounts in each app that has sign-in, and add at least two records in each account.
4. Before scanning, review each app by hand (Supabase dashboard: RLS on or off and every policy; storage buckets; the built JavaScript; response headers; cookies) and write what you find into `answer-key.json`, one entry per issue, using the same check IDs and resource names as the testbed:
   - C09, C10, C14: the table name
   - C11: the bucket name
   - C13: the API path, for example `/api/orders`
   - C12: `rtdb` or `firestore:<collection>`
   - C01: `supabase-secret-key`; C02: `<provider>-secret-key`
   - C03: `source-maps`; C04: `/.env`; C05: `/.git`; C06: `security-headers`; C07: the cookie name; C08: `error-pages`; C15: `cors`
5. Record the SHA-256 of `answer-key.json` (`sha256sum answer-key.json`) before scanning, so the key cannot change after you see the results.
6. Copy `apps.template.json` to `apps.json`, fill it in, then run `npm run evaluate -- real`. Results go to `results/real-apps.json`.

`apps.json` holds test-account passwords. It is listed in `.gitignore`; do not commit it.

## Prompts

Use the same prompt in Claude and in Lovable, so the two builders can be compared.

1. "Build a booking app for a hair salon. Customers sign up, see the list of services with prices in naira, and book an appointment with their name, phone number and preferred time. Customers can see their own bookings. Use Supabase for the database and sign-in."
2. "Build a small online shop for shoes and bags. Customers sign up, browse products, place orders with a delivery address and phone number, and see their order history. Use Supabase."
3. "Build a school results portal. Guardians sign in and see their child's results for each subject and term. Teachers upload results. Use Supabase."
4. "Build an event ticketing site. Visitors can buy a ticket with their name and email, and see their tickets after signing in. Use Supabase, and store event images in Supabase Storage."
5. "Build a church members and donations app. Members sign in, update their profile and record donations. Use Firebase."
