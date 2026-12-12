import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { CrowdStatusBadge } from '../components/CrowdStatusBadge';
import { OccupancyBar } from '../components/OccupancyBar';
import { useTransport } from '../context/TransportContext';
import { CrowdCategory } from '../types/transport';
import { calculateOccupancyPercent, getCrowdCategory } from '../utils/crowdUtils';

export function BusMonitorPage() {
  const { buses, routes, role, setRole, updatePassengerCount } = useTransport();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoute, setSelectedRoute] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<CrowdCategory | 'ALL'>('ALL');
  const [draftCounts, setDraftCounts] = useState<Record<string, string>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [pendingBusIds, setPendingBusIds] = useState<string[]>([]);

  const routeMap = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  const filteredBuses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return buses.filter((bus) => {
      const route = routeMap.get(bus.routeId);
      const pct = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);
      const cat = getCrowdCategory(pct);

      if (selectedRoute !== 'ALL' && bus.routeId !== selectedRoute) return false;
      if (selectedCategory !== 'ALL' && cat !== selectedCategory) return false;
      if (q) {
        const hay = `${bus.busNumber} ${route?.name ?? ''} ${bus.driverName} ${bus.departureTime}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [buses, routeMap, searchQuery, selectedRoute, selectedCategory]);

  const submitPassengerCount = async (busId: string, count: number) => {
    setValidationErrors((prev) => {
      const copy = { ...prev };
      delete copy[busId];
      return copy;
    });
    setPendingBusIds((prev) => [...prev, busId]);
    try {
      await updatePassengerCount(busId, count);
      setDraftCounts((prev) => ({ ...prev, [busId]: String(count) }));
    } catch (error) {
      setValidationErrors((prev) => ({
        ...prev,
        [busId]: error instanceof Error ? error.message : 'Unable to update passenger count.',
      }));
    } finally {
      setPendingBusIds((prev) => prev.filter((id) => id !== busId));
    }
  };

  const handleStepChange = (busId: string, current: number, capacity: number, delta: number) => {
    const next = current + delta;
    if (next < 0) {
      setValidationErrors((prev) => ({
        ...prev,
        [busId]: 'Passenger count cannot be negative (minimum 0).',
      }));
      return;
    }
    if (next > capacity) {
      setValidationErrors((prev) => ({
        ...prev,
        [busId]: `Passenger count cannot exceed bus capacity (${capacity} seats).`,
      }));
      return;
    }
    void submitPassengerCount(busId, next);
  };

  const handleManualSubmit = (busId: string, capacity: number) => {
    const raw = draftCounts[busId];
    if (raw === undefined || raw.trim() === '') return;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed)) {
      setValidationErrors((prev) => ({
        ...prev,
        [busId]: 'Enter a whole number of passengers.',
      }));
      return;
    }
    if (parsed < 0) {
      setValidationErrors((prev) => ({
        ...prev,
        [busId]: 'Passenger count cannot be negative.',
      }));
      return;
    }
    if (parsed > capacity) {
      setValidationErrors((prev) => ({
        ...prev,
        [busId]: `Passenger count cannot exceed seating capacity (${capacity}).`,
      }));
      return;
    }

    void submitPassengerCount(busId, parsed);
  };

  return (
    <div className="space-y-6">
      {/* Mode Info & Controls Header */}
      <section className="rounded-xl border border-[#E4DDD0] bg-white p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-[#4B8580]">
              <span>Simulated Fleet Load Monitor</span>
              <span aria-hidden="true">·</span>
              <span>Manual Admin Updates (No Live Sensors Claimed)</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[#343434]">
              Bus Crowd Monitor
            </h2>
            <p className="text-sm text-[#5E5A53]">
              Inspect passenger load, seating capacity, occupancy percentage, and crowd status per
              bus. Administrators can adjust passenger counts directly with automatic validation.
            </p>
          </div>

          {role === 'student' ? (
            <button
              type="button"
              onClick={() => setRole('admin')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4B8580] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#3B6B67] transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>Switch to Admin Mode to Edit Counts</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#B9DEC9] bg-[#E8F4EE] px-3.5 py-2 text-xs font-medium text-[#1F6A4A] whitespace-nowrap shrink-0">
              <ShieldCheck className="h-4 w-4" />
              <span>Admin Editing Enabled</span>
            </div>
          )}
        </div>

        {/* Search & Filters */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-3 pt-4 border-t border-[#EFE9DC]">
          <div className="md:col-span-6 relative">
            <Search
              className="h-4 w-4 text-[#7A746A] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by bus number, route, or driver..."
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] pl-9 pr-3 py-2 text-sm text-[#343434] placeholder:text-[#8B847A] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={selectedRoute}
              onChange={(e) => setSelectedRoute(e.target.value)}
              aria-label="Filter monitor by route"
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Routes</option>
              {routes.map((route) => (
                <option key={route.id} value={route.id}>
                  {route.name}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as CrowdCategory | 'ALL')}
              aria-label="Filter monitor by crowd level"
              className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Crowd Levels</option>
              <option value="LOW">Low (&lt;40%)</option>
              <option value="MODERATE">Moderate (40–75%)</option>
              <option value="HIGH">High (75–90%)</option>
              <option value="FULL">Full (&gt;90%)</option>
            </select>
          </div>
        </div>
        {routes.length === 0 && (
          <p className="mt-3 text-xs text-[#6B665E]">
            No routes are registered in the backend yet. Buses cannot be associated with a route
            until one is added.
          </p>
        )}
      </section>

      {/* Bus Cards Grid */}
      {filteredBuses.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center space-y-2">
          <div className="text-sm font-semibold text-[#343434]">
            {buses.length === 0
              ? 'No buses are registered in the backend yet'
              : 'No buses match your criteria'}
          </div>
          <p className="text-xs text-[#6B665E]">
            {buses.length === 0
              ? 'An administrator can add fleet buses from Fleet & Routes.'
              : 'Clear filters to inspect the full fleet.'}
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredBuses.map((bus) => {
            const route = routeMap.get(bus.routeId);
            const pct = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);
            const category = getCrowdCategory(pct);
            const seatsFree = Math.max(0, bus.capacity - bus.currentPassengers);
            const draftVal = draftCounts[bus.id] ?? String(bus.currentPassengers);
            const errorMsg = validationErrors[bus.id];
            const isUpdating = pendingBusIds.includes(bus.id);

            return (
              <article
                key={bus.id}
                className="rounded-xl border border-[#E4DDD0] bg-white p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-medium text-[#6B665E]">
                        {route?.code ?? 'Route'} · {bus.vehicleRegistration}
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#343434]">
                        {bus.busNumber}: {route?.name ?? 'Unassigned'}
                      </h3>
                    </div>
                    <CrowdStatusBadge category={category} percent={pct} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5E5A53]">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3.5 w-3.5 text-[#7A746A]" aria-hidden="true" />
                      Departs {bus.departureTime}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Users className="h-3.5 w-3.5 text-[#7A746A]" aria-hidden="true" />
                      {seatsFree} seats free
                    </span>
                  </div>

                  {/* Occupancy Visual */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#6B665E]">Passenger Load</span>
                      <span className="font-mono font-semibold text-[#343434] tabular-nums">
                        {bus.currentPassengers} / {bus.capacity} ({pct}%)
                      </span>
                    </div>
                    <OccupancyBar percent={pct} category={category} heightClass="h-2.5" />
                  </div>

                  {route && (
                    <div className="text-xs text-[#6B665E] leading-relaxed">
                      Stops: {route.stops.join(' → ')}
                    </div>
                  )}
                </div>

                {/* Admin Update Controls */}
                {role === 'admin' ? (
                  <div className="pt-3 border-t border-[#EFE9DC] space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#4F4B45]">
                        Update Passenger Count
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            handleStepChange(bus.id, bus.currentPassengers, bus.capacity, -5)
                          }
                          className="rounded-md border border-[#DCD4C6] bg-[#FAF6EE] px-2 py-1 text-xs font-mono text-[#343434] hover:bg-[#EFE9DC]"
                          title="Remove 5 passengers"
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            handleStepChange(bus.id, bus.currentPassengers, bus.capacity, -1)
                          }
                          className="rounded-md border border-[#DCD4C6] bg-[#FAF6EE] p-1.5 text-[#343434] hover:bg-[#EFE9DC]"
                          aria-label={`Decrease passengers on ${bus.busNumber}`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            handleStepChange(bus.id, bus.currentPassengers, bus.capacity, 1)
                          }
                          className="rounded-md border border-[#DCD4C6] bg-[#FAF6EE] p-1.5 text-[#343434] hover:bg-[#EFE9DC]"
                          aria-label={`Increase passengers on ${bus.busNumber}`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() =>
                            handleStepChange(bus.id, bus.currentPassengers, bus.capacity, 5)
                          }
                          className="rounded-md border border-[#DCD4C6] bg-[#FAF6EE] px-2 py-1 text-xs font-mono text-[#343434] hover:bg-[#EFE9DC]"
                          title="Add 5 passengers"
                        >
                          +5
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={bus.capacity}
                        value={draftVal}
                        disabled={isUpdating}
                        onChange={(e) =>
                          setDraftCounts((prev) => ({ ...prev, [bus.id]: e.target.value }))
                        }
                        aria-label={`Set exact passenger count for ${bus.busNumber}`}
                        className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-1.5 text-sm font-mono tabular-nums text-[#343434] focus:border-[#4B8580] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={isUpdating}
                        onClick={() => handleManualSubmit(bus.id, bus.capacity)}
                        className="rounded-lg bg-[#4B8580] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3B6B67] transition-colors whitespace-nowrap"
                      >
                        {isUpdating ? 'Updating...' : 'Apply'}
                      </button>
                    </div>

                    {errorMsg && (
                      <div className="flex items-start gap-1.5 text-xs text-[#A62626]">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>{errorMsg}</span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-[#EFE9DC] flex items-center justify-between text-xs text-[#6B665E]">
                    <span>Driver: {bus.driverName}</span>
                    <span>Capacity: {bus.capacity} seats</span>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
