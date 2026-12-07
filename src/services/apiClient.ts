import {
  INITIAL_BUSES,
  INITIAL_HISTORICAL_RECORDS,
  INITIAL_ROUTES,
} from '../data/sampleData';
import {
  BusInfo,
  HistoricalRecord,
  PredictionRequest,
  PredictionResult,
  RecommendationCandidate,
  RouteInfo,
  TransportAlert,
} from '../types/transport';
import { calculateOccupancyPercent, getCrowdCategory } from '../utils/crowdUtils';
import { predictBusCrowd, recommendBusesForRoute } from './predictionEngine';

/**
 * CrowdSense API Service Layer
 *
 * Currently backed by localStorage + in-memory demo state.
 * To connect a Python FastAPI + MySQL + Scikit-learn backend later:
 * 1. Set VITE_API_BASE_URL in environment configuration.
 * 2. Replace local storage reads/writes with fetch(`${API_BASE_URL}/...`).
 */

const STORAGE_KEYS = {
  buses: 'crowdsense_demo_buses_v1',
  routes: 'crowdsense_demo_routes_v1',
  history: 'crowdsense_demo_history_v1',
  readAlerts: 'crowdsense_demo_read_alerts_v1',
};

export interface FleetSnapshot {
  buses: BusInfo[];
  routes: RouteInfo[];
  historicalRecords: HistoricalRecord[];
}

function safeParseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const transportApiClient = {
  /** Future FastAPI endpoint target: GET /api/v1/fleet */
  loadFleetSnapshot(): FleetSnapshot {
    if (typeof window === 'undefined') {
      return {
        buses: INITIAL_BUSES,
        routes: INITIAL_ROUTES,
        historicalRecords: INITIAL_HISTORICAL_RECORDS,
      };
    }

    const buses = safeParseJson<BusInfo[]>(
      window.localStorage.getItem(STORAGE_KEYS.buses),
      INITIAL_BUSES
    );
    const routes = safeParseJson<RouteInfo[]>(
      window.localStorage.getItem(STORAGE_KEYS.routes),
      INITIAL_ROUTES
    );
    const historicalRecords = safeParseJson<HistoricalRecord[]>(
      window.localStorage.getItem(STORAGE_KEYS.history),
      INITIAL_HISTORICAL_RECORDS
    );

    return {
      buses: buses.length > 0 ? buses : INITIAL_BUSES,
      routes: routes.length > 0 ? routes : INITIAL_ROUTES,
      historicalRecords:
        historicalRecords.length > 0 ? historicalRecords : INITIAL_HISTORICAL_RECORDS,
    };
  },

  /** Future FastAPI endpoint target: PUT /api/v1/buses */
  saveBuses(buses: BusInfo[]): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEYS.buses, JSON.stringify(buses));
  },

  /** Future FastAPI endpoint target: PUT /api/v1/routes */
  saveRoutes(routes: RouteInfo[]): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEYS.routes, JSON.stringify(routes));
  },

  loadReadAlertIds(): string[] {
    if (typeof window === 'undefined') return [];
    return safeParseJson<string[]>(
      window.localStorage.getItem(STORAGE_KEYS.readAlerts),
      []
    );
  },

  saveReadAlertIds(ids: string[]): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEYS.readAlerts, JSON.stringify(ids));
  },

  resetDemoStorage(): FleetSnapshot {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEYS.buses);
      window.localStorage.removeItem(STORAGE_KEYS.routes);
      window.localStorage.removeItem(STORAGE_KEYS.history);
      window.localStorage.removeItem(STORAGE_KEYS.readAlerts);
    }
    return {
      buses: INITIAL_BUSES,
      routes: INITIAL_ROUTES,
      historicalRecords: INITIAL_HISTORICAL_RECORDS,
    };
  },

  /** Future FastAPI endpoint target: POST /api/v1/predict */
  runCrowdPrediction(
    request: PredictionRequest,
    buses: BusInfo[],
    routes: RouteInfo[],
    historicalRecords: HistoricalRecord[]
  ): PredictionResult | null {
    return predictBusCrowd(request, buses, routes, historicalRecords);
  },

  /** Future FastAPI endpoint target: GET /api/v1/recommendations */
  getSmartRecommendations(
    routeId: string,
    departureTime: string,
    travelDate: string,
    buses: BusInfo[],
    routes: RouteInfo[],
    historicalRecords: HistoricalRecord[]
  ): RecommendationCandidate[] {
    return recommendBusesForRoute(
      routeId,
      departureTime,
      travelDate,
      buses,
      routes,
      historicalRecords
    );
  },

  /** Generates live in-app demo notifications derived strictly from current fleet occupancy */
  deriveFleetAlerts(
    buses: BusInfo[],
    routes: RouteInfo[],
    readAlertIds: string[]
  ): TransportAlert[] {
    const routeMap = new Map(routes.map((r) => [r.id, r]));
    const readSet = new Set(readAlertIds);
    const alerts: TransportAlert[] = [];

    buses.forEach((bus) => {
      const route = routeMap.get(bus.routeId);
      if (!route) return;
      const pct = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);
      const category = getCrowdCategory(pct);

      // Find a less crowded bus on the same route if this bus is High or Full
      const alternatives = buses
        .filter((other) => other.routeId === bus.routeId && other.id !== bus.id)
        .map((other) => ({
          bus: other,
          pct: calculateOccupancyPercent(other.currentPassengers, other.capacity),
        }))
        .sort((a, b) => a.pct - b.pct);

      const bestAlt = alternatives[0];
      const hasBetterAlternative = bestAlt && bestAlt.pct <= 65 && pct - bestAlt.pct >= 20;

      if (category === 'FULL') {
        const id = `alert-full-${bus.id}-${pct}`;
        alerts.push({
          id,
          kind: 'FULL_CAPACITY',
          severity: 'critical',
          title: `${bus.busNumber} is at Full Capacity (${pct}%)`,
          message: `${bus.busNumber} on ${route.name} (${bus.departureTime}) has ${bus.currentPassengers}/${bus.capacity} passengers seated.${
            hasBetterAlternative
              ? ` Consider ${bestAlt.bus.busNumber} (${bestAlt.bus.departureTime}) currently at ${bestAlt.pct}%.`
              : ''
          }`,
          busId: bus.id,
          busNumber: bus.busNumber,
          routeName: route.name,
          occupancyPercent: pct,
          alternativeBusNumber: hasBetterAlternative ? bestAlt.bus.busNumber : undefined,
          timestamp: `Scheduled ${bus.departureTime}`,
          read: readSet.has(id),
        });
      } else if (category === 'HIGH') {
        const id = `alert-high-${bus.id}-${pct}`;
        alerts.push({
          id,
          kind: 'HIGH_OCCUPANCY',
          severity: 'warning',
          title: `${bus.busNumber} Approaching Capacity (${pct}%)`,
          message: `${bus.busNumber} serving ${route.name} (${bus.departureTime}) reached ${bus.currentPassengers}/${bus.capacity} passengers.`,
          busId: bus.id,
          busNumber: bus.busNumber,
          routeName: route.name,
          occupancyPercent: pct,
          alternativeBusNumber: hasBetterAlternative ? bestAlt.bus.busNumber : undefined,
          timestamp: `Scheduled ${bus.departureTime}`,
          read: readSet.has(id),
        });
      }

      if ((category === 'HIGH' || category === 'FULL') && hasBetterAlternative) {
        const altId = `alert-alt-${bus.id}-to-${bestAlt.bus.id}-${bestAlt.pct}`;
        alerts.push({
          id: altId,
          kind: 'ALTERNATIVE_AVAILABLE',
          severity: 'info',
          title: `Less Crowded Alternative on ${route.name}`,
          message: `${bestAlt.bus.busNumber} (${bestAlt.bus.departureTime}) is at ${bestAlt.pct}% occupancy (${bestAlt.bus.currentPassengers}/${bestAlt.bus.capacity} seats), saving ${pct - bestAlt.pct}% crowd load compared to ${bus.busNumber}.`,
          busId: bestAlt.bus.id,
          busNumber: bestAlt.bus.busNumber,
          routeName: route.name,
          occupancyPercent: bestAlt.pct,
          alternativeBusNumber: bestAlt.bus.busNumber,
          timestamp: `Alternative · ${bestAlt.bus.departureTime}`,
          read: readSet.has(altId),
        });
      }
    });

    // Order critical -> warning -> info
    const rank: Record<TransportAlert['severity'], number> = {
      critical: 0,
      warning: 1,
      info: 2,
    };
    return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
  },
};
