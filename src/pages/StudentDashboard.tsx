import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Compass,
  Filter,
  Search,
  TrendingUp,
  Users,
} from 'lucide-react';
import { CrowdStatusBadge } from '../components/CrowdStatusBadge';
import { OccupancyBar } from '../components/OccupancyBar';
import { useTransport } from '../context/TransportContext';
import { CrowdCategory } from '../types/transport';
import { calculateOccupancyPercent, getCrowdCategory } from '../utils/crowdUtils';

export function StudentDashboard() {
  const { buses, routes, setActivePage, jumpToRecommendation, role } = useTransport();
  const [searchQuery, setSearchQuery] = useState('');
  const [routeFilter, setRouteFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<CrowdCategory | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<'departure' | 'occupancyAsc' | 'occupancyDesc'>('departure');

  const routeMap = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  const fleetSummary = useMemo(() => {
    const totalBuses = buses.length;
    const totalRoutes = routes.filter((r) => r.active).length;

    let totalPassengers = 0;
    let totalCapacity = 0;
    let availableCapacityBuses = 0;
    let highlyCrowdedBuses = 0;

    buses.forEach((bus) => {
      totalPassengers += bus.currentPassengers;
      totalCapacity += bus.capacity;
      const pct = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);
      const cat = getCrowdCategory(pct);
      if (pct < 90) {
        availableCapacityBuses += 1;
      }
      if (cat === 'HIGH' || cat === 'FULL') {
        highlyCrowdedBuses += 1;
      }
    });

    const overallOccupancy =
      totalCapacity > 0 ? Math.round((totalPassengers / totalCapacity) * 100) : 0;

    return {
      totalBuses,
      totalRoutes,
      availableCapacityBuses,
      highlyCrowdedBuses,
      totalPassengers,
      totalCapacity,
      overallOccupancy,
      overallCategory: getCrowdCategory(overallOccupancy),
    };
  }, [buses, routes]);

  const enrichedBuses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = buses
      .map((bus) => {
        const route = routeMap.get(bus.routeId);
        const occupancyPercent = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);
        const category = getCrowdCategory(occupancyPercent);
        return {
          bus,
          route,
          occupancyPercent,
          category,
        };
      })
      .filter(({ bus, route, category }) => {
        if (routeFilter !== 'ALL' && bus.routeId !== routeFilter) return false;
        if (statusFilter !== 'ALL' && category !== statusFilter) return false;
        if (q) {
          const haystack = [
            bus.busNumber,
            route?.name ?? '',
            route?.destination ?? '',
            ...(route?.stops ?? []),
            bus.departureTime,
          ]
            .join(' ')
            .toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });

    list.sort((a, b) => {
      if (sortBy === 'occupancyAsc') return a.occupancyPercent - b.occupancyPercent;
      if (sortBy === 'occupancyDesc') return b.occupancyPercent - a.occupancyPercent;
      return a.bus.departureMinutes - b.bus.departureMinutes;
    });

    return list;
  }, [buses, routeMap, routeFilter, statusFilter, searchQuery, sortBy]);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="rounded-xl border border-[#E4DDD0] bg-white p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="max-w-2xl space-y-1.5">
            <div className="text-xs font-medium text-[#4B8580]">
              Smart College Bus Crowd Prediction &amp; Route Recommendation
            </div>
            <h2 className="font-display text-2xl font-bold text-[#343434] text-balance">
              Welcome to CrowdSense, Campus Commuter
            </h2>
            <p className="text-sm text-[#5E5A53] leading-relaxed">
              Review current bus occupancy across Bengaluru campus routes, forecast upcoming
              crowd levels, and switch to less crowded departures before boarding.
              {role === 'admin' && ' (Admin View active — switch to Bus Monitor to edit loads.)'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage('prediction')}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D8D0C1] bg-[#FAF6EE] px-4 py-2.5 text-sm font-medium text-[#343434] hover:bg-[#EFE9DC] transition-colors whitespace-nowrap"
            >
              <TrendingUp className="h-4 w-4 text-[#4B8580]" />
              <span>Predict Route Crowd</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePage('recommendation')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4B8580] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#3B6B67] transition-colors whitespace-nowrap"
            >
              <Compass className="h-4 w-4" />
              <span>Smart Bus Recommender</span>
            </button>
          </div>
        </div>
      </section>

      {/* Summary KPI Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Total Buses Available</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#343434] tabular-nums">
            {fleetSummary.totalBuses}
          </div>
          <div className="mt-1 text-xs text-[#7A746A]">Scheduled fleet units</div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Total Active Routes</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#343434] tabular-nums">
            {fleetSummary.totalRoutes}
          </div>
          <div className="mt-1 text-xs text-[#7A746A]">Bengaluru campus corridors</div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">With Available Capacity</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#2E7D5B] tabular-nums">
            {fleetSummary.availableCapacityBuses}
          </div>
          <div className="mt-1 text-xs text-[#7A746A]">Buses below 90% load</div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-white p-4">
          <div className="text-xs font-medium text-[#6B665E]">Highly Crowded Buses</div>
          <div className="mt-2 font-display text-2xl font-bold text-[#C66A48] tabular-nums">
            {fleetSummary.highlyCrowdedBuses}
          </div>
          <div className="mt-1 text-xs text-[#7A746A]">High or Full (&gt;75% load)</div>
        </div>

        <div className="rounded-xl border border-[#E4DDD0] bg-[#FAF6EE] p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#6B665E]">Overall Occupancy</span>
            <CrowdStatusBadge category={fleetSummary.overallCategory} compact />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-display text-2xl font-bold text-[#343434] tabular-nums">
              {fleetSummary.overallOccupancy}%
            </span>
            <span className="text-xs text-[#6B665E] font-mono tabular-nums">
              {fleetSummary.totalPassengers}/{fleetSummary.totalCapacity} seats
            </span>
          </div>
          <div className="mt-2">
            <OccupancyBar
              percent={fleetSummary.overallOccupancy}
              category={fleetSummary.overallCategory}
              heightClass="h-1.5"
            />
          </div>
        </div>
      </section>

      {/* Crowd Legend + Filters */}
      <section className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-[#EFE9DC]">
          <div>
            <h3 className="font-display text-base font-semibold text-[#343434]">
              Campus Bus Occupancy Directory
            </h3>
            <p className="text-xs text-[#6B665E]">
              Thresholds: Low (&lt;40%) · Moderate (40–75%) · High (75–90%) · Full (&gt;90%)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <CrowdStatusBadge category="LOW" compact />
            <CrowdStatusBadge category="MODERATE" compact />
            <CrowdStatusBadge category="HIGH" compact />
            <CrowdStatusBadge category="FULL" compact />
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search
              className="h-4 w-4 text-[#7A746A] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search bus number, route, or stop (e.g. Hebbal)..."
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] pl-9 pr-3 py-2 text-sm text-[#343434] placeholder:text-[#8B847A] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="dash-route-filter" className="sr-only">
              Filter by route
            </label>
            <select
              id="dash-route-filter"
              value={routeFilter}
              onChange={(e) => setRouteFilter(e.target.value)}
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Routes ({routes.length})</option>
              {routes.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="dash-status-filter" className="sr-only">
              Filter by crowd level
            </label>
            <select
              id="dash-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as CrowdCategory | 'ALL')}
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Crowd Levels</option>
              <option value="LOW">Low (&lt;40%)</option>
              <option value="MODERATE">Moderate (40–75%)</option>
              <option value="HIGH">High (75–90%)</option>
              <option value="FULL">Full (&gt;90%)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="dash-sort" className="sr-only">
              Sort buses
            </label>
            <select
              id="dash-sort"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'departure' | 'occupancyAsc' | 'occupancyDesc')
              }
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            >
              <option value="departure">Sort: Departure</option>
              <option value="occupancyAsc">Sort: Least Crowded</option>
              <option value="occupancyDesc">Sort: Most Crowded</option>
            </select>
          </div>
        </div>

        {routes.length === 0 && (
          <div className="rounded-lg border border-dashed border-[#D8D0C1] bg-[#FAF6EE] px-4 py-3 text-xs text-[#6B665E]">
            No routes are registered in the backend yet. Route filtering will be available after
            routes are added.
          </div>
        )}

        {/* Bus Cards / Table */}
        {enrichedBuses.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#D8D0C1] bg-[#FAF6EE] py-10 px-4 text-center space-y-2">
            <Filter className="h-6 w-6 text-[#7A746A] mx-auto" />
            <div className="text-sm font-medium text-[#343434]">
              {buses.length === 0
                ? 'No buses are registered in the backend yet'
                : 'No buses match the selected filters'}
            </div>
            <p className="text-xs text-[#6B665E]">
              {buses.length === 0
                ? 'An administrator can add fleet buses from Fleet & Routes.'
                : 'Try clearing your search query or selecting All Routes.'}
            </p>
            {buses.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRouteFilter('ALL');
                  setStatusFilter('ALL');
                }}
                className="mt-2 inline-flex items-center rounded-lg border border-[#D8D0C1] bg-white px-3 py-1.5 text-xs font-medium text-[#343434] hover:bg-[#EFE9DC]"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E4DDD0] text-xs font-semibold text-[#6B665E]">
                  <th className="py-3 pr-4">Bus</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Departure</th>
                  <th className="py-3 px-4 text-right">Passengers</th>
                  <th className="py-3 px-4 w-44">Occupancy</th>
                  <th className="py-3 px-4">Crowd Status</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC] text-sm">
                {enrichedBuses.map(({ bus, route, occupancyPercent, category }) => (
                  <tr key={bus.id} className="hover:bg-[#FAF6EE]/80 transition-colors">
                    <td className="py-3.5 pr-4 font-semibold text-[#343434] whitespace-nowrap">
                      {bus.busNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[#343434]">
                        {route?.name ?? 'Unassigned Route'}
                      </div>
                      {route && (
                        <div className="text-xs text-[#7A746A] truncate max-w-[260px]">
                          {route.stops.join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-[#4F4B45]">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Clock className="h-3.5 w-3.5 text-[#7A746A]" aria-hidden="true" />
                        {bus.departureTime}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono text-xs text-[#343434] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5 text-[#7A746A]" aria-hidden="true" />
                        {bus.currentPassengers} / {bus.capacity}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <OccupancyBar percent={occupancyPercent} category={category} />
                        <span className="w-10 text-right font-mono text-xs font-medium text-[#343434] tabular-nums">
                          {occupancyPercent}%
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <CrowdStatusBadge category={category} compact />
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                      {category === 'HIGH' || category === 'FULL' ? (
                        <button
                          type="button"
                          onClick={() => jumpToRecommendation(bus.routeId)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#C66A48]/40 bg-[#FCECE5] px-2.5 py-1 text-xs font-medium text-[#A64B2A] hover:bg-[#F7DDD2] transition-colors"
                        >
                          <span>Find Less Crowded</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => jumpToRecommendation(bus.routeId)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#DCD4C6] bg-white px-2.5 py-1 text-xs font-medium text-[#4F4B45] hover:bg-[#FAF6EE] transition-colors"
                        >
                          <span>Compare Route</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
