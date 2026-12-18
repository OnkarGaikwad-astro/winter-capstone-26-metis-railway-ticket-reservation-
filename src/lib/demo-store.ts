import bcrypt from "bcryptjs";
import { generatePnr } from "./booking-helpers";
import { getUpcomingDates } from "./stations";

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: "PASSENGER" | "ADMIN";
  createdAt: string;
}

export interface DemoCoach {
  id: string;
  trainId: string;
  coachCode: string;
  travelClass: string;
  totalSeats: number;
  baseFare: number;
}

export interface DemoTrain {
  id: string;
  trainNumber: string;
  name: string;
  sourceStation: string;
  destStation: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
}

export interface DemoSeatInventory {
  id: string;
  trainId: string;
  coachId: string;
  seatNumber: number;
  journeyDate: string;
  status: "AVAILABLE" | "HELD" | "BOOKED";
  heldByBookingId: string | null;
  holdExpiresAt: string | null;
  version: number;
}

export interface DemoBookingSeat {
  id: string;
  bookingId: string;
  seatInventoryId: string;
  passengerName: string;
  passengerAge: number;
  passengerGender: "MALE" | "FEMALE" | "OTHER";
}

export interface DemoPayment {
  id: string;
  bookingId: string;
  amount: number;
  status: "PENDING" | "SUCCESS" | "FAILED" | "REFUNDED";
  method: "UPI" | "CARD" | "NETBANKING";
  idempotencyKey: string;
  createdAt: string;
}

export interface DemoBooking {
  id: string;
  pnr: string;
  userId: string;
  trainId: string;
  journeyDate: string;
  status: "HOLDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED" | "FAILED";
  totalAmount: number;
  idempotencyKey: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DemoStoreState {
  users: DemoUser[];
  trains: DemoTrain[];
  coaches: DemoCoach[];
  seats: DemoSeatInventory[];
  bookings: DemoBooking[];
  bookingSeats: DemoBookingSeat[];
  payments: DemoPayment[];
  dbAvailable: boolean | null;
}

const globalForDemo = globalThis as unknown as {
  __velorailDemo?: DemoStoreState;
};

function createSeededDemoStore(): DemoStoreState {
  const adminHash = bcrypt.hashSync("Admin@123", 10);
  const userHash = bcrypt.hashSync("User@123", 10);

  const users: DemoUser[] = [
    {
      id: "user_admin_1",
      name: "VeloRail Admin",
      email: "admin@velorail.in",
      passwordHash: adminHash,
      role: "ADMIN",
      createdAt: new Date().toISOString(),
    },
    {
      id: "user_onkar_1",
      name: "Onkar Kulkarni",
      email: "onkar@iitgn.ac.in",
      passwordHash: userHash,
      role: "PASSENGER",
      createdAt: new Date().toISOString(),
    },
    {
      id: "user_aarav_1",
      name: "Aarav Mehta",
      email: "aarav@iitgn.ac.in",
      passwordHash: userHash,
      role: "PASSENGER",
      createdAt: new Date().toISOString(),
    },
  ];

  const trainConfigs = [
    {
      id: "train_12951",
      trainNumber: "12951",
      name: "VeloRail Tejas Rajdhani",
      sourceStation: "Mumbai Central",
      destStation: "Ahmedabad Jn",
      departureTime: "06:25",
      arrivalTime: "12:40",
      durationMinutes: 375,
      coaches: [
        { coachCode: "H1", travelClass: "1A", totalSeats: 18, baseFare: 2850 },
        { coachCode: "A1", travelClass: "2A", totalSeats: 32, baseFare: 1690 },
        { coachCode: "B1", travelClass: "3A", totalSeats: 40, baseFare: 1180 },
        { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 920 },
      ],
    },
    {
      id: "train_12957",
      trainNumber: "12957",
      name: "Swarna Jayanti Rajdhani",
      sourceStation: "Ahmedabad Jn",
      destStation: "New Delhi",
      departureTime: "19:05",
      arrivalTime: "07:30",
      durationMinutes: 745,
      coaches: [
        { coachCode: "H1", travelClass: "1A", totalSeats: 18, baseFare: 3650 },
        { coachCode: "A1", travelClass: "2A", totalSeats: 32, baseFare: 2150 },
        { coachCode: "B1", travelClass: "3A", totalSeats: 48, baseFare: 1540 },
        { coachCode: "S1", travelClass: "SL", totalSeats: 48, baseFare: 620 },
      ],
    },
    {
      id: "train_11013",
      trainNumber: "11013",
      name: "Deccan Sahyadri Express",
      sourceStation: "Pune Jn",
      destStation: "KSR Bengaluru",
      departureTime: "20:15",
      arrivalTime: "11:45",
      durationMinutes: 930,
      coaches: [
        { coachCode: "A1", travelClass: "2A", totalSeats: 32, baseFare: 1890 },
        { coachCode: "B1", travelClass: "3A", totalSeats: 44, baseFare: 1320 },
        { coachCode: "S1", travelClass: "SL", totalSeats: 48, baseFare: 495 },
        { coachCode: "S2", travelClass: "SL", totalSeats: 48, baseFare: 495 },
      ],
    },
    {
      id: "train_22436",
      trainNumber: "22436",
      name: "Vande Bharat Express",
      sourceStation: "New Delhi",
      destStation: "Varanasi Jn",
      departureTime: "06:00",
      arrivalTime: "14:00",
      durationMinutes: 480,
      coaches: [
        { coachCode: "E1", travelClass: "1A", totalSeats: 24, baseFare: 3250 },
        { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 1750 },
        { coachCode: "C2", travelClass: "CC", totalSeats: 48, baseFare: 1750 },
      ],
    },
    {
      id: "train_12608",
      trainNumber: "12608",
      name: "Lalbagh Superfast",
      sourceStation: "KSR Bengaluru",
      destStation: "MGR Chennai Central",
      departureTime: "06:30",
      arrivalTime: "12:15",
      durationMinutes: 345,
      coaches: [
        { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 680 },
        { coachCode: "C2", travelClass: "CC", totalSeats: 48, baseFare: 680 },
      { coachCode: "B1", travelClass: "3A", totalSeats: 40, baseFare: 940 },
        { coachCode: "S1", travelClass: "SL", totalSeats: 48, baseFare: 320 },
      ],
    },
    {
      id: "train_12953",
      trainNumber: "12953",
      name: "August Kranti Rajdhani",
      sourceStation: "Mumbai Central",
      destStation: "New Delhi",
      departureTime: "17:10",
      arrivalTime: "09:43",
      durationMinutes: 993,
      coaches: [
        { coachCode: "H1", travelClass: "1A", totalSeats: 18, baseFare: 4250 },
        { coachCode: "A1", travelClass: "2A", totalSeats: 32, baseFare: 2540 },
        { coachCode: "B1", travelClass: "3A", totalSeats: 48, baseFare: 1790 },
      ],
    },
    {
      id: "train_22954",
      trainNumber: "22954",
      name: "Gujarat Superfast Express",
      sourceStation: "Mumbai Central",
      destStation: "Ahmedabad Jn",
      departureTime: "22:40",
      arrivalTime: "06:10",
      durationMinutes: 450,
      coaches: [
        { coachCode: "A1", travelClass: "2A", totalSeats: 32, baseFare: 1490 },
        { coachCode: "B1", travelClass: "3A", totalSeats: 44, baseFare: 1050 },
        { coachCode: "S1", travelClass: "SL", totalSeats: 48, baseFare: 390 },
        { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 780 },
      ],
    },
    {
      id: "train_12009",
      trainNumber: "12009",
      name: "Mumbai-Ahmedabad Shatabdi",
      sourceStation: "Mumbai Central",
      destStation: "Ahmedabad Jn",
      departureTime: "21:30",
      arrivalTime: "04:45",
      durationMinutes: 435,
      coaches: [
        { coachCode: "E1", travelClass: "1A", totalSeats: 24, baseFare: 2490 },
        { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 1180 },
        { coachCode: "C2", travelClass: "CC", totalSeats: 48, baseFare: 1180 },
      ],
    },
    {
      id: "train_12302",
      trainNumber: "12302",
      name: "Howrah Rajdhani Express",
      sourceStation: "New Delhi",
      destStation: "Howrah Jn",
      departureTime: "16:55",
      arrivalTime: "09:55",
      durationMinutes: 1020,
      coaches: [
        { coachCode: "H1", travelClass: "1A", totalSeats: 18, baseFare: 4480 },
        { coachCode: "A1", travelClass: "2A", totalSeats: 32, baseFare: 2690 },
        { coachCode: "B1", travelClass: "3A", totalSeats: 48, baseFare: 1890 },
      ],
    },
    {
      id: "train_20608",
      trainNumber: "20608",
      name: "Mysuru Vande Bharat",
      sourceStation: "MGR Chennai Central",
      destStation: "KSR Bengaluru",
      departureTime: "17:50",
      arrivalTime: "22:25",
      durationMinutes: 275,
      coaches: [
        { coachCode: "E1", travelClass: "1A", totalSeats: 24, baseFare: 2150 },
        { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 1090 },
        { coachCode: "C2", travelClass: "CC", totalSeats: 48, baseFare: 1090 },
      ],
    },
  ];

  const trains: DemoTrain[] = [];
  const coaches: DemoCoach[] = [];
  const seats: DemoSeatInventory[] = [];
  const dates = getUpcomingDates(7);

  for (const tc of trainConfigs) {
    trains.push({
      id: tc.id,
      trainNumber: tc.trainNumber,
      name: tc.name,
      sourceStation: tc.sourceStation,
      destStation: tc.destStation,
      departureTime: tc.departureTime,
      arrivalTime: tc.arrivalTime,
      durationMinutes: tc.durationMinutes,
    });

    for (const c of tc.coaches) {
      const coachId = `coach_${tc.trainNumber}_${c.coachCode}`;
      coaches.push({
        id: coachId,
        trainId: tc.id,
        coachCode: c.coachCode,
        travelClass: c.travelClass,
        totalSeats: c.totalSeats,
        baseFare: c.baseFare,
      });

      for (const date of dates) {
        for (let s = 1; s <= c.totalSeats; s++) {
          seats.push({
            id: `seat_${tc.trainNumber}_${c.coachCode}_${date}_${s}`,
            trainId: tc.id,
            coachId,
            seatNumber: s,
            journeyDate: date,
            status: "AVAILABLE",
            heldByBookingId: null,
            holdExpiresAt: null,
            version: 0,
          });
        }
      }
    }
  }

  // Pre-seed 1 confirmed booking for Onkar so "My Bookings" looks rich immediately
  const sampleDate = dates[0];
  const sampleCoach = coaches.find((c) => c.trainId === "train_12951" && c.coachCode === "A1")!;
  const sampleSeat1 = seats.find(
    (s) => s.coachId === sampleCoach.id && s.journeyDate === sampleDate && s.seatNumber === 5
  )!;
  const sampleSeat2 = seats.find(
    (s) => s.coachId === sampleCoach.id && s.journeyDate === sampleDate && s.seatNumber === 6
  )!;
  sampleSeat1.status = "BOOKED";
  sampleSeat2.status = "BOOKED";

  const sampleBookingId = "booking_demo_confirmed_1";
  sampleSeat1.heldByBookingId = sampleBookingId;
  sampleSeat2.heldByBookingId = sampleBookingId;

  const bookings: DemoBooking[] = [
    {
      id: sampleBookingId,
      pnr: generatePnr(),
      userId: "user_onkar_1",
      trainId: "train_12951",
      journeyDate: sampleDate,
      status: "CONFIRMED",
      totalAmount: sampleCoach.baseFare * 2,
      idempotencyKey: "demo-seed-idem-1",
      createdAt: new Date(Date.now() - 3600_000).toISOString(),
      updatedAt: new Date(Date.now() - 3600_000).toISOString(),
    },
  ];

  const bookingSeats: DemoBookingSeat[] = [
    {
      id: "bs_demo_1",
      bookingId: sampleBookingId,
      seatInventoryId: sampleSeat1.id,
      passengerName: "Onkar Kulkarni",
      passengerAge: 21,
      passengerGender: "MALE",
    },
    {
      id: "bs_demo_2",
      bookingId: sampleBookingId,
      seatInventoryId: sampleSeat2.id,
      passengerName: "Aarav Mehta",
      passengerAge: 21,
      passengerGender: "MALE",
    },
  ];

  const payments: DemoPayment[] = [
    {
      id: "pay_demo_1",
      bookingId: sampleBookingId,
      amount: sampleCoach.baseFare * 2,
      status: "SUCCESS",
      method: "UPI",
      idempotencyKey: "demo-seed-idem-1",
      createdAt: new Date(Date.now() - 3600_000).toISOString(),
    },
  ];

  // Mark 2 seats as HELD in another train so seat map shows HELD + BOOKED + AVAILABLE
  const vbCoach = coaches.find((c) => c.trainId === "train_22436" && c.coachCode === "C1");
  if (vbCoach) {
    const heldSeat = seats.find(
      (s) => s.coachId === vbCoach.id && s.journeyDate === sampleDate && s.seatNumber === 3
    );
    if (heldSeat) {
      heldSeat.status = "HELD";
      heldSeat.holdExpiresAt = new Date(Date.now() + 4 * 60_000).toISOString();
    }
    const bookedSeat = seats.find(
      (s) => s.coachId === vbCoach.id && s.journeyDate === sampleDate && s.seatNumber === 4
    );
    if (bookedSeat) {
      bookedSeat.status = "BOOKED";
    }
  }

  return {
    users,
    trains,
    coaches,
    seats,
    bookings,
    bookingSeats,
    payments,
    dbAvailable: null,
  };
}

export function getDemoStore(): DemoStoreState {
  if (!globalForDemo.__velorailDemo) {
    globalForDemo.__velorailDemo = createSeededDemoStore();
  }
  return globalForDemo.__velorailDemo;
}

export function releaseDemoExpiredHolds(): number {
  const store = getDemoStore();
  const now = Date.now();
  let released = 0;
  const expiredBookingIds = new Set<string>();

  for (const seat of store.seats) {
    if (
      seat.status === "HELD" &&
      seat.holdExpiresAt &&
      new Date(seat.holdExpiresAt).getTime() < now
    ) {
      if (seat.heldByBookingId) expiredBookingIds.add(seat.heldByBookingId);
      seat.status = "AVAILABLE";
      seat.heldByBookingId = null;
      seat.holdExpiresAt = null;
      seat.version += 1;
      released += 1;
    }
  }

  for (const b of store.bookings) {
    if (expiredBookingIds.has(b.id) && b.status === "HOLDING") {
      b.status = "EXPIRED";
      b.updatedAt = new Date().toISOString();
    }
  }

  return released;
}

export function hydrateDemoBooking(bookingId: string) {
  const store = getDemoStore();
  const booking = store.bookings.find((b) => b.id === bookingId);
  if (!booking) return null;
  const train = store.trains.find((t) => t.id === booking.trainId)!;
  const bookingSeats = store.bookingSeats
    .filter((bs) => bs.bookingId === booking.id)
    .map((bs) => {
      const seatInventory = store.seats.find((s) => s.id === bs.seatInventoryId)!;
      const coach = store.coaches.find((c) => c.id === seatInventory.coachId)!;
      return {
        ...bs,
        seatInventory: {
          ...seatInventory,
          coach,
        },
      };
    });
  const payments = store.payments
    .filter((p) => p.bookingId === booking.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    ...booking,
    train,
    bookingSeats,
    payments,
  };
}
