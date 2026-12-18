export interface StationOption {
  code: string;
  name: string;
  city: string;
}

export const POPULAR_STATIONS: StationOption[] = [
  { code: "MMCT", name: "Mumbai Central", city: "Mumbai" },
  { code: "ADI", name: "Ahmedabad Jn", city: "Ahmedabad" },
  { code: "NDLS", name: "New Delhi", city: "Delhi" },
  { code: "PUNE", name: "Pune Jn", city: "Pune" },
  { code: "SBC", name: "KSR Bengaluru", city: "Bengaluru" },
  { code: "BSB", name: "Varanasi Jn", city: "Varanasi" },
  { code: "MAS", name: "MGR Chennai Central", city: "Chennai" },
  { code: "HWH", name: "Howrah Jn", city: "Kolkata" },
];

export const QUICK_ROUTES = [
  { source: "Mumbai Central", destination: "Ahmedabad Jn", label: "Mumbai → Ahmedabad" },
  { source: "Ahmedabad Jn", destination: "New Delhi", label: "Ahmedabad → New Delhi" },
  { source: "Mumbai Central", destination: "New Delhi", label: "Mumbai → New Delhi" },
  { source: "New Delhi", destination: "Howrah Jn", label: "Delhi → Kolkata" },
  { source: "Pune Jn", destination: "KSR Bengaluru", label: "Pune → Bengaluru" },
  { source: "New Delhi", destination: "Varanasi Jn", label: "Delhi → Varanasi" },
  { source: "KSR Bengaluru", destination: "MGR Chennai Central", label: "Bengaluru → Chennai" },
];

export function getCurrentIstDateAndTime(): { date: string; time: string } {
  const now = new Date();
  const istParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) =>
    istParts.find((p) => p.type === type)?.value ?? "00";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${hour}:${get("minute")}`,
  };
}

export function getTodayIsoDate(): string {
  return getCurrentIstDateAndTime().date;
}

export function getUpcomingDates(days = 7): string[] {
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

export function getStationCode(stationName: string): string {
  const found = POPULAR_STATIONS.find(
    (s) => s.name.toLowerCase() === stationName.toLowerCase()
  );
  if (found) return found.code;
  return stationName
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 4);
}

export interface BerthInfo {
  short: string;
  full: string;
}

export function getBerthInfo(travelClass: string, seatNumber: number): BerthInfo {
  const cls = travelClass.toUpperCase();
  if (cls === "CC") {
    const pos = ((seatNumber - 1) % 5) + 1;
    if (pos === 1 || pos === 5) return { short: "W", full: "Window Seat" };
    if (pos === 2) return { short: "M", full: "Middle Seat" };
    return { short: "A", full: "Aisle Seat" };
  }
  if (cls === "1A" || cls === "CLASS_1A") {
    return seatNumber % 2 === 1
      ? { short: "LB", full: "Lower Berth (Cabin)" }
      : { short: "UB", full: "Upper Berth (Cabin)" };
  }
  if (cls === "2A" || cls === "CLASS_2A") {
    const pos = ((seatNumber - 1) % 6) + 1;
    if (pos === 1 || pos === 3) return { short: "LB", full: "Lower Berth" };
    if (pos === 2 || pos === 4) return { short: "UB", full: "Upper Berth" };
    if (pos === 5) return { short: "SL", full: "Side Lower" };
    return { short: "SU", full: "Side Upper" };
  }
  // 3A / SL 8-berth bay
  const pos = ((seatNumber - 1) % 8) + 1;
  if (pos === 1 || pos === 4) return { short: "LB", full: "Lower Berth" };
  if (pos === 2 || pos === 5) return { short: "MB", full: "Middle Berth" };
  if (pos === 3 || pos === 6) return { short: "UB", full: "Upper Berth" };
  if (pos === 7) return { short: "SL", full: "Side Lower" };
  return { short: "SU", full: "Side Upper" };
}

