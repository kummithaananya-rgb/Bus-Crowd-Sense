import {
  INITIAL_BUSES,
  INITIAL_HISTORICAL_RECORDS,
  INITIAL_ROUTES,
} from '../data/sampleData';
import {
  BusInfo,
  AnalyticsSummary,
  HistoricalRecord,
  PredictionRequest,
  PredictionResult,
  RecommendationCandidate,
  RouteInfo,
  TransportAlert,
} from '../types/transport';
const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '') ||
  'http://127.0.0.1:8000';
const API_V1_URL = `${API_BASE_URL}/api/v1`;

const STORAGE_KEYS = {
  buses: 'crowdsense_demo_buses_v1',
  routes: 'crowdsense_demo_routes_v1',
  history: 'crowdsense_demo_history_v1',
};

export interface FleetSnapshot {
  buses: BusInfo[];
  routes: RouteInfo[];
  historicalRecords: HistoricalRecord[];
}

async function getJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_V1_URL}${path}`);
  } catch {
    throw new Error(
      `Unable to reach the CrowdSense API at ${API_BASE_URL}. Check that the backend is running and CORS allows this frontend origin.`
    );
  }

  if (!response.ok) {
    throw await createApiHttpError(response, path);
  }

  return (await response.json()) as T;
}

async function postJson(path: string, body?: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${API_V1_URL}${path}`, {
      method: 'POST',
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
    });
  } catch {
    throw new Error(
      `Unable to reach the CrowdSense API at ${API_BASE_URL}. Check that the backend is running and CORS allows this frontend origin.`
    );
  }

  if (!response.ok) {
    throw await createApiHttpError(response, path);
  }

  const responseText = await response.text();
  if (!responseText.trim()) {
    throw new Error('CrowdSense API returned an empty response.');
  }

  try {
    return JSON.parse(responseText) as unknown;
  } catch {
    throw new Error('CrowdSense API returned an invalid JSON response.');
  }
}

class ApiHttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = 'ApiHttpError';
  }
}

async function createApiHttpError(response: Response, path: string): Promise<ApiHttpError> {
  const fallbackMessage =
    `CrowdSense API request to ${path} failed with HTTP ${response.status} ${response.statusText}.`;
  const responseText = await response.text();
  if (!responseText.trim()) {
    return new ApiHttpError(response.status, fallbackMessage);
  }

  try {
    const payload: unknown = JSON.parse(responseText);
    if (isRecord(payload)) {
      if (isString(payload.detail) && payload.detail.trim()) {
        return new ApiHttpError(response.status, `${payload.detail} (HTTP ${response.status}).`);
      }
      if (Array.isArray(payload.detail)) {
        const messages = payload.detail
          .map((item) => (isRecord(item) && isString(item.msg) ? item.msg : null))
          .filter((message): message is string => message !== null);
        if (messages.length > 0) {
          return new ApiHttpError(response.status, `${messages.join('; ')} (HTTP ${response.status}).`);
        }
      }
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }

  return new ApiHttpError(response.status, fallbackMessage);
}

async function patchJson(path: string, body?: unknown): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${API_V1_URL}${path}`, {
      method: 'PATCH',
      ...(body === undefined
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          }),
    });
  } catch {
    throw new Error(
      `Unable to reach the CrowdSense API at ${API_BASE_URL}. Check that the backend is running and CORS allows this frontend origin.`
    );
  }

  if (!response.ok) {
    throw await createApiHttpError(response, path);
  }

  const responseText = await response.text();
  if (!responseText.trim()) {
    throw new Error('CrowdSense API returned an empty response.');
  }

  try {
    return JSON.parse(responseText) as unknown;
  } catch {
    throw new Error('CrowdSense API returned an invalid JSON response.');
  }
}

async function deleteRequest(path: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_V1_URL}${path}`, { method: 'DELETE' });
  } catch {
    throw new Error(
      `Unable to reach the CrowdSense API at ${API_BASE_URL}. Check that the backend is running and CORS allows this frontend origin.`
    );
  }

  if (!response.ok) {
    throw await createApiHttpError(response, path);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isIsoCalendarDate(value: unknown): value is string {
  if (!isString(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const year = Number(value.slice(0, 4));
  if (year < 1) return false;

  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.toISOString().slice(0, 10) === value
  );
}

function isInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isCrowdCategory(value: unknown): value is PredictionResult['predictedCategory'] {
  return value === 'LOW' || value === 'MODERATE' || value === 'HIGH' || value === 'FULL';
}

function isPredictionResult(value: unknown): value is PredictionResult {
  if (!isRecord(value) || !isRecord(value.factors)) return false;

  const factors = value.factors;
  return (
    isString(value.busId) &&
    isString(value.busNumber) &&
    isString(value.routeId) &&
    isString(value.routeName) &&
    isString(value.travelDate) &&
    isString(value.dayOfWeek) &&
    isString(value.departureTime) &&
    isInteger(value.capacity) &&
    isInteger(value.currentPassengers) &&
    isInteger(value.currentOccupancyPercent) &&
    isInteger(value.predictedPassengers) &&
    isInteger(value.predictedOccupancyPercent) &&
    isCrowdCategory(value.predictedCategory) &&
    isCrowdCategory(value.currentCategory) &&
    isString(value.confidenceLabel) &&
    value.isSimulated === true &&
    isInteger(factors.historicalRouteAverage) &&
    isFiniteNumber(factors.dayOfWeekFactor) &&
    isFiniteNumber(factors.timeSlotFactor) &&
    isFiniteNumber(factors.currentLoadWeight) &&
    isInteger(factors.matchedSampleCount) &&
    isString(value.explanation)
  );
}

function isBusInfo(value: unknown): value is BusInfo {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.busNumber) &&
    isString(value.routeId) &&
    isString(value.departureTime) &&
    isInteger(value.departureMinutes) &&
    isInteger(value.currentPassengers) &&
    isInteger(value.capacity) &&
    isString(value.driverName) &&
    isString(value.vehicleRegistration) &&
    (value.notes === undefined || value.notes === null || isString(value.notes))
  );
}

function isRouteInfo(value: unknown): value is RouteInfo {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.code) &&
    isString(value.name) &&
    isString(value.origin) &&
    isString(value.destination) &&
    Array.isArray(value.stops) &&
    value.stops.every(isString) &&
    isFiniteNumber(value.distanceKm) &&
    isInteger(value.estimatedMinutes) &&
    typeof value.active === 'boolean'
  );
}

function isHistoricalRecord(value: unknown): value is HistoricalRecord {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isIsoCalendarDate(value.date) &&
    isString(value.dayOfWeek) &&
    isString(value.busId) &&
    isString(value.busNumber) &&
    isString(value.routeId) &&
    isString(value.routeName) &&
    isString(value.departureTime) &&
    isInteger(value.passengerCount) &&
    isInteger(value.capacity) &&
    isInteger(value.occupancyPercent)
  );
}

function isRecommendationCandidate(value: unknown): value is RecommendationCandidate {
  if (!isRecord(value) || !isBusInfo(value.bus) || !isRouteInfo(value.route)) return false;

  return (
    value.bus.routeId === value.route.id &&
    isInteger(value.currentOccupancyPercent) &&
    isCrowdCategory(value.currentCategory) &&
    isInteger(value.predictedPassengers) &&
    isInteger(value.predictedOccupancyPercent) &&
    isCrowdCategory(value.predictedCategory) &&
    isInteger(value.availableSeatsAfterPrediction) &&
    isInteger(value.timeDifferenceMinutes) &&
    typeof value.isRecommended === 'boolean' &&
    isString(value.reason)
  );
}

function isTransportAlert(value: unknown): value is TransportAlert {
  return (
    isRecord(value) &&
    isString(value.id) &&
    (value.kind === 'HIGH_OCCUPANCY' ||
      value.kind === 'FULL_CAPACITY' ||
      value.kind === 'ALTERNATIVE_AVAILABLE') &&
    (value.severity === 'info' ||
      value.severity === 'warning' ||
      value.severity === 'critical') &&
    isString(value.title) &&
    isString(value.message) &&
    isString(value.busId) &&
    isString(value.busNumber) &&
    isString(value.routeName) &&
    isInteger(value.occupancyPercent) &&
    (value.alternativeBusNumber === undefined ||
      value.alternativeBusNumber === null ||
      isString(value.alternativeBusNumber)) &&
    isString(value.timestamp) &&
    typeof value.read === 'boolean'
  );
}

function isAnalyticsRouteStat(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.routeId) &&
    isString(value.routeName) &&
    isInteger(value.busCount) &&
    isInteger(value.passengers) &&
    isInteger(value.capacity) &&
    isInteger(value.averageOccupancy)
  );
}

function isAnalyticsWeeklyTrendPoint(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.date) &&
    isString(value.label) &&
    isInteger(value.passengers) &&
    isInteger(value.occupancy)
  );
}

function isAnalyticsHourlyDemandPoint(value: unknown): boolean {
  return (
    isRecord(value) &&
    isString(value.hourLabel) &&
    isInteger(value.averageOccupancy) &&
    isInteger(value.passengerVolume)
  );
}

function isAnalyticsSummary(value: unknown): value is AnalyticsSummary {
  return (
    isRecord(value) &&
    isInteger(value.totalBuses) &&
    isInteger(value.totalPassengers) &&
    isInteger(value.totalCapacity) &&
    isInteger(value.averageOccupancy) &&
    Array.isArray(value.routeStats) &&
    value.routeStats.every(isAnalyticsRouteStat) &&
    Array.isArray(value.weeklyTrend) &&
    value.weeklyTrend.every(isAnalyticsWeeklyTrendPoint) &&
    Array.isArray(value.hourlyDemand) &&
    value.hourlyDemand.every(isAnalyticsHourlyDemandPoint)
  );
}

function parseAlertList(response: unknown): TransportAlert[] {
  if (!Array.isArray(response)) {
    throw new Error('CrowdSense API returned an invalid alerts response.');
  }

  const alerts: TransportAlert[] = [];
  for (const alert of response) {
    if (!isTransportAlert(alert)) {
      throw new Error('CrowdSense API returned an invalid alerts response.');
    }
    alerts.push(alert);
  }
  return alerts;
}

function parseArrayResponse<T>(
  response: unknown,
  isValid: (value: unknown) => value is T,
  resource: string
): T[] {
  if (!Array.isArray(response)) {
    throw new Error(`CrowdSense API returned an invalid ${resource} response: expected an array.`);
  }

  return response.map((item: unknown, index: number) => {
    if (!isValid(item)) {
      throw new Error(
        `CrowdSense API returned an invalid ${resource} response: item at index ${index} has missing or invalid fields.`
      );
    }
    return item;
  });
}

async function getValidatedList<T>(
  path: string,
  resource: string,
  isValid: (value: unknown) => value is T
): Promise<T[]> {
  let response: unknown;
  try {
    response = await getJson<unknown>(path);
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`CrowdSense API returned empty or invalid JSON for ${resource}.`);
    }
    throw error;
  }
  return parseArrayResponse(response, isValid, resource);
}

function getRoutes(): Promise<RouteInfo[]> {
  return getValidatedList('/routes', 'routes', isRouteInfo);
}

function getBuses(): Promise<BusInfo[]> {
  return getValidatedList('/buses', 'buses', isBusInfo);
}

function getHistoricalRecords(): Promise<HistoricalRecord[]> {
  return getValidatedList('/historical-records', 'historical records', isHistoricalRecord);
}

async function getAnalytics(): Promise<AnalyticsSummary> {
  let response: unknown;
  try {
    response = await getJson<unknown>('/analytics');
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('CrowdSense API returned empty or invalid JSON for analytics.');
    }
    throw error;
  }

  if (!isAnalyticsSummary(response)) {
    throw new Error('CrowdSense API returned an invalid analytics response.');
  }
  return response;
}

export const transportApiClient = {
  getRoutes,
  getBuses,
  getHistoricalRecords,
  getAnalytics,

  async createBus(
    bus: Omit<BusInfo, 'id' | 'departureMinutes'>
  ): Promise<BusInfo> {
    const response = await postJson('/buses', bus);
    if (!isBusInfo(response)) {
      throw new Error('CrowdSense API returned an invalid created bus response.');
    }
    return response;
  },

  async updateBus(
    busId: string,
    updates: Partial<Omit<BusInfo, 'id' | 'departureMinutes'>>
  ): Promise<BusInfo> {
    const response = await patchJson(`/buses/${encodeURIComponent(busId)}`, updates);
    if (!isBusInfo(response) || response.id !== busId) {
      throw new Error('CrowdSense API returned an invalid updated bus response.');
    }
    return response;
  },

  deleteBus(busId: string): Promise<void> {
    return deleteRequest(`/buses/${encodeURIComponent(busId)}`);
  },

  async createRoute(route: Omit<RouteInfo, 'id'>): Promise<RouteInfo> {
    const response = await postJson('/routes', route);
    if (!isRouteInfo(response)) {
      throw new Error('CrowdSense API returned an invalid created route response.');
    }
    return response;
  },

  async updateRoute(
    routeId: string,
    updates: Partial<Omit<RouteInfo, 'id'>>
  ): Promise<RouteInfo> {
    const response = await patchJson(`/routes/${encodeURIComponent(routeId)}`, updates);
    if (!isRouteInfo(response) || response.id !== routeId) {
      throw new Error('CrowdSense API returned an invalid updated route response.');
    }
    return response;
  },

  deleteRoute(routeId: string): Promise<void> {
    return deleteRequest(`/routes/${encodeURIComponent(routeId)}`);
  },

  async updatePassengerCount(busId: string, currentPassengers: number): Promise<BusInfo> {
    const response = await patchJson(
      `/passengers/buses/${encodeURIComponent(busId)}/count`,
      { currentPassengers }
    );
    if (
      !isBusInfo(response) ||
      response.id !== busId ||
      response.currentPassengers !== currentPassengers
    ) {
      throw new Error('CrowdSense API returned an invalid passenger-count response.');
    }
    return response;
  },

  async loadFleetSnapshot(): Promise<FleetSnapshot> {
    const [routes, buses, historicalRecords] = await Promise.all([
      getRoutes(),
      getBuses(),
      getHistoricalRecords(),
    ]);
    return { buses, routes, historicalRecords };
  },

  async getAlerts(): Promise<TransportAlert[]> {
    let response: unknown;
    try {
      response = await getJson<unknown>('/alerts');
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error('CrowdSense API returned empty or invalid JSON for alerts.');
      }
      throw error;
    }
    return parseAlertList(response);
  },

  async markAlertRead(alertId: string): Promise<TransportAlert> {
    let response: unknown;
    try {
      response = await patchJson(`/alerts/${encodeURIComponent(alertId)}/read`);
    } catch (error) {
      if (error instanceof ApiHttpError && error.status === 404) {
        throw new Error('This alert is no longer active.');
      }
      throw error;
    }

    if (!isTransportAlert(response) || response.id !== alertId || !response.read) {
      throw new Error('CrowdSense API returned an invalid updated alert response.');
    }
    return response;
  },

  async markAllAlertsRead(): Promise<TransportAlert[]> {
    const response = await postJson('/alerts/read-all');
    const alerts = parseAlertList(response);
    if (alerts.some((alert) => !alert.read)) {
      throw new Error('CrowdSense API did not mark every active alert as read.');
    }
    return alerts;
  },

  resetDemoStorage(): FleetSnapshot {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(STORAGE_KEYS.buses);
      window.localStorage.removeItem(STORAGE_KEYS.routes);
      window.localStorage.removeItem(STORAGE_KEYS.history);
    }
    return {
      buses: INITIAL_BUSES,
      routes: INITIAL_ROUTES,
      historicalRecords: INITIAL_HISTORICAL_RECORDS,
    };
  },

  async runCrowdPrediction(request: PredictionRequest): Promise<PredictionResult> {
    const response = await postJson('/predictions', request);
    if (
      !isPredictionResult(response) ||
      response.busId !== request.busId ||
      response.routeId !== request.routeId ||
      response.travelDate !== request.travelDate ||
      response.departureTime !== request.departureTime
    ) {
      throw new Error('CrowdSense API returned an empty or invalid prediction response.');
    }
    return response;
  },

  async getSmartRecommendations(
    routeId: string,
    departureTime: string,
    travelDate: string
  ): Promise<RecommendationCandidate[]> {
    const query = new URLSearchParams({ routeId, departureTime, travelDate });
    let response: unknown;
    try {
      response = await getJson<unknown>(`/recommendations?${query.toString()}`);
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error('CrowdSense API returned empty or invalid JSON for recommendations.');
      }
      throw error;
    }

    if (!Array.isArray(response)) {
      throw new Error('CrowdSense API returned an invalid recommendations response.');
    }

    const candidates: RecommendationCandidate[] = [];
    for (const candidate of response) {
      if (!isRecommendationCandidate(candidate) || candidate.route.id !== routeId) {
        throw new Error('CrowdSense API returned an invalid recommendations response.');
      }
      candidates.push(candidate);
    }
    return candidates;
  },

};
