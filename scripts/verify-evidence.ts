import assert from "node:assert/strict";
import crypto from "node:crypto";
import net from "node:net";
import { PrismaClient } from "@prisma/client";

const BASE_URL = process.env.VELORAIL_URL || "http://localhost:3000";

async function checkPgAvailable(): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port: 5432 });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, 300);
    socket.once("connect", () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => {
      clearTimeout(timer);
      socket.destroy();
      resolve(false);
    });
  });
}

function extractCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) throw new Error("No set-cookie header returned");
  return setCookie.split(";")[0];
}

async function login(email: string, password: string): Promise<string> {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  return extractCookie(res);
}

function printScenarioResult(
  index: number,
  title: string,
  passed: boolean,
  details: string
) {
  const badge = passed ? "[PASS]" : "[FAIL]";
  console.log(`\n${badge} Scenario ${index}: ${title}`);
  console.log(`       ${details}`);
}

async function main() {
  const pgUp = await checkPgAvailable();
  const prisma = pgUp ? new PrismaClient() : null;

  console.log("==============================================================");
  console.log("  VeloRail Concurrency, Idempotency & RBAC Evidence Suite");
  console.log(`  Target: ${BASE_URL} | Storage: ${pgUp ? "PostgreSQL 16" : "Demo Store"}`);
  console.log("==============================================================");

  try {
    const cookieA = await login("onkar@iitgn.ac.in", "User@123");
    const cookieB = await login("aarav@iitgn.ac.in", "User@123");
    const cookieAdmin = await login("admin@velorail.in", "Admin@123");

    let searchRes = await fetch(`${BASE_URL}/api/trains/search`);
    assert.equal(searchRes.status, 200);
    let searchData = await searchRes.json();
    if (!searchData.trains || searchData.trains.length === 0) {
      const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
      searchRes = await fetch(`${BASE_URL}/api/trains/search?date=${tomorrow}`);
      searchData = await searchRes.json();
    }
    const train = searchData.trains[0];
    assert.ok(train, "No seeded trains found");

    const seatsRes = await fetch(
      `${BASE_URL}/api/trains/${train.id}/seats?date=${train.journeyDate}`
    );
    assert.equal(seatsRes.status, 200);
    const seatsData = await seatsRes.json();
    const availableSeats = seatsData.seats.filter(
      (s: { status: string }) => s.status === "AVAILABLE"
    );
    assert.ok(availableSeats.length >= 4, "Need at least 4 available seats");

    // -----------------------------------------------------------------------
    // Scenario 1: 20 Concurrent booking attempts for the exact same seat
    // -----------------------------------------------------------------------
    const targetSeat1 = availableSeats[0];
    const concurrentResults = await Promise.all(
      Array.from({ length: 20 }).map((_, idx) =>
        fetch(`${BASE_URL}/api/bookings/hold`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: idx % 2 === 0 ? cookieA : cookieB,
          },
          body: JSON.stringify({
            trainId: train.id,
            journeyDate: train.journeyDate,
            seatIds: [targetSeat1.id],
          }),
        }).then(async (r) => ({ status: r.status, body: await r.json() }))
      )
    );

    const created201 = concurrentResults.filter((r) => r.status === 201);
    const conflict409 = concurrentResults.filter((r) => r.status === 409);

    assert.equal(created201.length, 1, "Expected exactly 1 hold to succeed (201)");
    assert.equal(conflict409.length, 19, "Expected 19 requests to return 409 Conflict");

    if (prisma) {
      const activeSeatsCount = await prisma.bookingSeat.count({
        where: {
          seatInventoryId: targetSeat1.id,
          booking: { status: { in: ["HOLDING", "CONFIRMED"] } },
        },
      });
      assert.equal(activeSeatsCount, 1, "Zero duplicate reservations in PostgreSQL");
    }

    printScenarioResult(
      1,
      "Concurrent Booking Attempts (20 simultaneous holds)",
      true,
      `201 Created: ${created201.length}, 409 Conflict: ${conflict409.length}, Zero duplicate reservations.`
    );

    const hold1OwnerCookie =
      concurrentResults.findIndex((r) => r.status === 201) % 2 === 0
        ? cookieA
        : cookieB;
    await fetch(
      `${BASE_URL}/api/bookings/${created201[0].body.booking.id}/cancel`,
      { method: "POST", headers: { Cookie: hold1OwnerCookie } }
    );

    // -----------------------------------------------------------------------
    // Scenario 2: Reservation hold expiry -> 410 Gone + immediate re-hold
    // -----------------------------------------------------------------------
    const targetSeat2 = availableSeats[1];
    const hold2Res = await fetch(`${BASE_URL}/api/bookings/hold`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        trainId: train.id,
        journeyDate: train.journeyDate,
        seatIds: [targetSeat2.id],
      }),
    });
    assert.equal(hold2Res.status, 201);
    const hold2Data = await hold2Res.json();
    const expiredBookingId = hold2Data.booking.id;

    // Expire hold via Admin operational endpoint
    const expireRes = await fetch(
      `${BASE_URL}/api/admin/bookings/${expiredBookingId}/expire`,
      { method: "POST", headers: { Cookie: cookieAdmin } }
    );
    assert.equal(expireRes.status, 200);

    const confirmExpiredRes = await fetch(
      `${BASE_URL}/api/bookings/${expiredBookingId}/confirm`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieA,
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ method: "UPI" }),
      }
    );
    assert.equal(confirmExpiredRes.status, 410, "Expired hold must return 410 Gone");

    const reholdRes = await fetch(`${BASE_URL}/api/bookings/hold`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieB },
      body: JSON.stringify({
        trainId: train.id,
        journeyDate: train.journeyDate,
        seatIds: [targetSeat2.id],
      }),
    });
    assert.equal(reholdRes.status, 201, "Passenger B must be able to claim expired seat");
    const reholdData = await reholdRes.json();
    await fetch(`${BASE_URL}/api/bookings/${reholdData.booking.id}/cancel`, {
      method: "POST",
      headers: { Cookie: cookieB },
    });

    printScenarioResult(
      2,
      "Reservation Hold Expiry",
      true,
      `Backdated confirm returned 410 Gone; Passenger B immediately re-held seat (201 Created).`
    );

    // -----------------------------------------------------------------------
    // Scenario 3: Payment failure retry + Duplicate confirmation (Idempotency)
    // -----------------------------------------------------------------------
    const targetSeat3 = availableSeats[2];
    const hold3Res = await fetch(`${BASE_URL}/api/bookings/hold`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        trainId: train.id,
        journeyDate: train.journeyDate,
        seatIds: [targetSeat3.id],
      }),
    });
    assert.equal(hold3Res.status, 201);
    const hold3Data = await hold3Res.json();
    const booking3Id = hold3Data.booking.id;

    // First test simulated failure (402) without losing hold
    const failRes = await fetch(
      `${BASE_URL}/api/bookings/${booking3Id}/confirm`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieA,
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ method: "CARD", simulateFailure: true }),
      }
    );
    assert.equal(failRes.status, 402, "Simulated payment failure must return 402");

    // Now send 5 concurrent confirmations with identical Idempotency-Key
    const idemKey = crypto.randomUUID();
    const confirmBurst = await Promise.all(
      Array.from({ length: 5 }).map(() =>
        fetch(`${BASE_URL}/api/bookings/${booking3Id}/confirm`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Cookie: cookieA,
            "Idempotency-Key": idemKey,
          },
          body: JSON.stringify({ method: "CARD" }),
        }).then(async (r) => ({ status: r.status, body: await r.json() }))
      )
    );

    assert.ok(
      confirmBurst.every(
        (r) => r.status === 200 && r.body.booking.status === "CONFIRMED"
      ),
      "All 5 idempotent confirmations must return 200 CONFIRMED"
    );

    const successPayments = confirmBurst[0].body.booking.payments.filter(
      (p: { status: string }) => p.status === "SUCCESS"
    );
    assert.equal(successPayments.length, 1, "Only 1 SUCCESS payment may exist");

    if (prisma) {
      const paymentCount = await prisma.payment.count({
        where: { bookingId: booking3Id, status: "SUCCESS" },
      });
      assert.equal(paymentCount, 1);
    }

    printScenarioResult(
      3,
      "Duplicate Confirmation Requests & Retry (Idempotency)",
      true,
      `Simulated 402 failure preserved hold; 5 concurrent confirms with same Idempotency-Key -> all 200 OK, 1 SUCCESS Payment.`
    );

    // -----------------------------------------------------------------------
    // Scenario 4: Cancellations & inventory release
    // -----------------------------------------------------------------------
    const beforeAvailRes = await fetch(
      `${BASE_URL}/api/trains/${train.id}/seats?date=${train.journeyDate}`
    );
    const beforeAvailData = await beforeAvailRes.json();
    const availBefore = beforeAvailData.seats.filter(
      (s: { status: string }) => s.status === "AVAILABLE"
    ).length;

    const cancelRes = await fetch(
      `${BASE_URL}/api/bookings/${booking3Id}/cancel`,
      { method: "POST", headers: { Cookie: cookieA } }
    );
    assert.equal(cancelRes.status, 200);
    const cancelData = await cancelRes.json();
    assert.equal(cancelData.booking.status, "CANCELLED");
    assert.ok(
      cancelData.booking.payments.some(
        (p: { status: string }) => p.status === "REFUNDED"
      ),
      "Payment must be marked REFUNDED"
    );

    const afterAvailRes = await fetch(
      `${BASE_URL}/api/trains/${train.id}/seats?date=${train.journeyDate}`
    );
    const afterAvailData = await afterAvailRes.json();
    const availAfter = afterAvailData.seats.filter(
      (s: { status: string }) => s.status === "AVAILABLE"
    ).length;

    assert.equal(
      availAfter,
      availBefore + 1,
      "Available seat count must increment by 1"
    );

    printScenarioResult(
      4,
      "Cancellations & Inventory Release",
      true,
      `Booking CANCELLED, Payment REFUNDED, available seats: ${availBefore} -> ${availAfter}`
    );

    // -----------------------------------------------------------------------
    // Scenario 5: Authorization & RBAC checks
    // -----------------------------------------------------------------------
    const unauthRes = await fetch(`${BASE_URL}/api/bookings/my`);
    assert.equal(unauthRes.status, 401, "Unauthenticated request must return 401");

    const targetSeat4 = availableSeats[3];
    const hold4Res = await fetch(`${BASE_URL}/api/bookings/hold`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        trainId: train.id,
        journeyDate: train.journeyDate,
        seatIds: [targetSeat4.id],
      }),
    });
    const hold4Data = await hold4Res.json();
    const booking4Id = hold4Data.booking.id;

    const bViewRes = await fetch(`${BASE_URL}/api/bookings/${booking4Id}`, {
      headers: { Cookie: cookieB },
    });
    const bConfirmRes = await fetch(
      `${BASE_URL}/api/bookings/${booking4Id}/confirm`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieB,
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ method: "UPI" }),
      }
    );
    const bCancelRes = await fetch(
      `${BASE_URL}/api/bookings/${booking4Id}/cancel`,
      { method: "POST", headers: { Cookie: cookieB } }
    );
    const passengerAdminRes = await fetch(`${BASE_URL}/api/admin/overview`, {
      headers: { Cookie: cookieA },
    });
    const adminOverviewRes = await fetch(`${BASE_URL}/api/admin/overview`, {
      headers: { Cookie: cookieAdmin },
    });

    assert.equal(bViewRes.status, 403);
    assert.equal(bConfirmRes.status, 403);
    assert.equal(bCancelRes.status, 403);
    assert.equal(passengerAdminRes.status, 403);
    assert.equal(adminOverviewRes.status, 200);

    await fetch(`${BASE_URL}/api/bookings/${booking4Id}/cancel`, {
      method: "POST",
      headers: { Cookie: cookieA },
    });

    printScenarioResult(
      5,
      "Authorization & RBAC Checks",
      true,
      `Unauth: 401 | Cross-user view/confirm/cancel: 403/403/403 | Passenger->Admin: 403 | Admin->Admin: 200`
    );

    console.log("\n==============================================================");
    console.log("  ALL 5 VERIFICATION SCENARIOS PASSED SUCCESSFULLY");
    console.log("==============================================================\n");
  } finally {
    if (prisma) {
      await prisma.$disconnect();
    }
  }
}

main().catch((err) => {
  console.error("\n[FAIL] Verification failed:", err);
  process.exit(1);
});
