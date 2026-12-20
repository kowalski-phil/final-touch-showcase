# Setup

One-time steps to run Final Touch locally and, optionally, on Vercel.

## 1. Database (Supabase)

1. Open the **SQL Editor** in Supabase Studio.
2. Run the files in [`supabase/`](supabase/) **in order**, `001` through `007`.
   - All tables use the prefix `ft_`, so they don't collide with other projects on the same instance.
   - Every row belongs to exactly one user, and reading requires a passed 2FA check (`aal2`). The database enforces this, not just the app.
   - `006` revokes all rights from the `anon` role and creates the minimal role `ft_scheduler` for the scheduled job.

## 2. Users

- Create users in Supabase Studio: **Authentication → Users → Add user → Create new user**. Leave **"Auto confirm user?"** checked – no email is sent, and without confirmation the login fails.
- **Recommended:** disable public sign-ups on your instance (self-hosted: `DISABLE_SIGNUP=true` in the Supabase `.env`, then restart). Otherwise anyone who knows the URL could create an account. They still couldn't see anyone else's data, thanks to row level security.
- 2FA (TOTP) is mandatory. On first login the app walks each user through scanning a QR code with an authenticator app. After that comes the style questionnaire.

## 3. Environment variables

Copy [`.env.example`](.env.example) to `.env.local` and fill it in:

| Variable | Where it comes from |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | The HTTPS URL of your Supabase API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | The `anon` key of your instance (`ANON_KEY` in a self-hosted `.env`) |
| `OPENROUTER_API_KEY` | Your OpenRouter API key |
| `OPENROUTER_MODEL` | The model to use (default in `.env.example`) |
| `AI_MONTHLY_LIMIT_USD` | Monthly AI cost cap per person, default `15` |
| `SUPABASE_SCHEDULER_TOKEN` | See step 5 |
| `CRON_SECRET` | See step 6 |

You do **not** need the `service_role` key. It never belongs in this app.

## 4. Run locally

```bash
npm install
npm run dev
```

Open <http://localhost:3000> and log in.

Useful scripts:

| Command | What it does |
|---|---|
| `npm run test:stapel -- oberteil smart-casual damen` | One live swipe search without the database |
| `npm run test:auswahl` | A full monthly selection with a sample profile, without the database |
| `npm run test:zugang` | Checks that `anon` is locked out and `ft_scheduler` can read but not delete |
| `npm run kosten` | AI costs per person, month and purpose (operator only) |

## 5. Token for the scheduled job

The monthly selection runs without anyone logged in, so it needs its own key for the `ft_scheduler` role.

1. Find the `JWT_SECRET` of your Supabase instance (self-hosted: in the Supabase `.env`).
2. Run:
   ```bash
   node scripts/mint-scheduler-token.mjs
   ```
   The script asks for the `JWT_SECRET` (hidden input), writes `SUPABASE_SCHEDULER_TOKEN` to `.env.local` and prints it so you can add it to Vercel. The `JWT_SECRET` itself is never stored.
3. Verify with `npm run test:zugang`.

## 6. Vercel (automatic monthly selection)

1. Import your repo (e.g. your fork) as a new Vercel project. Vercel detects Next.js automatically.
2. Add all variables from step 3. For `CRON_SECRET`, generate a new random secret, e.g.:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Deploy. The schedule is defined in [`vercel.json`](vercel.json): every day at 6:00 Europe/Berlin it calls `/api/zeitplan/monatsauswahl`. The job only creates a selection once the user's delivery day is reached and none exists for the month yet, so extra runs are harmless.
4. To test, open your Vercel project → **Schedules** and run the job by hand.
