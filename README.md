# Ecomora Admin

Standalone admin console for **Ecomora** — a separate Next.js app and Vercel
project from the customer site, sharing the same Supabase database.

- Customer site repo: `Billal070/ecomora`
- Admin console repo: `Billal070/ecomora-admin` (this repo)
- Supabase project: `qtihewmdmcjtlyqnrbgs`

Only accounts listed in the `public.admins` table can use this console. The
customer site does not link here, and this app has no customer-facing pages.

## Features

| Page | What it does |
| --- | --- |
| **Dashboard** | Users, pending deposits/withdrawals, active packages, total balance / deposited / withdrawn / invested, inline approvals |
| **Users** | Search by name, email, member ID or mobile; balance / invested / reserved; credit or debit with an audit note; owned packages and recent ledger |
| **Deposits** | Pending / approved / rejected queue. Approving writes the ledger credit exactly once |
| **Withdrawals** | Approve → mark paid (debits the ledger) or reject (releases the reserved amount) |
| **Investments** | Every package purchased, with progress and status |
| **Packages** | Edit price, daily return, duration and visibility |
| **Admins** | Add teammates by signup email, remove access (never yourself or the last admin) |

## Environment

Copy `.env.example` to `.env.local`, and add the same values to the Vercel
project (**Settings → Environment Variables**):

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
```

No service-role key is used. Every action goes through `security definer`
RPCs that re-check the admin roster and write the ledger atomically.

## Local development

```bash
npm install
npm run dev      # http://localhost:3000
```

Build checks:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Database prerequisites

Apply the migrations from the customer repo
(`Billal070/ecomora` → `supabase/migrations`) to the shared project. In
particular `011_admin_control.sql` creates:

- `public.admins` roster + `is_admin()`
- admin SELECT policies for profiles, requests, investments, ledger, plans
- `admin_review_deposit`, `admin_review_withdrawal`, `admin_adjust_balance`,
  `admin_set_plan`, `admin_overview`, `admin_user_list`
- `admin_list_admins`, `admin_add_admin`, `admin_remove_admin`

The first admin is bootstrapped by that migration for
`noobdevs007@gmail.com`; further admins are managed on the **Admins** page.

## Deploy

1. Import this repo as a **new** Vercel project.
2. Add the two environment variables above (Production + Preview).
3. Deploy. No build overrides are needed — the defaults work.
