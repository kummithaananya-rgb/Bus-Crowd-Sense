import { useEffect, useMemo, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { Calendar, Clock, Info, TrendingUp } from 'lucide-react';
import { CrowdStatusBadge } from '../components/CrowdStatusBadge';
import { OccupancyBar } from '../components/OccupancyBar';
import { useTransport } from '../context/TransportContext';
import { DEPARTURE_TIME_SLOTS } from '../data/sampleData';
import { ensureChartsRegistered } from '../lib/chartSetup';
import { transportApiClient } from '../services/apiClient';
import { PredictionResult } from '../types/transport';
import { getCrowdStyle } from '../utils/crowdUtils';

ensureChartsRegistered();

export function CrowdPredictionPage() {
  const { buses, routes, historicalRecords } = useTransport();

  const [selectedRouteId, setSelectedRouteId] = useState<string>(routes[0]?.id ?? '');
  const busesForRoute = useMemo(
    () => buses.filter((b) => b.routeId === selectedRouteId),
    [buses, selectedRouteId]
  );

  const [selectedBusId, setSelectedBusId] = useState<string>(buses[0]?.id ?? '');
  const [travelDate, setTravelDate] = useState<string>(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [departureTime, setDepartureTime] = useState<string>('07:45 AM');
  const [prediction, setPrediction] = useState<PredictionResult | null>(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const selectedBusRouteId = buses.find((bus) => bus.id === selectedBusId)?.routeId;

  // Keep selectedBusId synced when route changes
  useEffect(() => {
    if (busesForRoute.length > 0 && !busesForRoute.some((b) => b.id === selectedBusId)) {
      setSelectedBusId(busesForRoute[0].id);
      setDepartureTime(busesForRoute[0].departureTime);
    }
  }, [busesForRoute, selectedBusId]);

  const handleRouteChange = (nextRouteId: string) => {
    setPrediction(null);
    setPredictionError(null);
    setSelectedRouteId(nextRouteId);
    const firstBus = buses.find((b) => b.routeId === nextRouteId);
    if (firstBus) {
      setSelectedBusId(firstBus.id);
      setDepartureTime(firstBus.departureTime);
    }
  };

  const handleBusChange = (nextBusId: string) => {
    setPrediction(null);
    setPredictionError(null);
    setSelectedBusId(nextBusId);
    const bus = buses.find((b) => b.id === nextBusId);
    if (bus) {
      setDepartureTime(bus.departureTime);
    }
  };

  useEffect(() => {
    if (
      !selectedRouteId ||
      !selectedBusId ||
      selectedBusRouteId !== selectedRouteId
    ) {
      setPrediction(null);
      setPredictionLoading(false);
      setPredictionError(null);
      return;
    }

    let isCurrentRequest = true;
    setPrediction(null);
    setPredictionError(null);
    setPredictionLoading(true);

    void transportApiClient
      .runCrowdPrediction({
        routeId: selectedRouteId,
        busId: selectedBusId,
        travelDate,
        departureTime,
      })
      .then((result) => {
        if (isCurrentRequest) setPrediction(result);
      })
      .catch((error: unknown) => {
        if (!isCurrentRequest) return;
        setPredictionError(
          error instanceof Error ? error.message : 'Unable to load the crowd prediction.'
        );
      })
      .finally(() => {
        if (isCurrentRequest) setPredictionLoading(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [
    selectedRouteId,
    selectedBusId,
    selectedBusRouteId,
    travelDate,
    departureTime,
    retryCount,
  ]);

  const busHistory = useMemo(() => {
    return historicalRecords.filter((rec) => rec.busId === selectedBusId);
  }, [historicalRecords, selectedBusId]);

  const chartData = useMemo(() => {
    if (!prediction) return null;
    const currentStyle = getCrowdStyle(prediction.currentCategory);
    const predictedStyle = getCrowdStyle(prediction.predictedCategory);

    return {
      labels: [
        'Current Occupancy',
        prediction.factors.matchedSampleCount > 0
          ? 'Matched Historical Baseline'
          : 'Current-Load Baseline',
        'Predicted Occupancy',
      ],
      datasets: [
        {
          label: 'Occupancy (%)',
          data: [
            prediction.currentOccupancyPercent,
            prediction.factors.historicalRouteAverage,
            prediction.predictedOccupancyPercent,
          ],
          backgroundColor: [
            currentStyle.chartColor,
            '#4B8580',
            predictedStyle.chartColor,
          ],
          borderRadius: 6,
          barThickness: 44,
        },
      ],
    };
  }, [prediction]);

  const chartOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx: { parsed: { y: number | null } }) =>
              ` ${ctx.parsed.y ?? 0}% occupancy`,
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
          grid: {
            color: 'rgba(52, 52, 52, 0.08)',
          },
        },
        x: {
          grid: { display: false },
        },
      },
    }),
    []
  );

  return (
    <div className="space-y-6">
      {/* Demo / Simulation Disclosure */}
      <div className="rounded-xl border border-[#EBD391] bg-[#FDF5DE] px-5 py-3.5 flex items-start gap-3 text-sm text-[#6E500A]">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#9A7010]" aria-hidden="true" />
        <div>
          <span className="font-semibold">SIMULATED PREDICTION:</span> The backend uses a
          transparent heuristic based on stored passenger counts and historical records. This is
          not a trained machine-learning model, and live sensors are not connected.
        </div>
      </div>

      {/* Prediction Parameters Form */}
      <section className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#343434]">
            Configure Trip Parameters
          </h2>
          <p className="text-xs text-[#6B665E]">
            Select route, bus, travel date, and departure slot to compute forecasted crowd levels.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="pred-route"
              className="block text-xs font-medium text-[#4F4B45] mb-1.5"
            >
              Bus Route
            </label>
            <select
              id="pred-route"
              value={selectedRouteId}
              onChange={(e) => handleRouteChange(e.target.value)}
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            >
              {routes.length === 0 ? (
                <option value="">No routes available</option>
              ) : routes.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="pred-bus"
              className="block text-xs font-medium text-[#4F4B45] mb-1.5"
            >
              Bus Number
            </label>
            <select
              id="pred-bus"
              value={selectedBusId}
              onChange={(e) => handleBusChange(e.target.value)}
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            >
              {buses.length === 0 ? (
                <option value="">No buses registered</option>
              ) : busesForRoute.length === 0 ? (
                <option value="">No buses assigned to this route</option>
              ) : (
                busesForRoute.map((bus) => (
                  <option key={bus.id} value={bus.id}>
                    {bus.busNumber} ({bus.departureTime} · {bus.capacity} seats)
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="pred-date"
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
                id="pred-date"
                type="date"
                value={travelDate}
                onChange={(e) => {
                  setPrediction(null);
                  setPredictionError(null);
                  setTravelDate(e.target.value);
                }}
                className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] pl-9 pr-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="pred-time"
              className="block text-xs font-medium text-[#4F4B45] mb-1.5"
            >
              Departure Time
            </label>
            <div className="relative">
              <Clock
                className="h-4 w-4 text-[#7A746A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <select
                id="pred-time"
                value={departureTime}
                onChange={(e) => {
                  setPrediction(null);
                  setPredictionError(null);
                  setDepartureTime(e.target.value);
                }}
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
        </div>
      </section>

      {predictionLoading ? (
        <div
          role="status"
          className="rounded-xl border border-[#E4DDD0] bg-white p-10 text-center text-sm text-[#6B665E]"
        >
          Calculating crowd prediction...
        </div>
      ) : predictionError ? (
        <section
          role="alert"
          className="rounded-xl border border-[#EAB5B5] bg-white p-6 space-y-3"
        >
          <h3 className="font-display text-base font-semibold text-[#A62626]">
            Prediction unavailable
          </h3>
          <p className="text-sm text-[#5E5A53]">{predictionError}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="rounded-lg bg-[#4B8580] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#3B6B67]"
          >
            Retry prediction
          </button>
        </section>
      ) : routes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center text-sm text-[#6B665E]">
          No routes are registered in the backend yet. Add a route before requesting a prediction.
        </div>
      ) : buses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center text-sm text-[#6B665E]">
          No buses are registered in the backend yet. Add a bus before requesting a prediction.
        </div>
      ) : !prediction || !chartData ? (
        <div className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center text-sm text-[#6B665E]">
          Select a route that has at least one assigned bus to run crowd prediction.
        </div>
      ) : (
        <>
          {/* Prediction Output Cards + Comparison Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-[#6B665E]">
                      Simulated Forecast · {prediction.dayOfWeek} · {prediction.departureTime}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#343434] mt-0.5">
                      {prediction.busNumber} — {prediction.routeName}
                    </h3>
                  </div>
                  <CrowdStatusBadge category={prediction.predictedCategory} />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="rounded-lg bg-[#FAF6EE] border border-[#E4DDD0] p-3.5">
                    <div className="text-xs text-[#6B665E]">Current Occupancy</div>
                    <div className="mt-1 font-display text-2xl font-bold text-[#343434] tabular-nums">
                      {prediction.currentOccupancyPercent}%
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-[#6B665E] tabular-nums">
                      {prediction.currentPassengers}/{prediction.capacity} seats
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#FAF6EE] border border-[#E4DDD0] p-3.5">
                    <div className="text-xs text-[#6B665E]">Predicted Occupancy</div>
                    <div className="mt-1 font-display text-2xl font-bold text-[#4B8580] tabular-nums">
                      {prediction.predictedOccupancyPercent}%
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-[#6B665E] tabular-nums">
                      {prediction.predictedPassengers}/{prediction.capacity} seats
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#5E5A53]">
                    <span>Predicted Load vs Capacity</span>
                    <span className="font-mono tabular-nums">
                      {prediction.predictedPassengers} of {prediction.capacity} passengers
                    </span>
                  </div>
                  <OccupancyBar
                    percent={prediction.predictedOccupancyPercent}
                    category={prediction.predictedCategory}
                    heightClass="h-2.5"
                  />
                </div>

                <div className="rounded-lg bg-[#F6F1E8] p-3.5 text-xs text-[#4F4B45] leading-relaxed space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[#343434]">
                    <TrendingUp className="h-3.5 w-3.5 text-[#4B8580]" aria-hidden="true" />
                    <span>Prediction Explanation</span>
                  </div>
                  <p>{prediction.explanation}</p>
                  <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#6B665E] tabular-nums">
                    <span>Hist Avg: {prediction.factors.historicalRouteAverage}%</span>
                    <span>Day Factor: {prediction.factors.dayOfWeekFactor.toFixed(2)}x</span>
                    <span>Slot Factor: {prediction.factors.timeSlotFactor.toFixed(2)}x</span>
                    <span>Samples: {prediction.factors.matchedSampleCount}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart Comparison */}
            <div className="lg:col-span-7 rounded-xl border border-[#E4DDD0] bg-white p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#343434]">
                    Current vs. Predicted Occupancy Comparison
                  </h3>
                  <p className="text-xs text-[#6B665E]">
                    Current stored load, backend-selected baseline, and heuristic forecast
                  </p>
                </div>
                <span className="text-xs font-medium text-[#6B665E]">DEMO DATA</span>
              </div>
              <div className="h-72 w-full">
                <Bar data={chartData} options={chartOptions} />
              </div>
            </div>
          </div>

          {/* Historical Reference Table */}
          <section className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-3">
            <div>
              <h3 className="font-display text-base font-semibold text-[#343434]">
                Historical Records ({prediction.busNumber})
              </h3>
              <p className="text-xs text-[#6B665E]">
                The backend prefers same-weekday history when available; the baseline is not
                necessarily a seven-day average.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#E4DDD0] text-xs font-semibold text-[#6B665E]">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 px-4">Day</th>
                    <th className="py-2.5 px-4">Departure</th>
                    <th className="py-2.5 px-4 text-right">Passengers</th>
                    <th className="py-2.5 pl-4 text-right">Occupancy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DC]">
                  {busHistory.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 px-4 text-center text-xs text-[#6B665E]"
                      >
                        {prediction.factors.matchedSampleCount > 0
                          ? `No bus-specific history is stored. The backend matched ${prediction.factors.matchedSampleCount} historical record${prediction.factors.matchedSampleCount === 1 ? '' : 's'} for this prediction.`
                          : 'No historical records are available for this bus or route. The prediction uses a current-load fallback.'}
                      </td>
                    </tr>
                  ) : (
                    busHistory.map((rec) => (
                      <tr key={rec.id} className="hover:bg-[#FAF6EE]/70">
                        <td className="py-2.5 pr-4 font-mono text-xs text-[#343434] tabular-nums">
                          {rec.date}
                        </td>
                        <td className="py-2.5 px-4 text-[#4F4B45]">{rec.dayOfWeek}</td>
                        <td className="py-2.5 px-4 text-[#4F4B45] tabular-nums">
                          {rec.departureTime}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-xs tabular-nums">
                          {rec.passengerCount} / {rec.capacity}
                        </td>
                        <td className="py-2.5 pl-4 text-right font-mono text-xs font-medium tabular-nums">
                          {rec.occupancyPercent}%
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
