import { getStationCode } from "./stations";

export interface RouteStop {
  code: string;
  name: string;
  distanceKm: number;
  platform: string;
  offsetRatio: number; // 0.0 (source) -> 1.0 (destination)
}

const ROUTE_STOPS_BY_TRAIN: Record<string, RouteStop[]> = {
  "12951": [
    { code: "MMCT", name: "Mumbai Central", distanceKm: 0, platform: "PF 1", offsetRatio: 0 },
    { code: "BVI", name: "Borivali", distanceKm: 30, platform: "PF 4", offsetRatio: 0.1 },
    { code: "VAPI", name: "Vapi", distanceKm: 168, platform: "PF 2", offsetRatio: 0.32 },
    { code: "ST", name: "Surat", distanceKm: 263, platform: "PF 1", offsetRatio: 0.52 },
    { code: "BRC", name: "Vadodara Jn", distanceKm: 392, platform: "PF 3", offsetRatio: 0.76 },
    { code: "ANND", name: "Anand Jn", distanceKm: 427, platform: "PF 2", offsetRatio: 0.86 },
    { code: "ADI", name: "Ahmedabad Jn", distanceKm: 492, platform: "PF 1", offsetRatio: 1 },
  ],
  "12957": [
    { code: "ADI", name: "Ahmedabad Jn", distanceKm: 0, platform: "PF 2", offsetRatio: 0 },
    { code: "MSH", name: "Mahesana Jn", distanceKm: 68, platform: "PF 1", offsetRatio: 0.11 },
    { code: "ABR", name: "Abu Road", distanceKm: 186, platform: "PF 3", offsetRatio: 0.27 },
    { code: "AII", name: "Ajmer Jn", distanceKm: 491, platform: "PF 1", offsetRatio: 0.56 },
    { code: "JP", name: "Jaipur Jn", distanceKm: 626, platform: "PF 4", offsetRatio: 0.72 },
    { code: "GGN", name: "Gurgaon", distanceKm: 903, platform: "PF 2", offsetRatio: 0.93 },
    { code: "NDLS", name: "New Delhi", distanceKm: 934, platform: "PF 5", offsetRatio: 1 },
  ],
  "11013": [
    { code: "PUNE", name: "Pune Jn", distanceKm: 0, platform: "PF 3", offsetRatio: 0 },
    { code: "STR", name: "Satara", distanceKm: 145, platform: "PF 1", offsetRatio: 0.18 },
    { code: "MRJ", name: "Miraj Jn", distanceKm: 279, platform: "PF 2", offsetRatio: 0.34 },
    { code: "UBL", name: "Hubballi Jn", distanceKm: 558, platform: "PF 1", offsetRatio: 0.62 },
    { code: "DVG", name: "Davanagere", distanceKm: 702, platform: "PF 2", offsetRatio: 0.78 },
    { code: "SBC", name: "KSR Bengaluru", distanceKm: 1028, platform: "PF 6", offsetRatio: 1 },
  ],
  "22436": [
    { code: "NDLS", name: "New Delhi", distanceKm: 0, platform: "PF 16", offsetRatio: 0 },
    { code: "CNB", name: "Kanpur Central", distanceKm: 440, platform: "PF 1", offsetRatio: 0.54 },
    { code: "PRYJ", name: "Prayagraj Jn", distanceKm: 635, platform: "PF 6", offsetRatio: 0.79 },
    { code: "BSB", name: "Varanasi Jn", distanceKm: 759, platform: "PF 1", offsetRatio: 1 },
  ],
  "12608": [
    { code: "SBC", name: "KSR Bengaluru", distanceKm: 0, platform: "PF 4", offsetRatio: 0 },
    { code: "BWT", name: "Bangarapet Jn", distanceKm: 70, platform: "PF 2", offsetRatio: 0.2 },
    { code: "JTJ", name: "Jolarpettai Jn", distanceKm: 148, platform: "PF 3", offsetRatio: 0.42 },
    { code: "KPD", name: "Katpadi Jn", distanceKm: 232, platform: "PF 1", offsetRatio: 0.66 },
    { code: "AJJ", name: "Arakkonam Jn", distanceKm: 293, platform: "PF 2", offsetRatio: 0.82 },
    { code: "MAS", name: "MGR Chennai Central", distanceKm: 362, platform: "PF 7", offsetRatio: 1 },
  ],
  "12953": [
    { code: "MMCT", name: "Mumbai Central", distanceKm: 0, platform: "PF 3", offsetRatio: 0 },
    { code: "ST", name: "Surat", distanceKm: 263, platform: "PF 1", offsetRatio: 0.22 },
    { code: "BRC", name: "Vadodara Jn", distanceKm: 392, platform: "PF 2", offsetRatio: 0.34 },
    { code: "RTM", name: "Ratlam Jn", distanceKm: 653, platform: "PF 4", offsetRatio: 0.54 },
    { code: "KOTA", name: "Kota Jn", distanceKm: 920, platform: "PF 1", offsetRatio: 0.72 },
    { code: "NZM", name: "Hazrat Nizamuddin", distanceKm: 1377, platform: "PF 3", offsetRatio: 0.96 },
    { code: "NDLS", name: "New Delhi", distanceKm: 1384, platform: "PF 5", offsetRatio: 1 },
  ],
  "22954": [
    { code: "MMCT", name: "Mumbai Central", distanceKm: 0, platform: "PF 2", offsetRatio: 0 },
    { code: "VAPI", name: "Vapi", distanceKm: 168, platform: "PF 1", offsetRatio: 0.3 },
    { code: "ST", name: "Surat", distanceKm: 263, platform: "PF 2", offsetRatio: 0.52 },
    { code: "BRC", name: "Vadodara Jn", distanceKm: 392, platform: "PF 4", offsetRatio: 0.78 },
    { code: "ADI", name: "Ahmedabad Jn", distanceKm: 492, platform: "PF 3", offsetRatio: 1 },
  ],
  "12009": [
    { code: "MMCT", name: "Mumbai Central", distanceKm: 0, platform: "PF 4", offsetRatio: 0 },
    { code: "BVI", name: "Borivali", distanceKm: 30, platform: "PF 5", offsetRatio: 0.1 },
    { code: "ST", name: "Surat", distanceKm: 263, platform: "PF 1", offsetRatio: 0.52 },
    { code: "BRC", name: "Vadodara Jn", distanceKm: 392, platform: "PF 2", offsetRatio: 0.78 },
    { code: "ADI", name: "Ahmedabad Jn", distanceKm: 492, platform: "PF 1", offsetRatio: 1 },
  ],
  "12302": [
    { code: "NDLS", name: "New Delhi", distanceKm: 0, platform: "PF 9", offsetRatio: 0 },
    { code: "CNB", name: "Kanpur Central", distanceKm: 440, platform: "PF 2", offsetRatio: 0.3 },
    { code: "PRYJ", name: "Prayagraj Jn", distanceKm: 635, platform: "PF 4", offsetRatio: 0.44 },
    { code: "DDU", name: "Pt DD Upadhyaya Jn", distanceKm: 787, platform: "PF 1", offsetRatio: 0.56 },
    { code: "DHN", name: "Dhanbad Jn", distanceKm: 1185, platform: "PF 3", offsetRatio: 0.82 },
    { code: "HWH", name: "Howrah Jn", distanceKm: 1451, platform: "PF 8", offsetRatio: 1 },
  ],
  "20608": [
    { code: "MAS", name: "MGR Chennai Central", distanceKm: 0, platform: "PF 5", offsetRatio: 0 },
    { code: "KPD", name: "Katpadi Jn", distanceKm: 130, platform: "PF 2", offsetRatio: 0.36 },
    { code: "JTJ", name: "Jolarpettai Jn", distanceKm: 214, platform: "PF 1", offsetRatio: 0.58 },
    { code: "SBC", name: "KSR Bengaluru", distanceKm: 362, platform: "PF 6", offsetRatio: 1 },
  ],
};

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function formatMinutesAsHHMM(totalMins: number): string {
  const wrapped = ((Math.round(totalMins) % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export interface LiveStopStatus {
  code: string;
  name: string;
  distanceKm: number;
  platform: string;
  scheduledTime: string;
  estimatedTime: string;
  status: "DEPARTED" | "CURRENT" | "UPCOMING";
}

export interface LiveTrainTracking {
  trainNumber: string;
  name: string;
  sourceStation: string;
  destStation: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  delayMinutes: number;
  speedKmph: number;
  progressPercent: number;
  currentSegmentLabel: string;
  nextStationName: string;
  nextStationEta: string;
  totalDistanceKm: number;
  coveredDistanceKm: number;
  stops: LiveStopStatus[];
  updatedAt: string;
}

export function buildLiveTrainStatus(train: {
  trainNumber: string;
  name: string;
  sourceStation: string;
  destStation: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
}): LiveTrainTracking {
  const baseStops: RouteStop[] = ROUTE_STOPS_BY_TRAIN[train.trainNumber] || [
    {
      code: getStationCode(train.sourceStation),
      name: train.sourceStation,
      distanceKm: 0,
      platform: "PF 1",
      offsetRatio: 0,
    },
    {
      code: "MID",
      name: "Midway Junction",
      distanceKm: Math.round(train.durationMinutes * 0.6),
      platform: "PF 2",
      offsetRatio: 0.5,
    },
    {
      code: getStationCode(train.destStation),
      name: train.destStation,
      distanceKm: Math.round(train.durationMinutes * 1.2),
      platform: "PF 3",
      offsetRatio: 1,
    },
  ];

  // Deterministic, realistic live progress that advances gently with real clock
  const seed = train.trainNumber
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const clockCycle = ((Date.now() / 1000 / 8 + seed * 7) % 72) + 18; // 18%..90%
  const progress = Math.min(0.92, Math.max(0.15, clockCycle / 100));
  const delayMinutes = seed % 3 === 0 ? 0 : (seed % 5) + 2;
  const speedKmph = train.name.includes("Vande") || train.name.includes("Rajdhani")
    ? 114 + (seed % 14)
    : 86 + (seed % 16);

  const depMins = parseHHMM(train.departureTime);
  const totalDistanceKm = baseStops[baseStops.length - 1].distanceKm;
  const coveredDistanceKm = Math.round(totalDistanceKm * progress);

  let currentIdx = 0;
  for (let i = 0; i < baseStops.length; i++) {
    if (baseStops[i].offsetRatio <= progress) {
      currentIdx = i;
    }
  }

  const stops: LiveStopStatus[] = baseStops.map((s, idx) => {
    const schedMins = depMins + train.durationMinutes * s.offsetRatio;
    const estMins = schedMins + (idx === 0 ? 0 : delayMinutes);
    const status: LiveStopStatus["status"] =
      idx < currentIdx ? "DEPARTED" : idx === currentIdx ? "CURRENT" : "UPCOMING";
    return {
      code: s.code,
      name: s.name,
      distanceKm: s.distanceKm,
      platform: s.platform,
      scheduledTime: formatMinutesAsHHMM(schedMins),
      estimatedTime: formatMinutesAsHHMM(estMins),
      status,
    };
  });

  const currentStop = stops[currentIdx];
  const nextStop = stops[Math.min(stops.length - 1, currentIdx + 1)];

  return {
    trainNumber: train.trainNumber,
    name: train.name,
    sourceStation: train.sourceStation,
    destStation: train.destStation,
    departureTime: train.departureTime,
    arrivalTime: train.arrivalTime,
    durationMinutes: train.durationMinutes,
    delayMinutes,
    speedKmph,
    progressPercent: Math.round(progress * 100),
    currentSegmentLabel:
      currentIdx === stops.length - 1
        ? `Arrived at ${currentStop.name}`
        : `Crossed ${currentStop.name} · En route to ${nextStop.name}`,
    nextStationName: nextStop.name,
    nextStationEta: nextStop.estimatedTime,
    totalDistanceKm,
    coveredDistanceKm,
    stops,
    updatedAt: new Date().toISOString(),
  };
}
