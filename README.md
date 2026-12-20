# Final Touch – an AI personal stylist for your own wardrobe

A personal web app that works like a personal stylist: it learns your taste by swiping, puts together a monthly selection of about 10 items from real online shops, and answers spontaneous requests like "a new sweater, rather dark, max. €80". No subscription boxes, no returns: the app suggests, you buy directly in the shop.

Built as a private project for two people, entirely with [Claude Code](https://claude.com/claude-code) – from the feasibility test to deployment.

> **Language note:** The app's UI, the onboarding questionnaire and all AI prompts are in **German**, tuned for German online shops. That's on purpose – this repo is a showcase, not a product. Want it in English, French or Spanish, or for shops in your country? Point your AI coding assistant at this repo and ask it to adapt it for you.

## What it does

- **Style questionnaire on first login:** women's or men's fashion, age group, the impression you want to make, style directions with examples, occasions, colors, favorite brands, budget. Everything is tap-to-select – no blank page.
- **Swiping:** the AI searches the web for matching items (with image, price and a checked link). Yes/no plus an optional reason. After 60 swipes the search switches from exploring to refining.
- **Taste profile:** all swipes, surveys and purchases are condensed into a readable profile – including hard no-gos that are strictly filtered out afterwards.
- **Monthly selection:** 3 outfits with 10–12 items, deliberately a bit over budget so you can pick your favorites. Runs automatically on a schedule on your chosen day.
- **Spontaneous requests:** free text in, 4 matching variants out.
- **Feedback loop:** a short survey per selection ("more like this" / "less like this"), a follow-up after the first wash of purchased items, and a blocklist for brands or categories.
- **Measurements & sizes** per department, so the sizes fit.

## How it works

```
Profile + feedback ─▶ Plan (AI) ─▶ Web search per outfit (AI) ─▶ No-go & blocklist filter
                                                                   │
                      Save ◀─ Replacements for rejected items ◀─ Stylist veto (AI)
```

- **Next.js 16** (App Router, Server Actions), **React 19**, **Tailwind 4**
- **Supabase** (self-hosted): Postgres, Auth with **mandatory 2FA (TOTP)**
- **OpenRouter** (Responses API with web search) for AI access
- **Vercel** for hosting, **Vercel Schedules** for the automatic monthly selection

## Security

- **Row Level Security:** every row belongs to exactly one user, and data can only be read after passing 2FA – enforced by the database itself (`aal2` policy), not just the app.
- **No `service_role` key in the app.** The scheduled job uses its own minimal role `ft_scheduler`, which can only read, insert and update the `ft_` tables – no deletes, nothing else on the instance.
- Anonymous (`anon`) access is revoked on all tables (`npm run test:zugang` verifies this).
- Monthly AI cost cap per person. Costs are never shown in the app; only the operator sees them via `npm run kosten`.

## Set it up yourself

You need a Supabase instance, an OpenRouter account and, optionally, Vercel. Step-by-step guide: [SETUP.md](SETUP.md).

**Costs:** one swipe search costs roughly $0.10–0.15, one monthly selection roughly $1–2. In our first month we spent about $7 per person, including development and testing.

## Notes

- Private hobby project, not affiliated with any of the suggested shops or brands. The app only links to products; it never buys anything.
- This is a cleaned-up snapshot of the private working repo, which is why the code comments are in German.
- License: [MIT](LICENSE)
