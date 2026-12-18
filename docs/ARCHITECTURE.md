# VeloRail System Architecture

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Booking : places
    Train ||--o{ Coach : has
    Train ||--o{ SeatInventory : schedules
    Train ||--o{ Booking : receives
    Coach ||--o{ SeatInventory : contains
    Booking ||--o{ BookingSeat : allocates
    SeatInventory ||--o{ BookingSeat : reserved_in
    Booking ||--o{ Payment : settles

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "PASSENGER | ADMIN"
        datetime createdAt
    }

    Train {
        string id PK
        string trainNumber UK
        string name
        string sourceStation
        string destStation
        string departureTime
        string arrivalTime
        int durationMinutes
    }

    Coach {
        string id PK
        string trainId FK
        string coachCode
        enum travelClass "1A | 2A | 3A | SL | CC"
        int totalSeats
        int baseFare
    }

    SeatInventory {
        string id PK
        string trainId FK
        string coachId FK
        int seatNumber
        string journeyDate "YYYY-MM-DD"
        enum status "AVAILABLE | HELD | BOOKED"
        string heldByBookingId
        datetime holdExpiresAt
        int version
    }

    Booking {
        string id PK
        string pnr UK
        string userId FK
        string trainId FK
        string journeyDate
        enum status "HOLDING | CONFIRMED | CANCELLED | EXPIRED | FAILED"
        int totalAmount
        string idempotencyKey UK
        datetime createdAt
        datetime updatedAt
    }

    BookingSeat {
        string id PK
        string bookingId FK
        string seatInventoryId FK
        string passengerName
        int passengerAge
        string passengerGender
    }

    Payment {
        string id PK
        string bookingId FK
        int amount
        enum status "PENDING | SUCCESS | FAILED | REFUNDED"
        enum method "UPI | CARD | NETBANKING"
        string idempotencyKey UK
        datetime createdAt
    }
```

---

## 2. Concurrency Control (`SELECT ... FOR UPDATE`)

When multiple passengers attempt to hold the same seat(s) simultaneously:

```mermaid
sequenceDiagram
    participant C1 as Passenger A
    participant C2 as Passenger B
    participant API as POST /api/bookings/hold
    participant PG as PostgreSQL 16

    C1->>API: Hold Seat #12
    C2->>API: Hold Seat #12
    API->>PG: BEGIN TRANSACTION (C1)
    API->>PG: BEGIN TRANSACTION (C2)
    PG-->>PG: C1 acquires ROW LOCK (SELECT ... FOR UPDATE)
    Note over PG: C2 blocks waiting for C1's row lock
    PG-->>API: C1 sees status = AVAILABLE -> updates HELD (+5 min)
    API->>PG: COMMIT (C1)
    API-->>C1: 201 Created (Booking + PNR)
    PG-->>API: C2 acquires lock, sees status = HELD (active)
    API->>PG: ROLLBACK (C2)
    API-->>C2: 409 Conflict
```

**Deadlock Prevention:** Multi-seat holds sort `seatIds` lexicographically before executing `SELECT ... FOR UPDATE ... ORDER BY id ASC`, guaranteeing a global lock acquisition order across all transactions.

---

## 3. Idempotent Confirmation

`POST /api/bookings/[id]/confirm` requires an `Idempotency-Key` HTTP header:
1. Inside `prisma.$transaction`, the `Booking` row is locked with `SELECT id FROM "Booking" WHERE id = $1 FOR UPDATE`.
2. We check `Payment.findUnique({ where: { idempotencyKey } })` and `booking.idempotencyKey === idempotencyKey`.
3. If already processed for this booking, the transaction immediately returns `200 OK` with the exact cached `{ booking, payment, idempotentReplay: true }` without creating another `Payment` row or mutating inventory.
4. `Payment.idempotencyKey` and `Booking.idempotencyKey` also carry `UNIQUE` database constraints as a second line of defense.

---

## 4. Hold Expiry & Inventory Reclamation

- Every hold sets `holdExpiresAt = NOW() + 5 minutes`.
- **Lazy Reclamation (`releaseExpiredHolds()`):** Executed before train searches, seat-map reads, booking history, and admin overviews to release any `HELD` seats whose `holdExpiresAt < NOW()` and mark their `HOLDING` bookings as `EXPIRED`.
- **Atomic Reclamation on Hold/Confirm:**
  - `POST /api/bookings/hold` treats `(status = 'HELD' AND holdExpiresAt < NOW())` as claimable, atomically expiring the stale booking and reassigning the seat.
  - `POST /api/bookings/[id]/confirm` checks `holdExpiresAt >= NOW()`. If expired, it persists `Booking.status = 'EXPIRED'`, resets the seats to `AVAILABLE`, and returns `410 Gone`.
