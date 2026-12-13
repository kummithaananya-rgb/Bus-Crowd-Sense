export type CrowdCategory = 'LOW' | 'MODERATE' | 'HIGH' | 'FULL';

export type UserRole = 'student' | 'admin';

export type PageId =
  | 'dashboard'
  | 'monitor'
  | 'prediction'
  | 'recommendation'
  | 'analytics'
  | 'management'
  | 'alerts';

export interface RouteInfo {
  id: string;
  code: string;
  name: string;
  origin: string;
  destination: string;
  stops: string[];
  distanceKm: number;
  estimatedMinutes: number;
  active: boolean;
}

export interface BusInfo {
  id: string;
  busNumber: string;
  routeId: string;
  departureTime: string; // e.g., "07:45 AM"
  departureMinutes: number; // minutes from midnight for clean sorting/compatibility
  currentPassengers: number;
  capacity: number;
  driverName: string;
  vehicleRegistration: string;
  notes?: string | null;
}

export interface HistoricalRecord {
  id: string;
  date: string; // YYYY-MM-DD
  dayOfWeek: string; // Monday..Sunday
  busId: string;
  busNumber: string;
  routeId: string;
  routeName: string;
  departureTime: string;
  passengerCount: number;
  capacity: number;
  occupancyPercent: number;
}

export interface AnalyticsRouteStat {
  routeId: string;
  routeName: string;
  busCount: number;
  passengers: number;
  capacity: number;
  averageOccupancy: number;
}

export interface AnalyticsWeeklyTrendPoint {
  date: string;
  label: string;
  passengers: number;
  occupancy: number;
}

export interface AnalyticsHourlyDemandPoint {
  hourLabel: string;
  averageOccupancy: number;
  passengerVolume: number;
}

export interface AnalyticsSummary {
  totalBuses: number;
  totalPassengers: number;
  totalCapacity: number;
  averageOccupancy: number;
  routeStats: AnalyticsRouteStat[];
  weeklyTrend: AnalyticsWeeklyTrendPoint[];
  hourlyDemand: AnalyticsHourlyDemandPoint[];
}

export interface PredictionRequest {
  routeId: string;
  busId: string;
  travelDate: string; // YYYY-MM-DD
  departureTime: string; // e.g., "07:45 AM"
}

export interface PredictionResult {
  busId: string;
  busNumber: string;
  routeId: string;
  routeName: string;
  travelDate: string;
  dayOfWeek: string;
  departureTime: string;
  capacity: number;
  currentPassengers: number;
  currentOccupancyPercent: number;
  predictedPassengers: number;
  predictedOccupancyPercent: number;
  predictedCategory: CrowdCategory;
  currentCategory: CrowdCategory;
  confidenceLabel: string;
  isSimulated: true;
  factors: {
    historicalRouteAverage: number;
    dayOfWeekFactor: number;
    timeSlotFactor: number;
    currentLoadWeight: number;
    matchedSampleCount: number;
  };
  explanation: string;
}

export interface RecommendationCandidate {
  bus: BusInfo;
  route: RouteInfo;
  currentOccupancyPercent: number;
  currentCategory: CrowdCategory;
  predictedPassengers: number;
  predictedOccupancyPercent: number;
  predictedCategory: CrowdCategory;
  availableSeatsAfterPrediction: number;
  timeDifferenceMinutes: number;
  isRecommended: boolean;
  reason: string;
}

export type AlertSeverity = 'info' | 'warning' | 'critical';
export type AlertKind = 'HIGH_OCCUPANCY' | 'FULL_CAPACITY' | 'ALTERNATIVE_AVAILABLE';

export interface TransportAlert {
  id: string;
  kind: AlertKind;
  severity: AlertSeverity;
  title: string;
  message: string;
  busId: string;
  busNumber: string;
  routeName: string;
  occupancyPercent: number;
  alternativeBusNumber?: string | null;
  timestamp: string;
  read: boolean;
}
