import { PrismaClient, TravelClass, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function getUpcomingDates(days = 7): string[] {
  const dates: string[] = [];
  const base = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    dates.push(`${y}-${m}-${day}`);
  }
  return dates;
}

interface SeedCoach {
  coachCode: string;
  travelClass: TravelClass;
  totalSeats: number;
  baseFare: number;
}

interface SeedTrain {
  trainNumber: string;
  name: string;
  sourceStation: string;
  destStation: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  coaches: SeedCoach[];
}

const TRAINS: SeedTrain[] = [
  {
    trainNumber: "12951",
    name: "VeloRail Tejas Rajdhani",
    sourceStation: "Mumbai Central",
    destStation: "Ahmedabad Jn",
    departureTime: "06:25",
    arrivalTime: "12:40",
    durationMinutes: 375,
    coaches: [
      { coachCode: "H1", travelClass: "CLASS_1A", totalSeats: 18, baseFare: 2850 },
      { coachCode: "A1", travelClass: "CLASS_2A", totalSeats: 32, baseFare: 1690 },
      { coachCode: "B1", travelClass: "CLASS_3A", totalSeats: 40, baseFare: 1180 },
      { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 920 },
    ],
  },
  {
    trainNumber: "12957",
    name: "Swarna Jayanti Rajdhani",
    sourceStation: "Ahmedabad Jn",
    destStation: "New Delhi",
    departureTime: "19:05",
    arrivalTime: "07:30",
    durationMinutes: 745,
    coaches: [
      { coachCode: "H1", travelClass: "CLASS_1A", totalSeats: 18, baseFare: 3650 },
      { coachCode: "A1", travelClass: "CLASS_2A", totalSeats: 32, baseFare: 2150 },
      { coachCode: "B1", travelClass: "CLASS_3A", totalSeats: 48, baseFare: 1540 },
      { coachCode: "S1", travelClass: "SL", totalSeats: 48, baseFare: 620 },
    ],
  },
  {
    trainNumber: "11013",
    name: "Deccan Sahyadri Express",
    sourceStation: "Pune Jn",
    destStation: "KSR Bengaluru",
    departureTime: "20:15",
    arrivalTime: "11:45",
    durationMinutes: 930,
    coaches: [
      { coachCode: "A1", travelClass: "CLASS_2A", totalSeats: 32, baseFare: 1890 },
      { coachCode: "B1", travelClass: "CLASS_3A", totalSeats: 44, baseFare: 1320 },
      { coachCode: "S1", travelClass: "SL", totalSeats: 48, baseFare: 495 },
      { coachCode: "S2", travelClass: "SL", totalSeats: 48, baseFare: 495 },
    ],
  },
  {
    trainNumber: "22436",
    name: "Vande Bharat Express",
    sourceStation: "New Delhi",
    destStation: "Varanasi Jn",
    departureTime: "06:00",
    arrivalTime: "14:00",
    durationMinutes: 480,
    coaches: [
      { coachCode: "E1", travelClass: "CLASS_1A", totalSeats: 24, baseFare: 3250 },
      { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 1750 },
      { coachCode: "C2", travelClass: "CC", totalSeats: 48, baseFare: 1750 },
    ],
  },
  {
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
      { coachCode: "B1", travelClass: "CLASS_3A", totalSeats: 40, baseFare: 940 },
      { coachCode: "S1", travelClass: "SL", totalSeats: 48, baseFare: 320 },
    ],
  },
  {
    trainNumber: "12953",
    name: "August Kranti Rajdhani",
    sourceStation: "Mumbai Central",
    destStation: "New Delhi",
    departureTime: "17:10",
    arrivalTime: "09:43",
    durationMinutes: 993,
    coaches: [
      { coachCode: "H1", travelClass: "CLASS_1A", totalSeats: 18, baseFare: 4250 },
      { coachCode: "A1", travelClass: "CLASS_2A", totalSeats: 32, baseFare: 2540 },
      { coachCode: "B1", travelClass: "CLASS_3A", totalSeats: 48, baseFare: 1790 },
    ],
  },
  {
    trainNumber: "22954",
    name: "Gujarat Superfast Express",
    sourceStation: "Mumbai Central",
    destStation: "Ahmedabad Jn",
    departureTime: "22:40",
    arrivalTime: "06:10",
    durationMinutes: 450,
    coaches: [
      { coachCode: "A1", travelClass: "CLASS_2A", totalSeats: 32, baseFare: 1490 },
      { coachCode: "B1", travelClass: "CLASS_3A", totalSeats: 44, baseFare: 1050 },
      { coachCode: "S1", travelClass: "SL", totalSeats: 48, baseFare: 390 },
      { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 780 },
    ],
  },
  {
    trainNumber: "12009",
    name: "Mumbai-Ahmedabad Shatabdi",
    sourceStation: "Mumbai Central",
    destStation: "Ahmedabad Jn",
    departureTime: "21:30",
    arrivalTime: "04:45",
    durationMinutes: 435,
    coaches: [
      { coachCode: "E1", travelClass: "CLASS_1A", totalSeats: 24, baseFare: 2490 },
      { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 1180 },
      { coachCode: "C2", travelClass: "CC", totalSeats: 48, baseFare: 1180 },
    ],
  },
  {
    trainNumber: "12302",
    name: "Howrah Rajdhani Express",
    sourceStation: "New Delhi",
    destStation: "Howrah Jn",
    departureTime: "16:55",
    arrivalTime: "09:55",
    durationMinutes: 1020,
    coaches: [
      { coachCode: "H1", travelClass: "CLASS_1A", totalSeats: 18, baseFare: 4480 },
      { coachCode: "A1", travelClass: "CLASS_2A", totalSeats: 32, baseFare: 2690 },
      { coachCode: "B1", travelClass: "CLASS_3A", totalSeats: 48, baseFare: 1890 },
    ],
  },
  {
    trainNumber: "20608",
    name: "Mysuru Vande Bharat",
    sourceStation: "MGR Chennai Central",
    destStation: "KSR Bengaluru",
    departureTime: "17:50",
    arrivalTime: "22:25",
    durationMinutes: 275,
    coaches: [
      { coachCode: "E1", travelClass: "CLASS_1A", totalSeats: 24, baseFare: 2150 },
      { coachCode: "C1", travelClass: "CC", totalSeats: 48, baseFare: 1090 },
      { coachCode: "C2", travelClass: "CC", totalSeats: 48, baseFare: 1090 },
    ],
  },
];

async function main() {
  console.log("Seeding VeloRail database...");

  const [adminHash, userHash] = await Promise.all([
    bcrypt.hash("Admin@123", 10),
    bcrypt.hash("User@123", 10),
  ]);

  const users = [
    {
      name: "VeloRail Admin",
      email: "admin@velorail.in",
      passwordHash: adminHash,
      role: UserRole.ADMIN,
    },
    {
      name: "Onkar Kulkarni",
      email: "onkar@iitgn.ac.in",
      passwordHash: userHash,
      role: UserRole.PASSENGER,
    },
    {
      name: "Aarav Mehta",
      email: "aarav@iitgn.ac.in",
      passwordHash: userHash,
      role: UserRole.PASSENGER,
    },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, passwordHash: u.passwordHash, role: u.role },
      create: u,
    });
  }
  console.log("Seeded 3 users (1 Admin, 2 Passengers).");

  const dates = getUpcomingDates(7);

  for (const t of TRAINS) {
    const train = await prisma.train.upsert({
      where: { trainNumber: t.trainNumber },
      update: {
        name: t.name,
        sourceStation: t.sourceStation,
        destStation: t.destStation,
        departureTime: t.departureTime,
        arrivalTime: t.arrivalTime,
        durationMinutes: t.durationMinutes,
      },
      create: {
        trainNumber: t.trainNumber,
        name: t.name,
        sourceStation: t.sourceStation,
        destStation: t.destStation,
        departureTime: t.departureTime,
        arrivalTime: t.arrivalTime,
        durationMinutes: t.durationMinutes,
      },
    });

    for (const c of t.coaches) {
      const coach = await prisma.coach.upsert({
        where: {
          trainId_coachCode: {
            trainId: train.id,
            coachCode: c.coachCode,
          },
        },
        update: {
          travelClass: c.travelClass,
          totalSeats: c.totalSeats,
          baseFare: c.baseFare,
        },
        create: {
          trainId: train.id,
          coachCode: c.coachCode,
          travelClass: c.travelClass,
          totalSeats: c.totalSeats,
          baseFare: c.baseFare,
        },
      });

      const seatsPayload: {
        trainId: string;
        coachId: string;
        seatNumber: number;
        journeyDate: string;
      }[] = [];

      for (const date of dates) {
        for (let seatNum = 1; seatNum <= c.totalSeats; seatNum++) {
          seatsPayload.push({
            trainId: train.id,
            coachId: coach.id,
            seatNumber: seatNum,
            journeyDate: date,
          });
        }
      }

      await prisma.seatInventory.createMany({
        data: seatsPayload,
        skipDuplicates: true,
      });
    }
    console.log(`Seeded train ${t.trainNumber} (${t.name}) with ${dates.length}-day inventory.`);
  }

  console.log("VeloRail seed complete.");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
