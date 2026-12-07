import { useMemo } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import { CrowdStatusBadge } from '../components/CrowdStatusBadge';
import { OccupancyBar } from '../components/OccupancyBar';
import { useTransport } from '../context/TransportContext';
import { SAMPLE_HOURLY_DEMAND } from '../data/sampleData';
import { ensureChartsRegistered } from '../lib/chartSetup';
import { calculateOccupancyPercent, getCrowdCategory, getCrowdStyle } from '../utils/crowdUtils';

ensureChartsRegistered();

export function AdminAnalyticsPage() {
  const { buses, routes, historicalRecords } = useTransport();

  const routeMap = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  const analytics = useMemo(() => {
    const totalBuses = buses.length;
    const totalPassengers = buses.reduce((s, b) => s + b.currentPassengers, 0);
    const totalCapacity = buses.reduce((s, b) => s + b.capacity, 0);
    const averageOccupancy =
      totalCapacity > 0 ? Math.round((totalPassengers / totalCapacity) * 100) : 0;

    // Route-level aggregation
    const routeStats = routes.map((route) => {
      const assigned = buses.filter((b) => b.routeId === route.id);
      const pax = assigned.reduce((s, b) => s + b.currentPassengers, 0);
      const cap = assigned.reduce((s, b) => s + b.capacity, 0);
      const avgPct = cap > 0 ? Math.round((pax / cap) * 100) : 0;
      return {
        route,
        busCount: assigned.length,
        passengers: pax,
        capacity: cap,
        avgPct,
      };
    });

    const sortedByCrowd = [...routeStats].sort((a, b) => b.avgPct - a.avgPct);
    const mostCrowdedRoute = sortedByCrowd[0];

    // Peak travel hours from sample hourly demand
    const peakHour = [...SAMPLE_HOURLY_DEMAND].sort(
      (a, b) => b.averageOccupancy - a.averageOccupancy
    )[0];

    // Weekly trend grouped by date
    const byDate = new Map<string, { day: string; totalPax: number; totalCap: number }>();
    historicalRecords.forEach((rec) => {
      const entry = byDate.get(rec.date) ?? {
        day: rec.dayOfWeek.slice(0, 3),
        totalPax: 0,
        totalCap: 0,
      };
      entry.totalPax += rec.passengerCount;
      entry.totalCap += rec.capacity;
      byDate.set(rec.date, entry);
    });

    const weeklyTrend = Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => ({
        label: val.day,
        passengers: val.totalPax,
        occupancy: val.totalCap > 0 ? Math.round((val.totalPax / val.totalCap) * 100) : 0,
      }));

    return {
      totalBuses,
      totalPassengers,
      totalCapacity,
      averageOccupancy,
      mostCrowdedRoute,
      peakHour,
      routeStats,
      weeklyTrend,
    };
  }, [buses, routes, historicalRecords]);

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
      labels: analytics.routeStats.map((r) => r.route.name.replace('College – ', '')),
      datasets: [
        {
          label: 'Average Occupancy (%)',
          data: analytics.routeStats.map((r) => r.avgPct),
          backgroundColor: '#4B8580',
          borderRadius: 5,
          barThickness: 26,
        },
      ],
    };
  }, [analytics.routeStats]);

  // Chart 3: Weekly Passenger Trends
  const weeklyTrendChart = useMemo(() => {
    return {
      labels: analytics.weeklyTrend.map((d) => d.label),
      datasets: [
        {
          label: 'Total Daily Passengers',
          data: analytics.weeklyTrend.map((d) => d.passengers),
          borderColor: '#4B8580',
          backgroundColor: 'rgba(75, 133, 128, 0.14)',
          fill: true,
          tension: 0.3,
          pointRadius: 4,
          pointBackgroundColor: '#4B8580',
        },
      ],
    };
  }, [analytics.weeklyTrend]);

  // Chart 4: Peak Travel Hours
  const peakHoursChart = useMemo(() => {
    return {
      labels: SAMPLE_HOURLY_DEMAND.map((h) => h.hourLabel),
      datasets: [
        {
          label: 'Average Occupancy (%)',
          data: SAMPLE_HOURLY_DEMAND.map((h) => h.averageOccupancy),
          backgroundColor: SAMPLE_HOURLY_DEMAND.map((h) =>
            h.averageOccupancy >= 75 ? '#C66A48' : '#E4BB53'
          ),
          borderRadius: 5,
        },
      ],
    };
  }, []);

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

  return (
    <div className="space-y-6">
      {/* Top KPI Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Total Fleet Buses</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#343434] tabular-nums">
            {analytics.totalBuses}
          </div>
          <div className="mt-1 text-xs text-[#7A746A]">Active campus vehicles</div>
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
            {analytics.mostCrowdedRoute?.route.name ?? 'N/A'}
          </div>
          <div className="mt-1 text-xs text-[#7A746A] font-mono tabular-nums">
            {analytics.mostCrowdedRoute?.avgPct ?? 0}% avg load
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Peak Travel Hour</div>
          <div className="mt-2 font-display text-xl font-bold text-[#343434] tabular-nums">
            {analytics.peakHour.hourLabel}
          </div>
          <div className="mt-1 text-xs text-[#7A746A] font-mono tabular-nums">
            {analytics.peakHour.averageOccupancy}% peak load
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
            <Bar data={busOccupancyChart} options={percentageScaleOptions} />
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
            <Bar data={routeCrowdChart} options={percentageScaleOptions} />
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#343434]">
              Weekly Passenger Trends (7-Day Sample)
            </h3>
            <p className="text-xs text-[#6B665E]">
              Total passenger volume Monday through Sunday
            </p>
          </div>
          <div className="h-64">
            <Line data={weeklyTrendChart} options={lineOptions} />
          </div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-3">
          <div>
            <h3 className="font-display text-base font-semibold text-[#343434]">
              Peak Travel Hours
            </h3>
            <p className="text-xs text-[#6B665E]">
              Morning arrival and afternoon return demand distribution
            </p>
          </div>
          <div className="h-64">
            <Bar data={peakHoursChart} options={percentageScaleOptions} />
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
              Detailed capacity utilization and seat availability per fleet unit (Demo Data)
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
              {buses.map((bus) => {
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
