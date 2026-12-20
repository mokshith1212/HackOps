# HackOps — Open-Source Hackathon & Event Operations Hub

HackOps centralizes hackathon operations—registrations, team formation, encrypted QR check-ins, real-time mentor queues, rubric-based judging with score normalization, and sponsor/budget management—inside one cohesive web application.

Built with a **Warm Editorial + Modern Event Operations** aesthetic using **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, and **Recharts**.

---

## Demo Evaluation Accounts

All pre-seeded demo accounts share the password: **`HackOps2026!`**

| Role | Email | Workspace & Sample State |
| :--- | :--- | :--- |
| **Organizer** | `organizer@hackops.dev` | Ananya Kulkarni — Runs *Meridian Hack 2026*, QR desk, judging tie review & budget |
| **Participant** | `participant@hackops.dev` | Rohan Verma — Leader of **Team GridPulse** with a pending join request & QR pass |
| **Mentor** | `mentor@hackops.dev` | Priya Nair — Principal ML Engineer with active ticket & live queue access |
| **Judge** | `judge@hackops.dev` | Dr. Vikram Rao — Assigned 4 teams (3 submitted, 1 draft ready to submit live) |

Visit `/login` and click any role card for instant live sign-in.

---

## Quick Start (Local Development)

```bash
npm install
npm run db:setup     # Generates Prisma client, pushes schema to SQLite, seeds demo data
npm run dev          # Starts http://localhost:3000
```

Verify core database & workflow invariants:
```bash
npm run test:workflows
npm run typecheck
npm run build
```

---

## Switching to Production PostgreSQL (Supabase / Neon)

The local development setup uses SQLite (`prisma/schema.prisma`) so evaluators can run the entire platform immediately without external credentials. A complete PostgreSQL mirror with native enums is provided at [`prisma/schema.postgresql.prisma`](./prisma/schema.postgresql.prisma):

1. Copy `prisma/schema.postgresql.prisma` over `prisma/schema.prisma`.
2. Set `DATABASE_URL` in your environment (Supabase or Neon connection string).
3. Set strong random secrets for `SESSION_SECRET` and `QR_ENCRYPTION_KEY` (64 hex chars).
4. Run:
   ```bash
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
5. Deploy directly to **Vercel**.

---

## Architecture & Security Highlights

- **Encrypted QR Passes**: Raw QR tokens are hashed with SHA-256 (`Registration.qrTokenHash`) for verification and sealed with AES-256-GCM (`Registration.qrTokenEncrypted`) for server-side PNG rendering via `qrcode`. Raw secret tokens are never exposed in API JSON or browser DOM.
- **Atomic Transactions**:
  - `POST /api/checkin/scan`: Uses a Prisma `$transaction` plus `@@unique([registrationId, type])` to prevent duplicate check-ins, meal coupons, and swag pickups—even under concurrent scans.
  - `PATCH /api/mentor/tickets/[id]`: Uses optimistic `updateMany` inside a transaction (`WHERE status = 'PENDING' AND claimedById IS NULL`) so two mentors can never claim the same ticket.
  - `PATCH /api/join-requests/[id]`: Transactionally verifies capacity, adds team membership, cancels conflicting pending requests, and closes recruiting when full.
- **Server-Enforced RBAC & Deadlines**:
  - Edge middleware (`src/middleware.ts`) guards `/organizer/*`, `/participant/*`, `/mentor/*`, and `/judge/*`.
  - Every API route re-validates session & role against the database.
  - `POST /api/submissions` rejects edits strictly on the server after `Event.submissionDeadline`.
  - Judges can only inspect and evaluate teams assigned via `JudgeAssignment`, and cannot view or mutate other judges' scores.
- **Real-Time Mentor Queue**: Powered by Server-Sent Events (`/api/mentor/stream`) with an event bus notifying connected Organizer, Mentor, and Participant clients whenever tickets or availability change.
- **Z-Score Normalization (Immutable Raw Scores)**: Documented in [`src/lib/scoring.ts`](./src/lib/scoring.ts). Raw weighted totals remain untouched on `Score.weightedTotal`. Teams within `0.25` normalized points are flagged for explicit organizer tie review prior to publishing.

---

## Software Engineering Management (SEM) Mapping

| SEM Concept | Implementation in HackOps |
| :--- | :--- |
| **Resource Management** | Mentor availability toggles, floor bays, meal/swag entitlement quotas & scan counters |
| **Queue Management** | Live SSE mentor help queue, atomic ticket claiming, priority tags & average wait tracking |
| **Risk & Deadline Control** | Server-enforced submission lock, RBAC middleware & API guards, duplicate QR prevention |
| **Decision Support** | Configurable weighted rubrics (sum = 100%), z-score judge calibration, tie flagging & review notes |
| **Financial Management** | Confirmed/pending sponsorship ledger, categorized expenses, utilization bar & overrun alerts |
