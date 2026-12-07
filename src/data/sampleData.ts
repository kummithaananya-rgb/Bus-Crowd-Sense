import { BusInfo, HistoricalRecord, RouteInfo } from '../types/transport';
import { calculateOccupancyPercent, getDayOfWeekName, parseTimeToMinutes } from '../utils/crowdUtils';

export const DEPARTURE_TIME_SLOTS = [
  '07:15 AM',
  '07:30 AM',
  '07:45 AM',
  '08:00 AM',
  '08:15 AM',
  '08:30 AM',
  '04:30 PM',
  '05:15 PM',
];

export const INITIAL_ROUTES: RouteInfo[] = [
  {
    id: 'route-hebbal',
    code: 'R-01',
    name: 'College – Hebbal',
    origin: 'College Main Campus',
    destination: 'Hebbal Flyover',
    stops: ['College Gate', 'Yelahanka New Town', 'Sahakara Nagar', 'Kodigehalli', 'Hebbal'],
    distanceKm: 18.4,
    estimatedMinutes: 42,
    active: true,
  },
  {
    id: 'route-yelahanka',
    code: 'R-02',
    name: 'College – Yelahanka',
    origin: 'College Main Campus',
    destination: 'Yelahanka Old Town',
    stops: ['College Gate', 'Bagalur Cross', 'BSF Campus', 'Yelahanka Satellite Town'],
    distanceKm: 12.6,
    estimatedMinutes: 28,
    active: true,
  },
  {
    id: 'route-majestic',
    code: 'R-03',
    name: 'College – Majestic',
    origin: 'College Main Campus',
    destination: 'Kempegowda Bus Station (Majestic)',
    stops: ['College Gate', 'Hebbal', 'Mekhri Circle', 'Palace Grounds', 'Malleshwaram', 'Majestic'],
    distanceKm: 24.8,
    estimatedMinutes: 58,
    active: true,
  },
  {
    id: 'route-ecity',
    code: 'R-04',
    name: 'College – Electronic City',
    origin: 'College Main Campus',
    destination: 'Electronic City Phase 1',
    stops: ['College Gate', 'Outer Ring Road', 'Marathahalli', 'Silk Board', 'Electronic City'],
    distanceKm: 36.2,
    estimatedMinutes: 75,
    active: true,
  },
  {
    id: 'route-krpuram',
    code: 'R-05',
    name: 'College – KR Puram',
    origin: 'College Main Campus',
    destination: 'KR Puram Railway Station',
    stops: ['College Gate', 'Hennur Cross', 'Kalyan Nagar', 'Ramamurthy Nagar', 'KR Puram'],
    distanceKm: 21.5,
    estimatedMinutes: 48,
    active: true,
  },
];

export const INITIAL_BUSES: BusInfo[] = [
  {
    id: 'bus-01',
    busNumber: 'Bus 01',
    routeId: 'route-hebbal',
    departureTime: '07:45 AM',
    departureMinutes: parseTimeToMinutes('07:45 AM'),
    currentPassengers: 44,
    capacity: 50,
    driverName: 'Ramesh Gowda',
    vehicleRegistration: 'KA-01-F-4821',
    notes: 'Primary morning Hebbal express',
  },
  {
    id: 'bus-02',
    busNumber: 'Bus 02',
    routeId: 'route-yelahanka',
    departureTime: '08:00 AM',
    departureMinutes: parseTimeToMinutes('08:00 AM'),
    currentPassengers: 31,
    capacity: 50,
    driverName: 'Mahesh Kumar',
    vehicleRegistration: 'KA-01-F-4822',
    notes: 'Via Yelahanka New Town',
  },
  {
    id: 'bus-03',
    busNumber: 'Bus 03',
    routeId: 'route-majestic',
    departureTime: '07:30 AM',
    departureMinutes: parseTimeToMinutes('07:30 AM'),
    currentPassengers: 48,
    capacity: 50,
    driverName: 'Suresh Babu',
    vehicleRegistration: 'KA-01-F-4823',
    notes: 'High-demand city center shuttle',
  },
  {
    id: 'bus-04',
    busNumber: 'Bus 04',
    routeId: 'route-ecity',
    departureTime: '07:15 AM',
    departureMinutes: parseTimeToMinutes('07:15 AM'),
    currentPassengers: 38,
    capacity: 45,
    driverName: 'Venkatesh Rao',
    vehicleRegistration: 'KA-01-F-4824',
    notes: 'Outer Ring Road express',
  },
  {
    id: 'bus-05',
    busNumber: 'Bus 05',
    routeId: 'route-krpuram',
    departureTime: '08:00 AM',
    departureMinutes: parseTimeToMinutes('08:00 AM'),
    currentPassengers: 19,
    capacity: 50,
    driverName: 'Prakash Nair',
    vehicleRegistration: 'KA-01-F-4825',
    notes: 'Second morning KR Puram service',
  },
  {
    id: 'bus-06',
    busNumber: 'Bus 06',
    routeId: 'route-hebbal',
    departureTime: '07:45 AM',
    departureMinutes: parseTimeToMinutes('07:45 AM'),
    currentPassengers: 27,
    capacity: 50,
    driverName: 'Anand Murthy',
    vehicleRegistration: 'KA-01-F-4826',
    notes: 'Parallel Hebbal relief coach',
  },
  {
    id: 'bus-07',
    busNumber: 'Bus 07',
    routeId: 'route-hebbal',
    departureTime: '08:00 AM',
    departureMinutes: parseTimeToMinutes('08:00 AM'),
    currentPassengers: 16,
    capacity: 50,
    driverName: 'Kiran Shetty',
    vehicleRegistration: 'KA-01-F-4827',
    notes: 'Late morning Hebbal departure',
  },
  {
    id: 'bus-08',
    busNumber: 'Bus 08',
    routeId: 'route-majestic',
    departureTime: '07:45 AM',
    departureMinutes: parseTimeToMinutes('07:45 AM'),
    currentPassengers: 31,
    capacity: 50,
    driverName: 'Naveen Kulkarni',
    vehicleRegistration: 'KA-01-F-4828',
    notes: 'Via Mekhri Circle',
  },
  {
    id: 'bus-09',
    busNumber: 'Bus 09',
    routeId: 'route-majestic',
    departureTime: '08:00 AM',
    departureMinutes: parseTimeToMinutes('08:00 AM'),
    currentPassengers: 17,
    capacity: 50,
    driverName: 'Shiva Prasad',
    vehicleRegistration: 'KA-01-F-4829',
    notes: 'Spacious late-slot Majestic coach',
  },
  {
    id: 'bus-10',
    busNumber: 'Bus 10',
    routeId: 'route-yelahanka',
    departureTime: '08:15 AM',
    departureMinutes: parseTimeToMinutes('08:15 AM'),
    currentPassengers: 14,
    capacity: 45,
    driverName: 'Harish Reddy',
    vehicleRegistration: 'KA-01-F-4830',
    notes: 'Short-haul Yelahanka loop',
  },
  {
    id: 'bus-11',
    busNumber: 'Bus 11',
    routeId: 'route-ecity',
    departureTime: '07:30 AM',
    departureMinutes: parseTimeToMinutes('07:30 AM'),
    currentPassengers: 18,
    capacity: 45,
    driverName: 'Lokesh Verma',
    vehicleRegistration: 'KA-01-F-4831',
    notes: 'Second Electronic City shuttle',
  },
  {
    id: 'bus-12',
    busNumber: 'Bus 12',
    routeId: 'route-krpuram',
    departureTime: '07:45 AM',
    departureMinutes: parseTimeToMinutes('07:45 AM'),
    currentPassengers: 41,
    capacity: 50,
    driverName: 'Manjunath Hegde',
    vehicleRegistration: 'KA-01-F-4832',
    notes: 'Peak hour KR Puram express',
  },
];

// Deterministic 7-day historical records aligned to realistic college schedule demand
function buildHistoricalRecords(): HistoricalRecord[] {
  const records: HistoricalRecord[] = [];
  const baseDates = [
    '2026-11-30', // Monday
    '2026-12-01', // Tuesday
    '2026-12-02', // Wednesday
    '2026-12-03', // Thursday
    '2026-12-04', // Friday
    '2026-12-05', // Saturday
    '2026-12-06', // Sunday
  ];

  const dayMultipliers: Record<string, number> = {
    Monday: 1.06,
    Tuesday: 1.02,
    Wednesday: 0.98,
    Thursday: 1.0,
    Friday: 0.94,
    Saturday: 0.56,
    Sunday: 0.25,
  };

  const routeMap = new Map(INITIAL_ROUTES.map((r) => [r.id, r]));

  baseDates.forEach((date, dayIdx) => {
    const dayOfWeek = getDayOfWeekName(date);
    const dayFactor = dayMultipliers[dayOfWeek] ?? 1;

    INITIAL_BUSES.forEach((bus, busIdx) => {
      const route = routeMap.get(bus.routeId);
      if (!route) return;

      // Deterministic small daily variance (-3 to +3 passengers)
      const jitter = ((dayIdx * 7 + busIdx * 3) % 7) - 3;
      const expected = Math.round(bus.currentPassengers * dayFactor + jitter);
      const passengerCount = Math.max(4, Math.min(bus.capacity, expected));

      records.push({
        id: `hist-${date}-${bus.id}`,
        date,
        dayOfWeek,
        busId: bus.id,
        busNumber: bus.busNumber,
        routeId: bus.routeId,
        routeName: route.name,
        departureTime: bus.departureTime,
        passengerCount,
        capacity: bus.capacity,
        occupancyPercent: calculateOccupancyPercent(passengerCount, bus.capacity),
      });
    });
  });

  return records;
}

export const INITIAL_HISTORICAL_RECORDS: HistoricalRecord[] = buildHistoricalRecords();

export interface HourlyDemandPoint {
  hourLabel: string;
  averageOccupancy: number;
  passengerVolume: number;
}

export const SAMPLE_HOURLY_DEMAND: HourlyDemandPoint[] = [
  { hourLabel: '07:00 AM', averageOccupancy: 64, passengerVolume: 185 },
  { hourLabel: '07:30 AM', averageOccupancy: 84, passengerVolume: 262 },
  { hourLabel: '08:00 AM', averageOccupancy: 78, passengerVolume: 244 },
  { hourLabel: '08:30 AM', averageOccupancy: 52, passengerVolume: 148 },
  { hourLabel: '12:30 PM', averageOccupancy: 38, passengerVolume: 96 },
  { hourLabel: '04:30 PM', averageOccupancy: 81, passengerVolume: 251 },
  { hourLabel: '05:15 PM', averageOccupancy: 74, passengerVolume: 228 },
];
