# Instant Campaign Sender

Minimal SaaS email marketing built with Next.js App Router, TypeScript, Tailwind CSS, NextAuth.js, Prisma, PostgreSQL, Resend, Stripe, and Vercel.

## What it does

- Google sign-in with protected dashboard routes
- CSV contact upload with PapaParse and invalid email filtering
- Predefined templates plus saved user templates
- Inline subject/body editor with live personalization preview
- Batch email sending through Resend with progress streaming
- Campaign history with sent and failed counts
- Stripe-powered billing with usage caps by plan

## Stack

- Next.js 16.2.2
- React 19
- TypeScript
- Tailwind CSS v4
- NextAuth.js v4 with Prisma adapter
- Prisma ORM + PostgreSQL
- Resend
- Stripe

## Project structure

```text
src/
  app/
    (dashboard)/
    api/
    login/
  components/
  lib/
  types/
prisma/
```

## Environment variables

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

Required:

- `DATABASE_URL`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `RESEND_API_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

Recommended:

- `RESEND_FROM_EMAIL`
  Use a verified sender such as `Instant Campaign Sender <hello@yourdomain.com>`.

## 1. Local development

Install dependencies:

```bash
npm install
```

Generate Prisma client:

```bash
npx prisma generate
```

Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 2. PostgreSQL setup

Use Neon or Supabase.

### Neon

1. Create a Postgres project in Neon.
2. Copy the pooled connection string.
3. Set it as `DATABASE_URL`.

### Supabase

1. Create a project.
2. Open Project Settings -> Database.
3. Copy the Postgres connection string.
4. Set it as `DATABASE_URL`.

### Apply the schema

Fastest path for a new database:

```bash
npm run db:push
```

Migration-based path for production:

```bash
npm run db:migrate -- --name init
```

Optional:

```bash
npm run db:studio
```

## 3. Google OAuth setup

In Google Cloud Console:

1. Create an OAuth client.
2. Add these redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://your-production-domain.com/api/auth/callback/google`
3. Copy the client ID and secret into:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`

## 4. Resend setup

1. Create a Resend account.
2. Generate an API key.
3. Put it in `RESEND_API_KEY`.
4. Verify a sending domain in Resend.
5. Set `RESEND_FROM_EMAIL` to that verified sender address.

The app falls back to `onboarding@resend.dev` for development convenience, but you should use your own verified domain in production.

## 5. Stripe setup

Create two recurring monthly prices in Stripe Billing and give them these exact lookup keys:

- `instant-campaign-sender-pro`
- `instant-campaign-sender-scale`

Suggested plan mapping:

- Pro: 5,000 emails/month
- Scale: 25,000 emails/month

Then:

1. Copy your secret key into `STRIPE_SECRET_KEY`.
2. Enable the Stripe Billing Portal in the Stripe Dashboard.
3. Add a webhook endpoint:
   - Local: `http://localhost:3000/api/stripe/webhook`
   - Production: `https://your-production-domain.com/api/stripe/webhook`
4. Subscribe to these events:
   - `checkout.session.completed`
   - `customer.subscription.created`
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
5. Copy the webhook signing secret into `STRIPE_WEBHOOK_SECRET`.

### Local Stripe webhook forwarding

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

## 6. Usage limits

Plan caps are enforced in code:

- Free: 100 emails/month
- Pro: 5,000 emails/month
- Scale: 25,000 emails/month

The app reserves usage before a send starts and releases any failed or unsent quota afterward. Usage resets monthly.

## 7. Running checks

```bash
npm run typecheck
npm run lint
npm run build
```

## 8. Deploying to Vercel

1. Push the repository to GitHub.
2. Import the project into Vercel.
3. Add all environment variables from `.env.local` to Vercel Project Settings.
4. Set `NEXTAUTH_URL` to your production domain, for example:
   - `https://instant-campaign-sender.vercel.app`
5. Make sure your production database is reachable from Vercel.
6. Run the schema migration against the production database:

```bash
npm run db:migrate
```

7. Redeploy.
8. Update Google OAuth redirect URIs for production.
9. Update the Stripe webhook endpoint to your Vercel domain.
10. Verify your Resend sending domain.

## 9. Core flow

1. Sign in with Google.
2. Upload contacts from CSV.
3. Choose a default or saved template.
4. Edit subject and body inline.
5. Click a contact to preview personalized output.
6. Hit `Send Campaign`.
7. Watch real-time progress and review campaign history.

## Notes

- Template bodies are treated as plain text and safely rendered as HTML when sending, which keeps editing simple and avoids rich-text sanitization issues.
- Contacts, templates, campaigns, and billing state are scoped to the authenticated user.
- The dashboard routes are server-protected and API routes verify the current user before reading or writing data.
