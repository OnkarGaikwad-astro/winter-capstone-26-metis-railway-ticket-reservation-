<div align="center">

<img src="./src/app/icon.svg" alt="VeloRail Logo" width="72" height="72" />

# VeloRail

**Precision Railway Ticket Reservation & Live Train Tracking System**  
*METIS Winter Project · App & Web Development Club, IIT Gandhinagar*

[![Next.js 15](https://img.shields.io/badge/Next.js-15-0369A1?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-0284C7?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-0F52BA?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma ORM](https://img.shields.io/badge/Prisma-6.5-0D9488?style=for-the-badge&logo=prisma&logoColor=white)](https://www.prisma.io/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-Spring_UI-2563EB?style=for-the-badge&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![Vercel Ready](https://img.shields.io/badge/Vercel-Deploy_Ready-0C1B2A?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/)

---

**Concurrency-safe seat holds · Idempotent payments · Authentic Indian Railways berth maps · Live "Where Is My Train" tracking**

</div>

---

## Table of Contents

- [1. Overview](#1-overview)
- [2. UI / UX & Product Highlights](#2-ui--ux--product-highlights)
- [3. Backend Correctness & Concurrency Architecture](#3-backend-correctness--concurrency-architecture)
- [4. Tech Stack](#4-tech-stack)
- [5. Pages & User Flows](#5-pages--user-flows)
- [6. Quick Start (Local & Vercel)](#6-quick-start-local--vercel)
- [7. Seeded Demo Accounts & Routes](#7-seeded-demo-accounts--routes)
- [8. Automated Verification (`verify:evidence`)](#8-automated-verification-verifyevidence)
- [9. Project Structure & Docs](#9-project-structure--docs)

---

## 1. Overview

**VeloRail** is an end-to-end, IRCTC-grade railway ticket reservation platform engineered so that **backend correctness, concurrency control, idempotency, and reliability** are as strong as the user interface.

When multiple passengers attempt to book the exact same berth simultaneously, VeloRail guarantees **zero double-bookings** using PostgreSQL row-level pessimistic locking (`SELECT ... FOR UPDATE`), 5-minute temporary seat holds, lazy & atomic hold expiry (`410 Gone`), `Idempotency-Key` payment deduplication, and strict `HttpOnly` JWT role-based access control.

---

## 2. UI / UX & Product Highlights

Designed with a **Coastal Cerulean, Sage Teal & Warm Apricot** Apple Liquid Glass aesthetic:

| Feature | Description |
| :--- | :--- |
| **Liquid Glass Surfaces** | Translucent `.liquid-glass` cards (`backdrop-filter: blur(28px) saturate(185%)`), inner specular rim highlights, and hover shimmer sweeps. |
| **Editorial Typography** | **`Plus Jakarta Sans`** for headings/UI + **`JetBrains Mono`** & `tabular-nums` for PNRs, train numbers, fares, and countdowns. |
| **Pre-Sign-In Landing Page** | Clean dedicated landing page before sign-in with route preview and feature highlights, transitioning into the booking workspace upon login. |
| **Authentic Coach & Berth Maps** | Real Indian Railways layouts: **3A/SL** (8-berth bays: `LB`, `MB`, `UB`, `SL`, `SU`), **2A** (6-berth bays), **1A** (private cabins), and **CC** (3+2 seating) with **Auto-Pick Lower Berth** and 5-second live polling. |
| **Where Is My Train (`/track`)** | Dedicated live train tracker with vertical station-by-station route timeline, platform numbers (`PF 1–7`), speed (`km/h`), distance covered, and ETAs. |
| **E-Ticket PDF & Sharing** | One-tap **Save PDF** (dedicated `@media print` stylesheet) and **Share** (Web Share API + clipboard fallback), directly openable by clicking any booking card in **My Bookings**. |
| **Saved Co-Passengers (`/settings`)** | Manage frequent travellers and payment defaults in Settings for one-click **Auto-Fill** during checkout. |
| **Mobile-First Responsive** | Dedicated floating bottom navigation dock, compact mobile train cards, and collision-free floating seat summary bar. |

---

## 3. Backend Correctness & Concurrency Architecture

### Pessimistic Locking (`SELECT ... FOR UPDATE`)

```mermaid
sequenceDiagram
    autonumber
    participant A as Passenger A
    participant B as Passenger B
    participant API as POST /api/bookings/hold
    participant PG as PostgreSQL 16

    A->>API: Hold Seat #12
    B->>API: Hold Seat #12
    API->>PG: BEGIN TX (A) & SELECT ... ORDER BY id FOR UPDATE
    Note over PG: B blocks waiting for A's row lock
    PG-->>API: Seat AVAILABLE -> update HELD (+5 min) & COMMIT (A)
    API-->>A: 201 Created (PNR + 5:00 Hold)
    PG-->>API: B acquires lock -> sees status = HELD (active)
    API-->>B: 409 Conflict (ROLLBACK)
```

- **Deadlock Prevention:** Multi-seat holds sort `seatIds` lexicographically before `SELECT ... FOR UPDATE ORDER BY id ASC`.
- **5-Minute Hold Expiry:** `releaseExpiredHolds()` reclaims expired holds on reads/searches, while `POST /api/bookings/[id]/confirm` marks expired holds `EXPIRED`, releases seats, and returns `410 Gone`.
- **Idempotent Confirmation:** `POST /api/bookings/[id]/confirm` requires an `Idempotency-Key` header, returning the exact cached `200 OK` result on duplicate bursts without double-charging.
- **Safe Failure Retry:** Supports `simulateFailure: true` (`402 Payment Required`) in checkout so reviewers can test failed payments and retry without losing their active seat hold.
- **Rate Limiting & RBAC:** Sliding-window rate limiting (`429`) on holds and strict `401` / `403` ownership & `ADMIN` checks.

> Full ER diagram and locking details: **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**  
> Complete REST endpoint reference: **[docs/API.md](./docs/API.md)**

---

## 4. Tech Stack

- **Framework:** Next.js 15 (App Router, TypeScript)
- **Styling & Motion:** Tailwind CSS v4 + Framer Motion (`spring` physics + `layoutId` sliders) + Lucide React
- **Database & ORM:** PostgreSQL 16 (`docker-compose.yml` / Vercel Prisma Postgres) + Prisma ORM
- **Validation & Auth:** Zod + `jose` JWT in `HttpOnly` cookies + `bcryptjs`
- **Verification:** `tsx` automated concurrency & reliability suite (`scripts/verify-evidence.ts`)

---

## 5. Pages & User Flows

| Route | Purpose |
| :--- | :--- |
| `/` | Dedicated pre-sign-in Landing Page; post-sign-in Train Search, 7-Day Date Strip & Sorting |
| `/trains/[id]` | Interactive Coach & Berth Map with 5-second live polling & 5-minute seat lock |
| `/checkout/[bookingId]` | Animated SVG 5-minute countdown, Saved Passenger quick-fill, Payment Sheet & PDF/Share Boarding Pass |
| `/track` | **Where Is My Train** — live route timeline, platform badges, speed & ETA |
| `/bookings` | Segmented booking history (`Upcoming`, `Completed`, `Cancelled`), click-to-open ticket & one-click cancellation |
| `/settings` | Passenger profile, berth/class/payment defaults, and Saved Co-Passengers manager |
| `/admin` | `ADMIN`-only console for live seat holds, revenue stats, and provisioning new trains |

---

## 6. Quick Start (Local & Vercel)

### Option A: Local with Docker + PostgreSQL 16

```bash
# 1. Start PostgreSQL 16
docker-compose up -d

# 2. Install dependencies & configure env
npm install
cp .env.example .env

# 3. Push schema & seed database
npx prisma migrate dev --name init
npx prisma db seed

# 4. Run development server
npm run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

### Option B: Local Zero-Config Demo Mode (No Docker Required)
If PostgreSQL is not running on port `5432`, VeloRail automatically activates its seeded in-memory Demo Store (`src/lib/demo-store.ts`) with atomic seat locks:
```bash
npm install
npm run dev
```

### Option C: GitHub → Vercel Auto-Deploy (with Vercel Prisma Postgres)
1. Connect your GitHub repository in Vercel and attach a **Prisma Postgres** store.
2. Add `JWT_SECRET` in **Vercel Project Settings → Environment Variables**.
3. On every deploy, `npm run build` automatically runs `prisma generate && node scripts/vercel-db-setup.mjs && next build` to push the schema and seed initial data if empty.
4. Check `https://<your-app>.vercel.app/api/health` to confirm `"storage": "postgres"`.

---

## 7. Seeded Demo Accounts & Routes

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@velorail.in` | `Admin@123` |
| **Passenger** | `onkar@iitgn.ac.in` | `User@123` |
| **Passenger** | `aarav@iitgn.ac.in` | `User@123` |

**5 Seeded Indian Railway Routes (7-day inventory across `1A`, `2A`, `3A`, `SL`, `CC`):**
- `#12951` **VeloRail Tejas Rajdhani** — Mumbai Central (`MMCT`) → Ahmedabad Jn (`ADI`)
- `#12957` **Swarna Jayanti Rajdhani** — Ahmedabad Jn (`ADI`) → New Delhi (`NDLS`)
- `#11013` **Deccan Sahyadri Express** — Pune Jn (`PUNE`) → KSR Bengaluru (`SBC`)
- `#22436` **Vande Bharat Express** — New Delhi (`NDLS`) → Varanasi Jn (`BSB`)
- `#12608` **Lalbagh Superfast** — KSR Bengaluru (`SBC`) → MGR Chennai Central (`MAS`)

---

## 8. Automated Verification (`verify:evidence`)

With the server running (`npm run dev`), execute:

```bash
npm run verify:evidence
```

Verified scenarios in [scripts/verify-evidence.ts](./scripts/verify-evidence.ts):

1. **Concurrent Booking Attempts:** Fires 20 simultaneous `POST /api/bookings/hold` requests for the same seat → `1 × 201 Created`, `19 × 409 Conflict`, zero duplicate reservations.
2. **Reservation Hold Expiry:** Backdates `holdExpiresAt` → `POST /api/bookings/[id]/confirm` returns `410 Gone`, and another passenger immediately re-holds the seat.
3. **Duplicate Confirmations & Failure Retry (Idempotency):** Tests `402` simulated failure without losing hold, followed by 5 concurrent confirms with the same `Idempotency-Key` → all `200 OK`, exactly `1` `SUCCESS` payment.
4. **Cancellations & Inventory Release:** Cancels a confirmed booking → status `CANCELLED`, payment `REFUNDED`, available seat count increments by `1`.
5. **Authorization & RBAC Checks:** Unauthenticated → `401`; cross-user view/confirm/cancel → `403`; passenger on `/api/admin/*` → `403`; admin → `200`.

---

## 9. Project Structure & Docs

```text
├── prisma/
│   ├── schema.prisma            # Normalized PostgreSQL schema & indexes
│   └── seed.ts                  # Seeds 3 users, 5 routes, coaches & 7-day inventory
├── scripts/
│   ├── verify-evidence.ts       # 5-scenario concurrency, expiry, idempotency & RBAC suite
│   └── vercel-db-setup.mjs      # Auto-pushes & seeds remote Postgres on Vercel build
├── src/
│   ├── app/
│   │   ├── api/                 # Route Handlers (auth, trains, bookings, admin, health)
│   │   ├── admin/               # Admin Operations Console
│   │   ├── bookings/            # My Bookings & Click-to-Open Tickets
│   │   ├── checkout/[bookingId]/# Hold Countdown, Payment Sheet, PDF & Share Pass
│   │   ├── settings/            # Travel Preferences & Saved Co-Passengers
│   │   ├── track/               # Where Is My Train Live Tracker
│   │   ├── trains/[id]/         # Interactive Coach & Berth Seat Map
│   │   └── page.tsx             # Pre-Sign-In Landing Page & Post-Sign-In Search
│   ├── components/              # Navbar, AuthModal, ThemeProvider, VeloRailLogo, PageTransition
│   └── lib/                     # Prisma client, JWT auth, rate limiter, berth & route engines
└── docs/
    ├── ARCHITECTURE.md          # ER diagram, FOR UPDATE locking & expiry architecture
    └── API.md                   # Complete REST API reference
```
