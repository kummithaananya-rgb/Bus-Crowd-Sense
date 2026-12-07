import {
  BusInfo,
  HistoricalRecord,
  PredictionRequest,
  PredictionResult,
  RecommendationCandidate,
  RouteInfo,
} from '../types/transport';
import {
  calculateOccupancyPercent,
  getCrowdCategory,
  getDayOfWeekName,
  parseTimeToMinutes,
} from '../utils/crowdUtils';

/**
 * CrowdSense Prediction Engine (Demo / Simulated Heuristic Module)
 *
 * This module is intentionally decoupled from React UI components so it can
 * later be replaced with an HTTP call to a Python FastAPI + Scikit-learn
 * regression/classification endpoint without altering UI views.
 */

const DAY_OF_WEEK_WEIGHTS: Record<string, number> = {
  Monday: 1.08,
  Tuesday: 1.04,
  Wednesday: 1.0,
  Thursday: 1.02,
  Friday: 0.95,
  Saturday: 0.62,
  Sunday: 0.34,
};

function getTimeSlotFactor(departureMinutes: number): number {
  // Morning peak: 07:15 - 08:00 AM
  if (departureMinutes >= 435 && departureMinutes <= 480) return 1.09;
  // Late morning shoulder: 08:01 - 08:45 AM
  if (departureMinutes > 480 && departureMinutes <= 525) return 0.92;
  // Afternoon / evening return peak: 04:15 - 05:30 PM
  if (departureMinutes >= 975 && departureMinutes <= 1050) return 1.06;
  return 0.85;
}

export function predictBusCrowd(
  request: PredictionRequest,
  buses: BusInfo[],
  routes: RouteInfo[],
  historicalRecords: HistoricalRecord[]
): PredictionResult | null {
  const bus = buses.find((b) => b.id === request.busId);
  const route = routes.find((r) => r.id === request.routeId);
  if (!bus || !route) return null;

  const dayOfWeek = getDayOfWeekName(request.travelDate);
  const dayFactor = DAY_OF_WEEK_WEIGHTS[dayOfWeek] ?? 1.0;
  const requestedMinutes = parseTimeToMinutes(request.departureTime);
  const timeSlotFactor = getTimeSlotFactor(requestedMinutes);

  // Filter historical samples for the selected bus first, falling back to route history
  const busHistory = historicalRecords.filter((rec) => rec.busId === bus.id);
  const routeHistory = historicalRecords.filter((rec) => rec.routeId === route.id);
  const dayMatchedHistory = (busHistory.length > 0 ? busHistory : routeHistory).filter(
    (rec) => rec.dayOfWeek === dayOfWeek
  );

  const primaryPool =
    dayMatchedHistory.length > 0
      ? dayMatchedHistory
      : busHistory.length > 0
        ? busHistory
        : routeHistory;

  const historicalAvgOccupancy =
    primaryPool.length > 0
      ? primaryPool.reduce((sum, item) => sum + item.occupancyPercent, 0) / primaryPool.length
      : calculateOccupancyPercent(bus.currentPassengers, bus.capacity);

  const currentOccupancyPercent = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);

  // Blend historical pattern (65%) with current observed load (35%), modulated by day & time factors
  const weightedBaseline = historicalAvgOccupancy * 0.65 + currentOccupancyPercent * 0.35;
  const adjustedRatio = (weightedBaseline / 100) * dayFactor * timeSlotFactor;

  // Mild smoothing when bus departure time differs from requested departure time
  const slotShift = Math.abs(bus.departureMinutes - requestedMinutes);
  const shiftDamping = slotShift > 30 ? 0.9 : slotShift > 15 ? 0.95 : 1.0;

  const predictedPassengers = Math.max(
    2,
    Math.min(bus.capacity, Math.round(bus.capacity * adjustedRatio * shiftDamping))
  );
  const predictedOccupancyPercent = calculateOccupancyPercent(predictedPassengers, bus.capacity);

  const currentCategory = getCrowdCategory(currentOccupancyPercent);
  const predictedCategory = getCrowdCategory(predictedOccupancyPercent);

  const delta = predictedOccupancyPercent - currentOccupancyPercent;
  const trendPhrase =
    delta > 4
      ? `expected to rise by ${delta}%`
      : delta < -4
        ? `expected to ease by ${Math.abs(delta)}%`
        : 'expected to remain steady near current levels';

  const explanation = `Based on ${primaryPool.length} simulated historical records for ${route.name} (${dayOfWeek} · ${request.departureTime} slot), ${bus.busNumber} shows a ${Math.round(
    historicalAvgOccupancy
  )}% historical baseline. With a ${dayOfWeek} demand multiplier of ${dayFactor.toFixed(
    2
  )}x and time-slot factor of ${timeSlotFactor.toFixed(
    2
  )}x, occupancy is ${trendPhrase} to ${predictedPassengers}/${bus.capacity} seats (${predictedOccupancyPercent}%).`;

  return {
    busId: bus.id,
    busNumber: bus.busNumber,
    routeId: route.id,
    routeName: route.name,
    travelDate: request.travelDate,
    dayOfWeek,
    departureTime: request.departureTime,
    capacity: bus.capacity,
    currentPassengers: bus.currentPassengers,
    currentOccupancyPercent,
    predictedPassengers,
    predictedOccupancyPercent,
    predictedCategory,
    currentCategory,
    confidenceLabel: primaryPool.length >= 3 ? 'Simulated Pattern Match' : 'Baseline Estimate',
    isSimulated: true,
    factors: {
      historicalRouteAverage: Math.round(historicalAvgOccupancy),
      dayOfWeekFactor: dayFactor,
      timeSlotFactor,
      currentLoadWeight: 0.35,
      matchedSampleCount: primaryPool.length,
    },
    explanation,
  };
}

/**
 * Compares compatible buses serving the selected route within a departure window
 * and recommends the bus with the lowest predicted occupancy.
 */
export function recommendBusesForRoute(
  routeId: string,
  desiredDepartureTime: string,
  travelDate: string,
  buses: BusInfo[],
  routes: RouteInfo[],
  historicalRecords: HistoricalRecord[],
  maxWindowMinutes = 45
): RecommendationCandidate[] {
  const route = routes.find((r) => r.id === routeId);
  if (!route) return [];

  const desiredMinutes = parseTimeToMinutes(desiredDepartureTime);

  // Only compare buses serving the exact selected route with compatible departure times
  const compatibleBuses = buses.filter(
    (bus) =>
      bus.routeId === routeId &&
      Math.abs(bus.departureMinutes - desiredMinutes) <= maxWindowMinutes
  );

  if (compatibleBuses.length === 0) return [];

  const evaluated = compatibleBuses.map((bus) => {
    const prediction = predictBusCrowd(
      {
        routeId,
        busId: bus.id,
        travelDate,
        departureTime: bus.departureTime,
      },
      buses,
      routes,
      historicalRecords
    );

    const currentOccupancyPercent = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);
    const predictedPassengers = prediction?.predictedPassengers ?? bus.currentPassengers;
    const predictedOccupancyPercent =
      prediction?.predictedOccupancyPercent ?? currentOccupancyPercent;

    return {
      bus,
      route,
      currentOccupancyPercent,
      currentCategory: getCrowdCategory(currentOccupancyPercent),
      predictedPassengers,
      predictedOccupancyPercent,
      predictedCategory: getCrowdCategory(predictedOccupancyPercent),
      availableSeatsAfterPrediction: Math.max(0, bus.capacity - predictedPassengers),
      timeDifferenceMinutes: Math.abs(bus.departureMinutes - desiredMinutes),
      isRecommended: false,
      reason: '',
    };
  });

  // Sort by lowest predicted occupancy, then closest departure time, then highest remaining seats
  evaluated.sort((a, b) => {
    if (a.predictedOccupancyPercent !== b.predictedOccupancyPercent) {
      return a.predictedOccupancyPercent - b.predictedOccupancyPercent;
    }
    if (a.timeDifferenceMinutes !== b.timeDifferenceMinutes) {
      return a.timeDifferenceMinutes - b.timeDifferenceMinutes;
    }
    return b.availableSeatsAfterPrediction - a.availableSeatsAfterPrediction;
  });

  const best = evaluated[0];
  const highest = evaluated[evaluated.length - 1];
  const savingsPercent = highest.predictedOccupancyPercent - best.predictedOccupancyPercent;

  return evaluated.map((candidate, index) => {
    if (index === 0) {
      const comparisonClause =
        evaluated.length > 1 && savingsPercent > 0
          ? ` — ${savingsPercent}% less crowded than ${highest.bus.busNumber} (${highest.predictedOccupancyPercent}%)`
          : '';
      return {
        ...candidate,
        isRecommended: true,
        reason: `Recommended because ${candidate.bus.busNumber} has the lowest predicted occupancy at ${candidate.predictedOccupancyPercent}% (${candidate.availableSeatsAfterPrediction} estimated open seats) departing at ${candidate.bus.departureTime}${comparisonClause}.`,
      };
    }

    return {
      ...candidate,
      isRecommended: false,
      reason: `Predicted ${candidate.predictedOccupancyPercent}% occupancy (${candidate.predictedPassengers}/${candidate.bus.capacity} passengers) at ${candidate.bus.departureTime}.`,
    };
  });
}
