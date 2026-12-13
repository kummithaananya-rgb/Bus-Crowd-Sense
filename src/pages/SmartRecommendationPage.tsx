import { useEffect, useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { Award, Calendar, CheckCircle2, Clock, Compass, Users } from 'lucide-react';
import { CrowdStatusBadge } from '../components/CrowdStatusBadge';
import { OccupancyBar } from '../components/OccupancyBar';
import { useTransport } from '../context/TransportContext';
import { DEPARTURE_TIME_SLOTS } from '../data/sampleData';
import { ensureChartsRegistered } from '../lib/chartSetup';
import { transportApiClient } from '../services/apiClient';
import { RecommendationCandidate } from '../types/transport';
import { getCrowdStyle } from '../utils/crowdUtils';

ensureChartsRegistered();

export function SmartRecommendationPage() {
  const {
    buses,
    routes,
    selectedRouteFilterForRecommendation,
  } = useTransport();

  const [selectedRouteId, setSelectedRouteId] = useState<string>(
    selectedRouteFilterForRecommendation ?? routes[0]?.id ?? ''
  );
  const [departureTime, setDepartureTime] = useState<string>('07:45 AM');
  const [travelDate, setTravelDate] = useState<string>(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [candidates, setCandidates] = useState<RecommendationCandidate[]>([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (selectedRouteFilterForRecommendation) {
      setSelectedRouteId(selectedRouteFilterForRecommendation);
      const firstMatch = buses.find((b) => b.routeId === selectedRouteFilterForRecommendation);
      if (firstMatch) {
        setDepartureTime(firstMatch.departureTime);
      }
    }
  }, [selectedRouteFilterForRecommendation, buses]);

  const selectedRoute = useMemo(
    () => routes.find((r) => r.id === selectedRouteId),
    [routes, selectedRouteId]
  );

  useEffect(() => {
    if (!selectedRouteId) {
      setCandidates([]);
      setRecommendationsLoading(false);
      setRecommendationsError(null);
      return;
    }

    let isCurrentRequest = true;
    setCandidates([]);
    setRecommendationsError(null);
    setRecommendationsLoading(true);

    void transportApiClient
      .getSmartRecommendations(selectedRouteId, departureTime, travelDate)
      .then((result) => {
        if (isCurrentRequest) setCandidates(result);
      })
      .catch((error: unknown) => {
        if (!isCurrentRequest) return;
        setRecommendationsError(
          error instanceof Error ? error.message : 'Unable to load smart recommendations.'
        );
      })
      .finally(() => {
        if (isCurrentRequest) setRecommendationsLoading(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [selectedRouteId, departureTime, travelDate, retryCount]);

  const recommended = useMemo(
    () => candidates.find((c) => c.isRecommended) ?? null,
    [candidates]
  );

  const comparisonChartData = useMemo(() => {
    if (candidates.length === 0) return null;
    return {
      labels: candidates.map((c) => `${c.bus.busNumber} (${c.bus.departureTime})`),
      datasets: [
        {
          label: 'Predicted Occupancy (%)',
          data: candidates.map((c) => c.predictedOccupancyPercent),
          backgroundColor: candidates.map((c) =>
            c.isRecommended ? '#4B8580' : getCrowdStyle(c.predictedCategory).chartColor
          ),
          borderRadius: 6,
          barThickness: 34,
        },
      ],
    };
  }, [candidates]);

  const comparisonChartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx: { parsed: { y: number | null } }) =>
              ` ${ctx.parsed.y ?? 0}% predicted occupancy`,
          },
        },
      },
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: {
            callback: (val: string | number) => `${val}%`,
          },
          grid: { color: 'rgba(52, 52, 52, 0.08)' },
        },
        x: { grid: { display: false } },
      },
    }),
    []
  );

  // Suggest valid departure times on the chosen route if none fall within window
  const routeBusTimes = useMemo(
    () =>
      Array.from(
        new Set(buses.filter((b) => b.routeId === selectedRouteId).map((b) => b.departureTime))
      ),
    [buses, selectedRouteId]
  );

  return (
    <div className="space-y-6">
      {/* Query Controls */}
      <section className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-[#4B8580]">
              Core CrowdSense Decision Engine · Simulated Demo Data
            </div>
            <h2 className="font-display text-lg font-semibold text-[#343434]">
              Compare Buses Serving Your Route
            </h2>
            <p className="text-xs text-[#6B665E]">
              Compares only buses on your selected route departing within ±45 minutes of your
              chosen time and highlights the least crowded option.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="rec-route"
              className="block text-xs font-medium text-[#4F4B45] mb-1.5"
            >
              Select Route
            </label>
            <select
              id="rec-route"
              value={selectedRouteId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedRouteId(nextId);
                const firstBus = buses.find((b) => b.routeId === nextId);
                if (firstBus) setDepartureTime(firstBus.departureTime);
              }}
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            >
              {routes.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="rec-time"
              className="block text-xs font-medium text-[#4F4B45] mb-1.5"
            >
              Preferred Departure Time
            </label>
            <div className="relative">
              <Clock
                className="h-4 w-4 text-[#7A746A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="rec-time"
                value={departureTime}
                onChange={(e) => setDepartureTime(e.target.value)}
                className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] pl-9 pr-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
              >
                {DEPARTURE_TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="rec-date"
              className="block text-xs font-medium text-[#4F4B45] mb-1.5"
            >
              Travel Date
            </label>
            <div className="relative">
              <Calendar
                className="h-4 w-4 text-[#7A746A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="rec-date"
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] pl-9 pr-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        {selectedRoute && (
          <div className="text-xs text-[#6B665E] pt-1">
            Route Stops: <span className="text-[#343434]">{selectedRoute.stops.join(' → ')}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="tabular-nums">{selectedRoute.distanceKm} km</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="tabular-nums">~{selectedRoute.estimatedMinutes} mins</span>
          </div>
        )}
      </section>

      {recommendationsLoading ? (
        <div
          role="status"
          className="rounded-xl border border-[#E4DDD0] bg-white p-10 text-center text-sm text-[#6B665E]"
        >
          Finding compatible buses and preparing recommendations...
        </div>
      ) : recommendationsError ? (
        <section
          role="alert"
          className="rounded-xl border border-[#EAB5B5] bg-white p-6 space-y-3"
        >
          <h3 className="font-display text-base font-semibold text-[#A62626]">
            Recommendations unavailable
          </h3>
          <p className="text-sm text-[#5E5A53]">{recommendationsError}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="rounded-lg bg-[#4B8580] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#3B6B67]"
          >
            Retry recommendations
          </button>
        </section>
      ) : routes.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center space-y-2">
          <Compass className="h-7 w-7 text-[#4B8580] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#343434]">
            No routes are available
          </h3>
          <p className="text-xs text-[#6B665E]">
            Routes must be added to the backend before buses can be compared.
          </p>
        </section>
      ) : buses.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center space-y-2">
          <Compass className="h-7 w-7 text-[#4B8580] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#343434]">
            No buses are available
          </h3>
          <p className="text-xs text-[#6B665E]">
            The backend has no fleet departures to compare yet.
          </p>
        </section>
      ) : !selectedRoute ? (
        <section className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center text-sm text-[#6B665E]">
          This route is no longer available. Select another route to continue.
        </section>
      ) : routeBusTimes.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center space-y-2">
          <Compass className="h-7 w-7 text-[#4B8580] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#343434]">
            No departures are registered for {selectedRoute.name}
          </h3>
          <p className="text-xs text-[#6B665E]">
            Add buses with scheduled departure times for this route before requesting a comparison.
          </p>
        </section>
      ) : candidates.length === 0 ? (
        /* Empty State if no buses match the time window */
        <section className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center space-y-3">
          <Compass className="h-7 w-7 text-[#4B8580] mx-auto" />
          <h3 className="font-display text-base font-semibold text-[#343434]">
            No buses depart near {departureTime} on {selectedRoute.name}
          </h3>
          <p className="text-xs text-[#6B665E] max-w-md mx-auto">
            Smart Recommendation only compares buses serving compatible routes and departure windows
            (within ±45 minutes).
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <span className="text-xs text-[#6B665E]">Available departures for this route:</span>
            {routeBusTimes.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDepartureTime(t)}
                className="rounded-md border border-[#4B8580]/40 bg-[#4B8580]/10 px-3 py-1 text-xs font-medium text-[#2F5E5A] hover:bg-[#4B8580]/20"
              >
                Use {t}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          {/* Highlighted Recommended Option */}
          {recommended && (
            <section className="rounded-xl border border-[#4B8580] bg-white p-6">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-2 max-w-2xl">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#4B8580]">
                    <Award className="h-4 w-4" aria-hidden="true" />
                    <span>Best Available Option · Lowest Predicted Occupancy</span>
                  </div>
                  <h3 className="font-display text-2xl font-bold text-[#343434]">
                    Board {recommended.bus.busNumber} at {recommended.bus.departureTime}
                  </h3>
                  <p className="text-sm text-[#4F4B45] leading-relaxed">
                    {recommended.reason}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 shrink-0">
                  <div className="rounded-lg bg-[#FAF6EE] border border-[#E4DDD0] px-4 py-3 text-center">
                    <div className="text-[11px] text-[#6B665E]">Predicted Load</div>
                    <div className="mt-1 font-display text-xl font-bold text-[#4B8580] tabular-nums">
                      {recommended.predictedOccupancyPercent}%
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#FAF6EE] border border-[#E4DDD0] px-4 py-3 text-center">
                    <div className="text-[11px] text-[#6B665E]">Est. Passengers</div>
                    <div className="mt-1 font-mono text-base font-bold text-[#343434] tabular-nums">
                      {recommended.predictedPassengers}/{recommended.bus.capacity}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#FAF6EE] border border-[#E4DDD0] px-4 py-3 text-center">
                    <div className="text-[11px] text-[#6B665E]">Open Seats</div>
                    <div className="mt-1 font-display text-xl font-bold text-[#2E7D5B] tabular-nums">
                      {recommended.availableSeatsAfterPrediction}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Side-by-Side Bus Comparison Cards + Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-[#343434]">
                  Compatible Buses Compared ({candidates.length})
                </h3>
                <span className="text-xs text-[#6B665E]">Sorted by lowest predicted crowd</span>
              </div>

              <div className="space-y-3">
                {candidates.map((item) => (
                  <div
                    key={item.bus.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      item.isRecommended
                        ? 'border-[#4B8580] bg-[#F5FAF9]'
                        : 'border-[#E4DDD0] bg-white'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display text-base font-bold text-[#343434]">
                            {item.bus.busNumber}
                          </span>
                          <span className="text-xs text-[#6B665E] tabular-nums">
                            Departs {item.bus.departureTime}
                          </span>
                          {item.isRecommended && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-[#4B8580] px-2 py-0.5 text-[11px] font-semibold text-white">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Recommended
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5E5A53]">{item.reason}</p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right font-mono text-xs tabular-nums">
                          <div className="font-semibold text-[#343434]">
                            <Users className="inline h-3.5 w-3.5 mr-1 text-[#7A746A]" />
                            {item.predictedPassengers}/{item.bus.capacity}
                          </div>
                          <div className="text-[#6B665E]">
                            Current: {item.currentOccupancyPercent}%
                          </div>
                        </div>
                        <CrowdStatusBadge
                          category={item.predictedCategory}
                          percent={item.predictedOccupancyPercent}
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <OccupancyBar
                        percent={item.predictedOccupancyPercent}
                        category={item.predictedCategory}
                        heightClass="h-2"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chart Comparison */}
            <div className="lg:col-span-5 rounded-xl border border-[#E4DDD0] bg-white p-5 flex flex-col">
              <div className="mb-4">
                <h3 className="font-display text-base font-semibold text-[#343434]">
                  Predicted Occupancy Comparison
                </h3>
                <p className="text-xs text-[#6B665E]">
                  Teal bar marks the recommended lowest-crowd option
                </p>
              </div>
              {comparisonChartData && (
                <div className="h-72 w-full flex-1">
                  <Bar data={comparisonChartData} options={comparisonChartOptions} />
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
