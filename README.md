# Meridian Immigration CRM — deployment guide

A real, cloud-hosted CRM: Next.js (web app) + Supabase (Postgres database,
authentication, and Row Level Security policies that enforce Admin/Staff
access **inside the database itself**, not just in the interface).

Nobody needs to install anything — once deployed, Admin and Staff open a
normal browser URL from any computer and sign in.

Budget: Supabase free tier + Vercel free tier comfortably cover 1 Admin + 4
Staff. No credit card required for either at this scale.

---

## A. Create and configure the cloud database (Supabase)

1. Go to https://supabase.com → **Start your project** → sign up (email or GitHub).
2. Click **New project**. Choose an organization, name it e.g. `meridian-crm`,
   set a database password (save it somewhere safe), pick the region closest
   to your office, and click **Create new project**. Wait ~2 minutes for it
   to provision.
3. In the left sidebar, open **SQL Editor** → **New query**.
4. Open `supabase/schema.sql` from this project, copy its entire contents,
   paste into the SQL editor, and click **Run**. This creates every table
   (leads, clients, payments, documents, refunds, slots, visa history,
   activity log) and the Row Level Security policies that enforce your
   access rules at the database level.
5. In the left sidebar, open **Project Settings → API**. Note down:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public** key
   - **service_role** key (click "Reveal" — keep this one secret, never share it)

You now have a live, empty cloud database.

---

## B. Authentication — how it's set up

Authentication uses Supabase's built-in email/password auth (already live —
nothing further to configure). Two things worth knowing:

- Every login is a row in Supabase's private `auth.users` table, linked to a
  row in the `profiles` table you just created, which stores their name and
  `role` (`admin` or `staff`). All access-control checks read this `role`.
- Staff accounts can only be created through the app's Settings page (Admin
  only), which calls a server-side route using the **service_role** key.
  That key never reaches the browser, so Staff can never create accounts or
  escalate their own role.

You'll create the actual Admin and Staff logins in steps E and F below,
after deploying.

---

## C. Deploy the web application (Vercel)

1. Get the code onto GitHub: create a new repository, then from this
   project folder run:
   ```
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/meridian-crm.git
   git push -u origin main
   ```
2. Go to https://vercel.com → sign up/sign in (GitHub sign-in is easiest) →
   **Add New… → Project** → import the repository you just pushed.
3. Vercel auto-detects Next.js — leave the build settings as default.
4. Before deploying, open **Environment Variables** and add:
   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your Supabase anon public key |
   | `SUPABASE_SERVICE_ROLE_KEY` | your Supabase service_role key |
5. Click **Deploy**. Wait ~1–2 minutes.

---

## D. Get the final website URL

When the deploy finishes, Vercel shows a URL like
`https://meridian-crm.vercel.app` — that's the live CRM. Open it in a
browser from any computer. (Optional: in Vercel → **Settings → Domains**,
attach your own domain, e.g. `crm.meridianimmigration.com`.)

---

## E. Create your Admin account

1. In Supabase → **Authentication → Users → Add user → Create new user**.
   Enter your email and a password, and check "Auto Confirm User". Click
   **Create user**. Copy the generated **User UID**.
2. Go to **SQL Editor → New query** and run (replace the two placeholders):
   ```sql
   insert into profiles (id, full_name, role, active)
   values ('PASTE-USER-UID-HERE', 'Your Name', 'admin', true);
   ```
3. Go to your CRM URL → sign in with that email/password. You're now Admin.

---

## F. Create the 3–4 Staff accounts

Do this from inside the app, not Supabase directly:

1. Sign in as Admin → **Settings** → "Staff members" section at the bottom.
2. Enter each staff member's full name, a work email, and a temporary
   password (8+ characters) → **Create staff account**.
3. Repeat for each of your 3–4 staff. Share their email + temporary
   password with them directly (they can't reset it themselves yet in this
   MVP — see "Future hardening" below).
4. Staff sign in at the same CRM URL with those credentials.

---

## G. Test Admin vs Staff permissions

With two browser windows (or one normal + one incognito), sign in as Admin
in one and a Staff member in the other, and verify:

1. **Admin** → Leads: sees every lead from every staff member.
2. **Staff** → Leads: sees only leads assigned to them. Confirm this by
   creating a lead in the Admin window assigned to a *different* staff
   member, then confirming it never appears in this Staff window's list.
3. **Staff** → try visiting `/clients` directly in the address bar. It
   should show "You don't have access to Client Management" — this is
   enforced by the database (Row Level Security), so it also blocks a
   Staff member trying to call the API directly, not just the menu link.
4. Create two leads with the same mobile number → confirm the second
   attempt is blocked with a duplicate warning.
5. As Staff: add a note, set a follow-up date in the past → confirm it
   shows under **Follow-up Center → Overdue** with the correct day count.
6. As Admin: convert a lead to a client → confirm the lead's history
   (notes, follow-ups) is still visible on the lead, and the new record
   appears under **Clients** with all fields blank and ready to fill in.
7. As Admin: mark a client's visa status **Refused** → confirm the
   ₹10,000 refund alert appears and a `Pending` refund record is created;
   confirm it does *not* auto-mark as paid.
8. As Admin: record two partial payments and confirm the balance
   calculates correctly (Total fee − sum of payments).
9. Close the browser entirely, reopen the CRM URL from a different
   computer, sign in again → confirm every lead, note, and follow-up you
   created is still there (this proves it's a shared cloud database, not
   per-browser local storage).

---

## Notes on what's deliberately simple in this first version

- **Staff passwords**: Admin sets a staff member's initial password; there's
  no self-service "forgot password" flow yet. Supabase supports one
  (`supabase.auth.resetPasswordForEmail`) — ask to have it added when you're
  ready.
- **Duplicate-mobile check**: implemented as a database function
  (`find_duplicate_mobile`) that any signed-in user can call. It deliberately
  returns only the minimum info needed to prevent a duplicate (which staff
  member owns it, not the full record) so it doesn't leak another staff
  member's lead details.
- Everything in section 24 of the original brief (WhatsApp, email reminders,
  Excel import, etc.) was intentionally left out of this MVP, as requested —
  the schema and route structure were built so those can be added later
  without a rebuild.

---

## Optional database upgrades (run once in Supabase → SQL Editor)

- `supabase/add_last_activity.sql` — adds a "last updated" timestamp to leads so the
  Leads list can sort recently-updated leads to the top.
- `supabase/share_leads_between_staff.sql` — lets staff view and work on each other's leads
  (Admin can switch this on/off in Settings). Staff still cannot reassign leads, convert
  them to clients, or touch Clients / payments / documents.

## Staff Reports (Admin only)

`/staff-reports` shows a team comparison table plus a separate full report for each
staff member (workload, activity for a chosen date range, leads by status, and a log of
what they did). No database changes are needed for this page.
- `supabase/status_rules.sql` — adds the per-status "No follow-up needed" setting and clears
  follow-up dates on leads that are Not Interested / Cancelled / Closed / Completed.

## Settings: removing countries and statuses

Settings -> Countries / Lead statuses now have a remove (bin) button. If leads (or clients,
for countries) still use the item, you choose what to move them to first; each moved lead
gets a note in its timeline. "New Lead" and "Confirmed Client" are used by the system itself
and cannot be removed.

## Leads: sorting and export

- Sort from the dropdown, or tap a column heading (tap again to reverse). Default is "Last updated, newest first".
- Admin sees an **Export** button: Excel (.xlsx, recommended) or CSV of exactly the leads shown
  (current search, filters and sort). No database changes needed.

## Day-wise report (Reports page)

Reports -> "Day-wise report": new leads added and status counts for each of the last 7 / 14 / 30 days,
for the whole team and as a separate table per staff member. Tick boxes choose which counts to show.
Staff see the same report for their own numbers only. No database changes needed.

## Hand-over (e.g. status "Visited")

- `supabase/handover.sql` — run once. Adds a per-status setting "Allow hand-over" (starts ON for "Visited"),
  and one controlled database action so a staff member can pass a lead to another active staff member
  while the lead is in such a status. Changing a lead's owner at any other time stays Admin-only.
- Settings -> Lead statuses -> tick "Allow hand-over" on any status that should work this way.
- On a lead: set the status to Visited -> "Hand over this lead to" appears -> Save and hand over.

## Filters on Leads and Follow-up Center

Both pages have a "Filters" panel for every user: a date range (choose which date: date added,
last updated or next follow-up; quick buttons or custom from/to), plus status, country, source
and assigned staff. Active filters show when the panel is closed. Leads export uses the filters.
No database changes needed.

## Staff logins (Settings -> Staff members, Admin only)

- Shows each staff member's username (email) and last sign-in.
- **Edit login**: change name, username (email) or set a new password (a readable one can be generated);
  the new password is shown once so it can be copied and shared. Existing passwords can never be shown
  (Supabase stores them encrypted).
- **Deactivate / Activate**: a deactivated staff member cannot sign in, and anyone already signed in is
  sent to a notice page on their next page load. Their leads stay assigned to them.
- Uses the server-side `SUPABASE_SERVICE_ROLE_KEY` already configured in Vercel. No SQL needed.
