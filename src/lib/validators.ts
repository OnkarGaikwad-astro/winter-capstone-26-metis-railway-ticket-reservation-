import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Invalid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const passengerInputSchema = z.object({
  seatInventoryId: z.string().min(1),
  passengerName: z.string().trim().min(2, "Passenger name required").max(80),
  passengerAge: z.coerce.number().int().min(1).max(120),
  passengerGender: z.enum(["MALE", "FEMALE", "OTHER"]),
});

export const holdBookingSchema = z.object({
  trainId: z.string().min(1),
  journeyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  seatIds: z
    .array(z.string().min(1))
    .min(1, "Select at least 1 seat")
    .max(6, "Maximum 6 seats per booking"),
  passengers: z.array(passengerInputSchema).optional(),
});

export const confirmBookingSchema = z.object({
  method: z.enum(["UPI", "CARD", "NETBANKING"]).default("UPI"),
  simulateFailure: z.boolean().optional().default(false),
  passengers: z
    .array(
      z.object({
        seatInventoryId: z.string().min(1),
        passengerName: z.string().trim().min(2).max(80),
        passengerAge: z.coerce.number().int().min(1).max(120),
        passengerGender: z.enum(["MALE", "FEMALE", "OTHER"]),
      })
    )
    .optional(),
});

export const createTrainSchema = z.object({
  trainNumber: z.string().trim().min(3).max(10),
  name: z.string().trim().min(3).max(100),
  sourceStation: z.string().trim().min(2).max(80),
  destStation: z.string().trim().min(2).max(80),
  departureTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
  arrivalTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format"),
  durationMinutes: z.coerce.number().int().min(15).max(4000),
  coaches: z
    .array(
      z.object({
        coachCode: z.string().trim().min(1).max(6),
        travelClass: z.enum(["1A", "2A", "3A", "SL", "CC"]),
        totalSeats: z.coerce.number().int().min(8).max(80),
        baseFare: z.coerce.number().int().min(50).max(50000),
      })
    )
    .min(1, "At least one coach is required"),
});
