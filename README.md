# Job Hunt Command Center

An AI-powered full-stack job hunting automation system built as a Turborepo monorepo. Designed to run at **$0/month** on free tiers with a clean upgrade path to SerpAPI.

## Architecture

```text
job-hunt-command-center/
├── apps/
│   └── web/                # Next.js 14 PWA dashboard (Kanban, Jobs, Resumes, Analytics, Settings)
├── packages/
│   ├── ai-engine/          # Gemini AI job matcher & ATS resume tailor
│   ├── job-scanner/        # Pluggable job scanner (Google Jobs, RSS, company pages, SerpAPI)
│   ├── telegram-bot/       # Mobile command center & instant alerts
│   ├── gmail-client/       # Gmail API client & email templates
│   └── pdf-generator/      # Clean single-column HTML -> PDF resume generator (Puppeteer)
├── data/
│   └── base-resume.example.json
├── supabase/
│   └── migrations/         # PostgreSQL schema & RLS policies
└── .github/workflows/      # Hourly scanner, daily digest, weekly report, CI deploy
```

## Tech Stack

- **Frontend / PWA**: Next.js 14 (App Router), Tailwind CSS, Lucide Icons, Sonner
- **Database & Storage**: Supabase (PostgreSQL + File Storage)
- **AI Engine**: Google Gemini API (`@google/generative-ai`)
- **Automation**: GitHub Actions (hourly cron job scanning, daily digest, weekly report)
- **Mobile & Email**: Telegram Bot API + Gmail API
- **Hosting**: Vercel (free tier)

## Quick Start

1. **Install dependencies** (requires Node.js >= 20):
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your Supabase, Gemini, Telegram, and Gmail credentials.
3. **Prepare your resume profile**:
   Copy `data/base-resume.example.json` to `data/base-resume.json` (ignored by Git) and populate your details.
4. **Provision Supabase**:
   Run `supabase/migrations/001_initial_schema.sql` in your Supabase SQL Editor.
5. **Run the dashboard**:
   ```bash
   npm run dev
   ```

## Roadmap

- [x] **Phase 1 — Foundation**: Turborepo monorepo, Next.js 14 PWA skeleton, Supabase schema, workspace packages, GitHub Actions workflows
- [ ] **Phase 2 — Core Dashboard**: Live Supabase sync, drag-and-drop Kanban persistence, manual job entry
- [ ] **Phase 3 — Job Scanner**: Live RSS/Google Jobs & SolarEdge career page scraping + Gemini scoring
- [ ] **Phase 4 — Resume Tailor**: Automated PDF generation & Supabase Storage upload for matches > 80%
- [ ] **Phase 5 — Notifications & Mobile**: Live Telegram bot webhook/polling & Gmail response tracking
- [ ] **Phase 6 — Analytics & Polish**: Conversion charts, follow-up reminders, mobile UX polish
