# VeloRail REST API Reference

All authenticated endpoints use an `HttpOnly` JWT cookie (`velorail_token`) issued on login or registration.

---

## 1. Authentication

### `POST /api/auth/register`
Creates a `PASSENGER` account and sets the `HttpOnly` auth cookie.
- **Body:** `{ "name": "Onkar", "email": "onkar@iitgn.ac.in", "password": "User@123" }`
- **Responses:** `201 Created` | `400 Bad Request` | `409 Conflict`

### `POST /api/auth/login`
Authenticates a user and sets the `HttpOnly` auth cookie.
- **Body:** `{ "email": "onkar@iitgn.ac.in", "password": "User@123" }`
- **Responses:** `200 OK` | `400 Bad Request` | `401 Unauthorized`

### `POST /api/auth/logout`
Clears the auth cookie.
- **Responses:** `200 OK`

### `GET /api/auth/me`
Returns the currently authenticated user.
- **Responses:** `200 OK` | `401 Unauthorized`

---

## 2. Trains & Seat Inventory

### `GET /api/trains/search?source=&destination=&date=&class=`
Searches trains for a `YYYY-MM-DD` date, returning schedules, class-wise fares, and live available seat counts (treating expired holds as available).
- **Responses:** `200 OK` | `400 Bad Request`

### `GET /api/trains/[id]/seats?date=&coachId=`
Returns train details, coach tabs, and the full seat grid (`AVAILABLE`, `HELD`, `BOOKED`) for the active coach.
- **Responses:** `200 OK` | `400 Bad Request` | `404 Not Found`

---

## 3. Bookings & Payments

### `POST /api/bookings/hold` *(Auth Required)*
Locks 1–6 seats using `SELECT ... FOR UPDATE` for 5 minutes.
- **Body:**
```json
{
  "trainId": "clx...",
  "journeyDate": "2026-12-18",
  "seatIds": ["seat_1", "seat_2"]
}
```
- **Responses:**
  - `201 Created`: `{ "booking": { ... }, "holdExpiresAt": "2026-12-18T..." }`
  - `401 Unauthorized`
  - `409 Conflict`: One or more seats are already `BOOKED` or actively `HELD`

### `GET /api/bookings/[id]` *(Owner or Admin)*
Fetches a single booking with train, seats, and payment history.
- **Responses:** `200 OK` | `401 Unauthorized` | `403 Forbidden` | `404 Not Found`

### `POST /api/bookings/[id]/confirm` *(Owner Required)*
Idempotently confirms a `HOLDING` booking and processes simulated payment.
- **Required Header:** `Idempotency-Key: <uuid>`
- **Body:**
```json
{
  "method": "UPI",
  "simulateFailure": false,
  "passengers": [
    {
      "seatInventoryId": "seat_1",
      "passengerName": "Onkar Kulkarni",
      "passengerAge": 21,
      "passengerGender": "MALE"
    }
  ]
}
```
- **Responses:**
  - `200 OK`: Booking `CONFIRMED` (or exact cached replay if `Idempotency-Key` already succeeded)
  - `400 Bad Request`: Missing `Idempotency-Key` or invalid payload
  - `401 Unauthorized`
  - `402 Payment Required`: Simulated payment failure (seat hold remains active for safe retry)
  - `403 Forbidden`: Booking belongs to another user
  - `409 Conflict`: Booking already confirmed/cancelled with a different key
  - `410 Gone`: Seat hold expired; booking marked `EXPIRED` and seats released

### `POST /api/bookings/[id]/cancel` *(Owner or Admin)*
Cancels a booking, marks any `SUCCESS` payment as `REFUNDED`, and releases seats back to `AVAILABLE`.
- **Responses:** `200 OK` | `401 Unauthorized` | `403 Forbidden` | `404 Not Found` | `409 Conflict`

### `GET /api/bookings/my` *(Auth Required)*
Returns the authenticated passenger's bookings ordered by `createdAt DESC`.
- **Responses:** `200 OK` | `401 Unauthorized`

---

## 4. Admin Console

### `GET /api/admin/overview` *(Admin Only)*
Returns system metrics (revenue, confirmed/holding/cancelled/expired counts, active held seats), trains, and recent bookings.
- **Responses:** `200 OK` | `401 Unauthorized` | `403 Forbidden`

### `POST /api/admin/trains` *(Admin Only)*
Creates a new train, its coaches, and 7-day `SeatInventory` atomically.
- **Responses:** `201 Created` | `400 Bad Request` | `401 Unauthorized` | `403 Forbidden` | `409 Conflict`
