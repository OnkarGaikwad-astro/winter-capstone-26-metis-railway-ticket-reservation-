# VeloRail — Railway Ticket Reservation System

> **METIS Winter Project · IIT Gandhinagar**  
> Production-grade, concurrency-safe railway reservation platform built with **Next.js 15**, **PostgreSQL 16**, **Prisma ORM**, and an **Apple Liquid Glass** interface.

---

## Key Engineering Highlights

- **Zero Double-Booking (`SELECT ... FOR UPDATE`):** Seat holds acquire deterministic row-level pessimistic locks inside PostgreSQL transactions, preventing race conditions under concurrent burst traffic.
- **5-Minute Temporary Seat Holds & Lazy Expiry:** Unconfirmed holds automatically expire after 5 minutes; `releaseExpiredHolds()` reclaims expired inventory on read/search, and `hold` transactions can reclaim expired seats atomically.
- **Idempotent Payment Confirmation:** `POST /api/bookings/[id]/confirm` enforces an `Idempotency-Key` header, returning the exact cached `200 OK` result on retries without duplicate charges.
- **Safe Retry on Payment Failure:** Includes a `simulateFailure` toggle in checkout so reviewers can test `402` payment failures and retry safely without losing their active seat hold.
- **Strict RBAC & Ownership Enforcement:** `HttpOnly` JWT cookies (`jose` + `bcryptjs`) with Zod request validation and `401`/`403` guards across passenger and admin routes.
- **Apple Liquid Glass UI:** Light Mist (default) and Obsidian Slate (dark toggle) themes with translucent `.liquid-glass` surfaces, `tabular-nums`, and Framer Motion spring physics.

---

## Quick Start

### 1. Start PostgreSQL 16
```bash
docker-compose up -d
```

### 2. Install Dependencies & Environment
```bash
npm install
cp .env.example .env
```

### 3. Run Migrations & Seed Database
```bash
npx prisma migrate dev --name init
npx prisma db seed
```

### 4. Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 5. Run Concurrency & Reliability Verification Suite
With the server running on `http://localhost:3000`:
```bash
npm run verify:evidence
```

---

## Seeded Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@velorail.in` | `Admin@123` |
| **Passenger** | `onkar@iitgn.ac.in` | `User@123` |
| **Passenger** | `aarav@iitgn.ac.in` | `User@123` |

---

## Project Structure

- `prisma/schema.prisma` — Normalized PostgreSQL schema & indexes
- `prisma/seed.ts` — Seeds 3 users, 5 Indian railway routes, coaches (`1A`, `2A`, `3A`, `SL`, `CC`), and 7-day seat inventories
- `src/app/api/` — Concurrency-safe Route Handlers (Auth, Search, Seats, Hold, Confirm, Cancel, Admin)
- `src/lib/` — Prisma singleton, JWT cookie auth, Zod validators, and `releaseExpiredHolds()`
- `src/app/` — Liquid Glass pages (`/`, `/trains/[id]`, `/checkout/[bookingId]`, `/bookings`, `/admin`)
- `scripts/verify-evidence.ts` — Automated 5-scenario concurrency, expiry, idempotency, cancellation, and RBAC test suite
- `docs/ARCHITECTURE.md` — ER diagram, locking flow, idempotency, and hold expiry design
- `docs/API.md` — Complete endpoint reference
