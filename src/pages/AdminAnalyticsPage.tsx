import { useEffect, useMemo, useState } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { CrowdStatusBadge } from '../components/CrowdStatusBadge';
import { OccupancyBar } from '../components/OccupancyBar';
import { useTransport } from '../context/TransportContext';
import { ensureChartsRegistered } from '../lib/chartSetup';
import { transportApiClient } from '../services/apiClient';
import { AnalyticsSummary } from '../types/transport';
import { calculateOccupancyPercent, getCrowdCategory, getCrowdStyle } from '../utils/crowdUtils';

ensureChartsRegistered();

export function AdminAnalyticsPage() {
  const { buses, routes } = useTransport();
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  const routeMap = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  useEffect(() => {
    let active = true;
    setAnalytics(null);
    setAnalyticsError(null);
    setAnalyticsLoading(true);

    transportApiClient
      .getAnalytics()
      .then((response) => {
        if (active) setAnalytics(response);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setAnalyticsError(
          error instanceof Error ? error.message : 'Unable to load analytics from the backend.'
        );
      })
      .finally(() => {
        if (active) setAnalyticsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [retryCount]);

  const mostCrowdedRoute = analytics?.routeStats.reduce(
    (mostCrowded, route) =>
      route.averageOccupancy > mostCrowded.averageOccupancy ? route : mostCrowded,
    analytics.routeStats[0]
  );
  const peakHour = analytics?.hourlyDemand.reduce(
    (peak, hour) => (hour.averageOccupancy > peak.averageOccupancy ? hour : peak),
    analytics.hourlyDemand[0]
  );

  // Chart 1: Occupancy by Bus
  const busOccupancyChart = useMemo(() => {
    return {
      labels: buses.map((b) => b.busNumber),
      datasets: [
        {
          label: 'Occupancy (%)',
          data: buses.map((b) => calculateOccupancyPercent(b.currentPassengers, b.capacity)),
          backgroundColor: buses.map((b) => {
            const pct = calculateOccupancyPercent(b.currentPassengers, b.capacity);
            return getCrowdStyle(getCrowdCategory(pct)).chartColor;
          }),
          borderRadius: 5,
        },
      ],
    };
  }, [buses]);

  // Chart 2: Crowd Levels by Route
  const routeCrowdChart = useMemo(() => {
    return {
      labels: (analytics?.routeStats ?? []).map((route) =>
        route.routeName.replace('College – ', '')
      ),
      datasets: [
        {
          label: 'Average Occupancy (%)',
          data: (analytics?.routeStats ?? []).map((route) => route.averageOccupancy),
          backgroundColor: '#4B8580',
          borderRadius: 5,
          barThickness: 26,
        },
      ],
    };
  }, [analytics?.routeStats]);

  // Chart 3: Weekly Passenger Trends
  const weeklyTrendChart = useMemo(() => {
    return {
      labels: (analytics?.weeklyTrend ?? []).map((point) => point.label),
      datasets: [
        {
          label: 'Total Daily Passengers',
          data: (analytics?.weeklyTrend ?? []).map((point) => point.passengers),
          borderColor: '#4B8580',
          backgroundColor: 'rgba(75, 133, 128, 0.14)',
          fill: true,
          tension: 0.3,
          pointRadius: 4,
          pointBackgroundColor: '#4B8580',
        },
      ],
    };
  }, [analytics?.weeklyTrend]);

  // Chart 4: Peak Travel Hours
  const peakHoursChart = useMemo(() => {
    return {
      labels: (analytics?.hourlyDemand ?? []).map((hour) => hour.hourLabel),
      datasets: [
        {
          label: 'Average Occupancy (%)',
          data: (analytics?.hourlyDemand ?? []).map((hour) => hour.averageOccupancy),
          backgroundColor: (analytics?.hourlyDemand ?? []).map((hour) =>
            hour.averageOccupancy >= 75 ? '#C66A48' : '#E4BB53'
          ),
          borderRadius: 5,
        },
      ],
    };
  }, [analytics?.hourlyDemand]);

  const percentageScaleOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          min: 0,
          max: 100,
          ticks: { callback: (v: string | number) => `${v}%` },
          grid: { color: 'rgba(52, 52, 52, 0.08)' },
        },
        x: { grid: { display: false } },
      },
    }),
    []
  );

  const lineOptions = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(52, 52, 52, 0.08)' },
        },
        x: { grid: { display: false } },
      },
    }),
    []
  );

  if (analyticsLoading) {
    return (
      <div
        className="rounded-xl border border-[#E4DDD0] bg-white p-6 text-sm text-[#6B665E]"
        role="status"
      >
        Loading analytics from the backend...
      </div>
    );
  }

  if (analyticsError || !analytics) {
    return (
      <div className="rounded-xl border border-[#E4DDD0] bg-white p-6">
        <p className="text-sm text-[#A34032]" role="alert">
          {analyticsError ?? 'Analytics data is unavailable.'}
        </p>
        <button
          type="button"
          onClick={() => setRetryCount((count) => count + 1)}
          className="mt-4 rounded-lg bg-[#4B8580] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3D706C]"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <p className="rounded-xl border border-[#E4DDD0] bg-white px-4 py-3 text-xs text-[#6B665E]">
        Passenger counts reflect stored backend fleet values and are not confirmed live sensor
        measurements. Trends use stored historical records and may include seeded sample data.
      </p>

      {/* Top KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Total Fleet Buses</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#343434] tabular-nums">
            {analytics.totalBuses}
          </div>
          <div className="mt-1 text-xs text-[#7A746A]">Buses stored in the backend</div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Total Passengers</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#343434] tabular-nums">
            {analytics.totalPassengers}
          </div>
          <div className="mt-1 text-xs text-[#7A746A] font-mono tabular-nums">
            of {analytics.totalCapacity} total seats
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Average Occupancy</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#4B8580] tabular-nums">
            {analytics.averageOccupancy}%
          </div>
          <div className="mt-1 text-xs text-[#7A746A]">Fleet-wide utilization</div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Most Crowded Route</div>
          <div className="mt-2 font-display text-base font-bold text-[#C66A48] truncate">
            {mostCrowdedRoute?.routeName ?? 'No route data'}
          </div>
          <div className="mt-1 text-xs text-[#7A746A] font-mono tabular-nums">
            {mostCrowdedRoute ? `${mostCrowdedRoute.averageOccupancy}% avg load` : '—'}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Peak Travel Hour</div>
          <div className="mt-2 font-display text-xl font-bold text-[#343434] tabular-nums">
            {peakHour?.hourLabel ?? 'No hourly data'}
          </div>
          <div className="mt-1 text-xs text-[#7A746A] font-mono tabular-nums">
            {peakHour ? `${peakHour.averageOccupancy}% peak load` : '—'}
          </div>
        </div>
      </section>

      {/* 4 Interactive Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#343434]">
              Occupancy by Bus
            </h3>
            <p className="text-xs text-[#6B665E]">
              Color-coded load across each scheduled campus bus
            </p>
          </div>
          <div className="h-64">
            {buses.length > 0 ? (
              <Bar data={busOccupancyChart} options={percentageScaleOptions} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#7A746A]">
                No bus records are available for this chart.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#343434]">
              Crowd Levels by Route
            </h3>
            <p className="text-xs text-[#6B665E]">
              Average corridor utilization across Bengaluru routes
            </p>
          </div>
          <div className="h-64">
            {analytics.routeStats.length > 0 ? (
              <Bar data={routeCrowdChart} options={percentageScaleOptions} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#7A746A]">
                No route statistics available.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#343434]">
              Historical Passenger Trends
            </h3>
            <p className="text-xs text-[#6B665E]">
              Daily passenger volume from stored historical records
            </p>
          </div>
          <div className="h-64">
            {analytics.weeklyTrend.length > 0 ? (
              <Line data={weeklyTrendChart} options={lineOptions} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#7A746A]">
                No historical records available.
              </div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#343434]">
              Peak Travel Hours
            </h3>
            <p className="text-xs text-[#6B665E]">
              Recorded departure-time groups from stored historical records
            </p>
          </div>
          <div className="h-64">
            {analytics.hourlyDemand.length > 0 ? (
              <Bar data={peakHoursChart} options={percentageScaleOptions} />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[#7A746A]">
                No hourly historical records available.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Bus Utilization Statistics Table */}
      <section className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-[#343434]">
              Bus Utilization Statistics
            </h3>
            <p className="text-xs text-[#6B665E]">
              Stored backend fleet values; passenger counts are not confirmed live sensor measurements
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#E4DDD0] text-xs font-semibold text-[#6B665E]">
                <th className="py-2.5 pr-4">Bus</th>
                <th className="py-2.5 px-4">Route</th>
                <th className="py-2.5 px-4">Departure</th>
                <th className="py-2.5 px-4 text-right">Load</th>
                <th className="py-2.5 px-4 text-right">Open Seats</th>
                <th className="py-2.5 px-4 w-44">Utilization</th>
                <th className="py-2.5 pl-4">Category</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DC]">
              {buses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-sm text-[#6B665E]">
                    No bus records are available for utilization statistics.
                  </td>
                </tr>
              ) : buses.map((bus) => {
                const route = routeMap.get(bus.routeId);
                const pct = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);
                const cat = getCrowdCategory(pct);
                return (
                  <tr key={bus.id} className="hover:bg-[#FAF6EE]/70">
                    <td className="py-3 pr-4 font-semibold text-[#343434] whitespace-nowrap">
                      {bus.busNumber}
                    </td>
                    <td className="py-3 px-4 text-[#4F4B45]">{route?.name ?? 'Unassigned'}</td>
                    <td className="py-3 px-4 text-[#4F4B45] tabular-nums">{bus.departureTime}</td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      {bus.currentPassengers}/{bus.capacity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      {Math.max(0, bus.capacity - bus.currentPassengers)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <OccupancyBar percent={pct} category={cat} />
                        <span className="w-9 text-right font-mono text-xs tabular-nums">
                          {pct}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pl-4 whitespace-nowrap">
                      <CrowdStatusBadge category={cat} compact />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
