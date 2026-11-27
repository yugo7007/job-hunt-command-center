# Job Hunt Command Center

An AI-powered full-stack job hunting automation system built as a Turborepo monorepo. Designed to run at **$0/month** on free tiers with a pluggable upgrade path to SerpAPI.

## Architecture

```text
job-hunt-command-center/
├── apps/
│   └── web/                # Next.js 14 PWA dashboard (Kanban, Jobs, Resumes, Analytics, Settings)
├── packages/
│   ├── ai-engine/          # Gemini AI job matcher & ATS resume tailor
│   ├── job-scanner/        # Pluggable scanner (Comeet/Greenhouse/Lever/Ashby, Jobicy, Remotive, RSS, SerpAPI)
│   ├── telegram-bot/       # Serverless webhook handler, inline actions, daily digest & weekly report
│   ├── gmail-client/       # Gmail API client, follow-up templates & reply tracker
│   └── pdf-generator/      # Single-column A4 PDF resume generator (pdf-lib) + HTML preview
├── data/
│   └── base-resume.example.json
├── supabase/
│   └── migrations/         # PostgreSQL schema, permissions & RLS policies
└── .github/workflows/      # Hourly scanner, daily digest, weekly report, CI build
```

## Tech Stack

- **Frontend / PWA**: Next.js 14 (App Router), Tailwind CSS, Recharts, Lucide Icons, Sonner
- **Database & Storage**: Supabase (PostgreSQL + Realtime + Private File Storage)
- **AI Engine**: Google Gemini API (`@google/generative-ai`)
- **Automation**: GitHub Actions (hourly job scan, 8 AM daily digest, Sunday 9 AM weekly report)
- **Mobile & Email**: Telegram Bot API (Webhook + Inline Keyboards) + Gmail API
- **Hosting**: Vercel (free tier)

## Mobile Commands (Telegram Bot)

- `/new` — Latest 5 new matches with inline **Apply**, **Resume**, **Dismiss**, and **Open** buttons
- `/top` — Top 5 highest-scoring jobs
- `/status` — Pipeline summary across all stages
- `/companies` & `/addcompany <Name> <URL>` — Manage watched target companies
- `/apply <id>`, `/resume <id>`, `/dismiss <id>` — Quick actions by ID prefix

## API Routes (`apps/web`)

- `POST /api/resumes/generate` — Tailor resume with Gemini & generate A4 PDF
- `GET /api/resumes/[id]/pdf` & `GET /api/resumes/[id]/preview` — Download PDF or preview HTML
- `POST /api/telegram/webhook` & `POST /api/telegram/setup` — Mobile bot webhook & registration
- `POST /api/gmail/send` & `POST /api/gmail/sync` — Send emails & sync company replies
- `GET /api/integrations/status` — Safe integration health status

## Quick Start

1. **Install dependencies** (requires Node.js >= 20):
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and `apps/web/.env.local` and fill in your Supabase, Gemini, Telegram, and Gmail credentials.
3. **Prepare your resume profile**:
   Copy `data/base-resume.example.json` to `data/base-resume.json` (ignored by Git) and populate your details.
4. **Provision Supabase**:
   Run the SQL files in `supabase/migrations/` in your Supabase SQL Editor.
5. **Run the dashboard**:
   ```bash
   npm run dev
   ```

## Roadmap

- [x] **Phase 1 — Foundation**: Turborepo monorepo, Next.js 14 PWA skeleton, Supabase schema, workspace packages, GitHub Actions workflows
- [x] **Phase 2 — Core Dashboard**: Live Supabase sync, drag-and-drop Kanban persistence, Add Job modal, Job Detail drawer, Settings manager
- [x] **Phase 3 — Job Scanner**: Live Comeet/ATS, Jobicy, Remotive & RSS scanning + Gemini AI scoring & deduplication
- [x] **Phase 4 — Resume Tailor**: Automated `pdf-lib` PDF generation, Resume Vault, inline preview & `>80%` auto-tailor
- [x] **Phase 5 — Notifications & Mobile**: Serverless Telegram webhook bot with inline buttons, instant alerts, daily digest & Gmail integration
- [x] **Phase 6 — Analytics & Polish**: Recharts conversion dashboard, follow-up reminders banner/queue & automated Sunday weekly report
