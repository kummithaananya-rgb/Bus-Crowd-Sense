import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Edit3,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { CrowdStatusBadge } from '../components/CrowdStatusBadge';
import { useTransport } from '../context/TransportContext';
import { DEPARTURE_TIME_SLOTS } from '../data/sampleData';
import { BusInfo, RouteInfo } from '../types/transport';
import { calculateOccupancyPercent, getCrowdCategory } from '../utils/crowdUtils';

export function ManagementPage() {
  const {
    buses,
    routes,
    role,
    setRole,
    addBus,
    editBus,
    deleteBus,
    addRoute,
    editRoute,
    deleteRoute,
    resetDemoData,
  } = useTransport();

  const [activeTab, setActiveTab] = useState<'buses' | 'routes'>('buses');
  const [showBusForm, setShowBusForm] = useState(false);
  const [editingBusId, setEditingBusId] = useState<string | null>(null);
  const [confirmDeleteBusId, setConfirmDeleteBusId] = useState<string | null>(null);
  const [confirmDeleteRouteId, setConfirmDeleteRouteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isSavingBus, setIsSavingBus] = useState(false);
  const [isSavingRoute, setIsSavingRoute] = useState(false);
  const [deletingBusId, setDeletingBusId] = useState<string | null>(null);
  const [deletingRouteId, setDeletingRouteId] = useState<string | null>(null);
  const [operationError, setOperationError] = useState<string | null>(null);

  // Bus form state
  const [busNumber, setBusNumber] = useState('');
  const [busRouteId, setBusRouteId] = useState(routes[0]?.id ?? '');
  const [busDeparture, setBusDeparture] = useState('07:45 AM');
  const [busCapacity, setBusCapacity] = useState('50');
  const [busPassengers, setBusPassengers] = useState('20');
  const [busDriver, setBusDriver] = useState('');
  const [busReg, setBusReg] = useState('');
  const [busError, setBusError] = useState<string | null>(null);

  // Route form state
  const [showRouteForm, setShowRouteForm] = useState(false);
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [routeCode, setRouteCode] = useState('');
  const [routeName, setRouteName] = useState('');
  const [routeOrigin, setRouteOrigin] = useState('College Main Campus');
  const [routeDest, setRouteDest] = useState('');
  const [routeStops, setRouteStops] = useState('');
  const [routeDistance, setRouteDistance] = useState('18');
  const [routeMinutes, setRouteMinutes] = useState('45');
  const [routeError, setRouteError] = useState<string | null>(null);

  const routeMap = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);

  const openNewBusForm = () => {
    setEditingBusId(null);
    setBusNumber(`Bus ${String(buses.length + 1).padStart(2, '0')}`);
    setBusRouteId(routes[0]?.id ?? '');
    setBusDeparture('07:45 AM');
    setBusCapacity('50');
    setBusPassengers('15');
    setBusDriver('');
    setBusReg('');
    setBusError(null);
    setShowBusForm(true);
  };

  const openEditBusForm = (bus: BusInfo) => {
    setEditingBusId(bus.id);
    setBusNumber(bus.busNumber);
    setBusRouteId(bus.routeId);
    setBusDeparture(bus.departureTime);
    setBusCapacity(String(bus.capacity));
    setBusPassengers(String(bus.currentPassengers));
    setBusDriver(bus.driverName);
    setBusReg(bus.vehicleRegistration);
    setBusError(null);
    setShowBusForm(true);
  };

  const handleSaveBus = async (e: React.FormEvent) => {
    e.preventDefault();
    const cap = Number(busCapacity);
    const pax = Number(busPassengers);

    if (!busNumber.trim()) {
      setBusError('Bus number is required.');
      return;
    }
    if (!busRouteId) {
      setBusError('Please select a route.');
      return;
    }
    if (!busDriver.trim()) {
      setBusError('Driver name is required.');
      return;
    }
    if (!busReg.trim()) {
      setBusError('Vehicle registration is required.');
      return;
    }
    if (!Number.isInteger(cap) || cap < 10 || cap > 100) {
      setBusError('Seating capacity must be a whole number between 10 and 100.');
      return;
    }
    if (!Number.isInteger(pax) || pax < 0 || pax > cap) {
      setBusError(`Passenger count must be between 0 and ${cap}.`);
      return;
    }

    setIsSavingBus(true);
    setBusError(null);
    try {
      const payload = {
        busNumber: busNumber.trim(),
        routeId: busRouteId,
        departureTime: busDeparture,
        capacity: cap,
        currentPassengers: pax,
        driverName: busDriver.trim(),
        vehicleRegistration: busReg.trim(),
      };
      if (editingBusId) {
        await editBus(editingBusId, payload);
      } else {
        await addBus(payload);
      }

      setShowBusForm(false);
      setEditingBusId(null);
    } catch (error) {
      setBusError(error instanceof Error ? error.message : 'Unable to save this bus.');
    } finally {
      setIsSavingBus(false);
    }
  };

  const openNewRouteForm = () => {
    setEditingRouteId(null);
    setRouteCode(`R-0${routes.length + 1}`);
    setRouteName('');
    setRouteOrigin('College Main Campus');
    setRouteDest('');
    setRouteStops('College Gate, Main Junction');
    setRouteDistance('18');
    setRouteMinutes('40');
    setRouteError(null);
    setShowRouteForm(true);
  };

  const openEditRouteForm = (route: RouteInfo) => {
    setEditingRouteId(route.id);
    setRouteCode(route.code);
    setRouteName(route.name);
    setRouteOrigin(route.origin);
    setRouteDest(route.destination);
    setRouteStops(route.stops.join(', '));
    setRouteDistance(String(route.distanceKm));
    setRouteMinutes(String(route.estimatedMinutes));
    setRouteError(null);
    setShowRouteForm(true);
  };

  const handleSaveRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    const dist = Number(routeDistance);
    const mins = Number(routeMinutes);
    const stopsList = routeStops
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!routeCode.trim()) {
      setRouteError('Route code is required.');
      return;
    }
    if (!routeName.trim()) {
      setRouteError('Route name is required.');
      return;
    }
    if (!routeOrigin.trim()) {
      setRouteError('Route origin is required.');
      return;
    }
    if (!routeDest.trim()) {
      setRouteError('Route destination is required.');
      return;
    }
    if (stopsList.length === 0) {
      setRouteError('Provide at least one comma-separated stop.');
      return;
    }
    if (!Number.isFinite(dist) || dist <= 0 || !Number.isFinite(mins) || mins <= 0) {
      setRouteError('Distance and estimated minutes must be positive numbers.');
      return;
    }

    setIsSavingRoute(true);
    setRouteError(null);
    try {
      const routeFields = {
        code: routeCode.trim(),
        name: routeName.trim(),
        origin: routeOrigin.trim(),
        destination: routeDest.trim(),
        stops: stopsList,
        distanceKm: dist,
        estimatedMinutes: Math.round(mins),
      };
      if (editingRouteId) {
        await editRoute(editingRouteId, routeFields);
      } else {
        await addRoute({ ...routeFields, active: true });
      }

      setShowRouteForm(false);
      setEditingRouteId(null);
    } catch (error) {
      setRouteError(error instanceof Error ? error.message : 'Unable to save this route.');
    } finally {
      setIsSavingRoute(false);
    }
  };

  const handleDeleteBus = async (busId: string) => {
    setOperationError(null);
    setDeletingBusId(busId);
    try {
      await deleteBus(busId);
      setConfirmDeleteBusId(null);
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Unable to delete this bus.');
    } finally {
      setDeletingBusId(null);
    }
  };

  const handleDeleteRoute = async (routeId: string) => {
    setOperationError(null);
    setDeletingRouteId(routeId);
    try {
      await deleteRoute(routeId);
      setConfirmDeleteRouteId(null);
    } catch (error) {
      setOperationError(error instanceof Error ? error.message : 'Unable to delete this route.');
    } finally {
      setDeletingRouteId(null);
    }
  };

  const isAdmin = role === 'admin';

  return (
    <div className="space-y-6">
      {/* Header & Role Guard */}
      <section className="rounded-xl border border-[#E4DDD0] bg-white p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[#4B8580]">
              FastAPI + MySQL CRUD · Demo reset remains local-only
            </div>
            <h2 className="font-display text-lg font-semibold text-[#343434]">
              Bus &amp; Route Configuration
            </h2>
            <p className="text-xs text-[#6B665E]">
              Add, edit, or remove buses, configure capacities, update passenger counts, and manage
              campus routes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!isAdmin && (
              <button
                type="button"
                onClick={() => setRole('admin')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#4B8580] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#3B6B67]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Switch to Admin Mode to Edit</span>
              </button>
            )}

            {isAdmin && (
              <>
                {confirmReset ? (
                  <div className="inline-flex items-center gap-2 rounded-lg border border-[#EAB5B5] bg-[#FCE8E8] px-3 py-1.5 text-xs">
                    <span className="text-[#A62626] font-medium">
                      Restore local sample view? Database will not change.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setConfirmReset(false);
                      }}
                      className="rounded bg-[#C43B3B] px-2 py-1 text-white font-medium hover:bg-[#A62626]"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded border border-[#D8D0C1] bg-white px-2 py-1 text-[#343434]"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-xs font-medium text-[#4F4B45] hover:bg-[#EFE9DC]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Demo Data</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mt-5 flex items-center justify-between gap-4 border-t border-[#EFE9DC] pt-4 flex-wrap">
          <div className="inline-flex rounded-lg bg-[#EFE9DC] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('buses')}
              className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'buses'
                  ? 'bg-white text-[#343434] shadow-xs'
                  : 'text-[#6B665E] hover:text-[#343434]'
              }`}
            >
              Fleet Buses ({buses.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('routes')}
              className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors ${
                activeTab === 'routes'
                  ? 'bg-white text-[#343434] shadow-xs'
                  : 'text-[#6B665E] hover:text-[#343434]'
              }`}
            >
              Campus Routes ({routes.length})
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={activeTab === 'buses' ? openNewBusForm : openNewRouteForm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4B8580] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#3B6B67] transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>{activeTab === 'buses' ? 'Add Bus' : 'Add Route'}</span>
            </button>
          )}
        </div>
      </section>

      {operationError && (
        <section
          role="alert"
          className="rounded-xl border border-[#EAB5B5] bg-white p-4 flex items-center justify-between gap-3"
        >
          <p className="text-sm text-[#A62626]">{operationError}</p>
          <button
            type="button"
            onClick={() => setOperationError(null)}
            className="rounded-md p-1 text-[#6B665E] hover:bg-[#FAF6EE]"
            aria-label="Dismiss operation error"
          >
            <X className="h-4 w-4" />
          </button>
        </section>
      )}

      {/* Bus Add / Edit Form */}
      {isAdmin && showBusForm && activeTab === 'buses' && (
        <section className="rounded-xl border border-[#4B8580] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#343434]">
              {editingBusId ? 'Edit Bus Details' : 'Add New Campus Bus'}
            </h3>
            <button
              type="button"
              onClick={() => setShowBusForm(false)}
              disabled={isSavingBus}
              className="rounded-md p-1 text-[#6B665E] hover:bg-[#FAF6EE]"
              aria-label="Close bus form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveBus} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Bus Number
                </label>
                <input
                  type="text"
                  value={busNumber}
                  onChange={(e) => setBusNumber(e.target.value)}
                  placeholder="e.g. Bus 13"
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">Route</label>
                <select
                  value={busRouteId}
                  onChange={(e) => setBusRouteId(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm focus:border-[#4B8580] focus:bg-white focus:outline-none"
                >
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Departure Time
                </label>
                <select
                  value={busDeparture}
                  onChange={(e) => setBusDeparture(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm focus:border-[#4B8580] focus:bg-white focus:outline-none"
                >
                  {DEPARTURE_TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Seating Capacity
                </label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={busCapacity}
                  onChange={(e) => setBusCapacity(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Current Passengers
                </label>
                <input
                  type="number"
                  min={0}
                  max={Number(busCapacity) || 100}
                  value={busPassengers}
                  onChange={(e) => setBusPassengers(e.target.value)}
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Driver Name
                </label>
                <input
                  type="text"
                  value={busDriver}
                  onChange={(e) => setBusDriver(e.target.value)}
                  placeholder="Driver full name"
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Vehicle Registration
                </label>
                <input
                  type="text"
                  value={busReg}
                  onChange={(e) => setBusReg(e.target.value)}
                  placeholder="KA-01-F-4833"
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm font-mono focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {busError && (
              <div className="flex items-center gap-2 text-xs text-[#A62626]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{busError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBusForm(false)}
                className="rounded-lg border border-[#DCD4C6] bg-white px-4 py-2 text-xs font-medium text-[#4F4B45] hover:bg-[#FAF6EE]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingBus}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4B8580] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B6B67]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>
                  {isSavingBus ? 'Saving...' : editingBusId ? 'Save Changes' : 'Create Bus'}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Route Add / Edit Form */}
      {isAdmin && showRouteForm && activeTab === 'routes' && (
        <section className="rounded-xl border border-[#4B8580] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-[#343434]">
              {editingRouteId ? 'Edit Route' : 'Add New Campus Route'}
            </h3>
            <button
              type="button"
              onClick={() => setShowRouteForm(false)}
              disabled={isSavingRoute}
              className="rounded-md p-1 text-[#6B665E] hover:bg-[#FAF6EE]"
              aria-label="Close route form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveRoute} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Route Code
                </label>
                <input
                  type="text"
                  value={routeCode}
                  onChange={(e) => setRouteCode(e.target.value)}
                  placeholder="R-06"
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm font-mono focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Route Name
                </label>
                <input
                  type="text"
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="College – Whitefield"
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Destination
                </label>
                <input
                  type="text"
                  value={routeDest}
                  onChange={(e) => setRouteDest(e.target.value)}
                  placeholder="Whitefield ITPL"
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                  Stops (comma-separated)
                </label>
                <input
                  type="text"
                  value={routeStops}
                  onChange={(e) => setRouteStops(e.target.value)}
                  placeholder="College Gate, Hebbal, KR Puram, Whitefield"
                  className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm focus:border-[#4B8580] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                    Distance (km)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    value={routeDistance}
                    onChange={(e) => setRouteDistance(e.target.value)}
                    className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#4B8580] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4F4B45] mb-1">
                    Est. Mins
                  </label>
                  <input
                    type="number"
                    min="5"
                    value={routeMinutes}
                    onChange={(e) => setRouteMinutes(e.target.value)}
                    className="w-full rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-2 text-sm font-mono tabular-nums focus:border-[#4B8580] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {routeError && (
              <div className="flex items-center gap-2 text-xs text-[#A62626]">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{routeError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRouteForm(false)}
                className="rounded-lg border border-[#DCD4C6] bg-white px-4 py-2 text-xs font-medium text-[#4F4B45] hover:bg-[#FAF6EE]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingRoute}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4B8580] px-4 py-2 text-xs font-medium text-white hover:bg-[#3B6B67]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>
                  {isSavingRoute ? 'Saving...' : editingRouteId ? 'Save Route' : 'Create Route'}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Tables */}
      {activeTab === 'buses' ? (
        <section className="rounded-xl border border-[#E4DDD0] bg-white p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E4DDD0] text-xs font-semibold text-[#6B665E]">
                  <th className="py-3 pr-4">Bus</th>
                  <th className="py-3 px-4">Route</th>
                  <th className="py-3 px-4">Departure</th>
                  <th className="py-3 px-4">Driver / Reg</th>
                  <th className="py-3 px-4 text-right">Passengers</th>
                  <th className="py-3 px-4">Status</th>
                  {isAdmin && <th className="py-3 pl-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC]">
                {buses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 7 : 6}
                      className="py-8 px-4 text-center text-sm text-[#6B665E]"
                    >
                      No buses are registered in the backend yet. Use Add Bus to create the first
                      fleet record.
                    </td>
                  </tr>
                ) : buses.map((bus) => {
                  const route = routeMap.get(bus.routeId);
                  const pct = calculateOccupancyPercent(bus.currentPassengers, bus.capacity);
                  const cat = getCrowdCategory(pct);
                  const isDeleting = confirmDeleteBusId === bus.id;

                  return (
                    <tr key={bus.id} className="hover:bg-[#FAF6EE]/70">
                      <td className="py-3 pr-4 font-semibold text-[#343434] whitespace-nowrap">
                        {bus.busNumber}
                      </td>
                      <td className="py-3 px-4 text-[#4F4B45]">
                        {route?.name ?? 'Unassigned'}
                      </td>
                      <td className="py-3 px-4 text-[#4F4B45] tabular-nums">
                        {bus.departureTime}
                      </td>
                      <td className="py-3 px-4 text-xs text-[#6B665E]">
                        <div className="text-[#343434]">{bus.driverName}</div>
                        <div className="font-mono">{bus.vehicleRegistration}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {bus.currentPassengers} / {bus.capacity}
                      </td>
                      <td className="py-3 px-4">
                        <CrowdStatusBadge category={cat} percent={pct} />
                      </td>
                      {isAdmin && (
                        <td className="py-3 pl-4 text-right whitespace-nowrap">
                          {isDeleting ? (
                            <div className="inline-flex max-w-64 flex-col items-end gap-1.5 text-xs">
                              <span className="whitespace-normal text-right text-[#A62626]">
                                Deleting this bus also deletes its associated historical records.
                                Continue?
                              </span>
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteBus(bus.id)}
                                  disabled={deletingBusId === bus.id}
                                  className="rounded bg-[#C43B3B] px-2 py-1 text-white font-medium hover:bg-[#A62626]"
                                >
                                  {deletingBusId === bus.id ? 'Deleting...' : 'Delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteBusId(null)}
                                  disabled={deletingBusId === bus.id}
                                  className="rounded border border-[#DCD4C6] bg-white px-2 py-1 text-[#343434]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditBusForm(bus)}
                                className="rounded-md border border-[#DCD4C6] bg-white p-1.5 text-[#4F4B45] hover:bg-[#FAF6EE]"
                                aria-label={`Edit ${bus.busNumber}`}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBusId(bus.id)}
                                className="rounded-md border border-[#EAB5B5] bg-[#FCE8E8] p-1.5 text-[#A62626] hover:bg-[#F9D5D5]"
                                aria-label={`Delete ${bus.busNumber}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="rounded-xl border border-[#E4DDD0] bg-white p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#E4DDD0] text-xs font-semibold text-[#6B665E]">
                  <th className="py-3 pr-4">Code</th>
                  <th className="py-3 px-4">Route Name</th>
                  <th className="py-3 px-4">Stops</th>
                  <th className="py-3 px-4 text-right">Distance</th>
                  <th className="py-3 px-4 text-right">Assigned Buses</th>
                  {isAdmin && <th className="py-3 pl-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DC]">
                {routes.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isAdmin ? 6 : 5}
                      className="py-8 px-4 text-center text-sm text-[#6B665E]"
                    >
                      No routes are registered in the backend yet. Use Add Route to create the
                      first campus route.
                    </td>
                  </tr>
                ) : routes.map((route) => {
                  const assignedCount = buses.filter((b) => b.routeId === route.id).length;
                  return (
                    <tr key={route.id} className="hover:bg-[#FAF6EE]/70">
                      <td className="py-3 pr-4 font-mono text-xs font-semibold text-[#4B8580]">
                        {route.code}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#343434]">{route.name}</div>
                        <div className="text-xs text-[#6B665E]">
                          {route.origin} → {route.destination}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#5E5A53] max-w-xs">
                        {route.stops.join(' · ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {route.distanceKm} km · {route.estimatedMinutes}m
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                        {assignedCount}
                      </td>
                      {isAdmin && (
                        <td className="py-3 pl-4 text-right">
                          {confirmDeleteRouteId === route.id ? (
                            <div className="inline-flex flex-col items-end gap-1.5 text-xs">
                              <span className="max-w-56 whitespace-normal text-right text-[#A62626]">
                                Confirm deletion of this route. Assigned buses must be removed first.
                              </span>
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteRoute(route.id)}
                                  disabled={deletingRouteId === route.id}
                                  className="rounded bg-[#C43B3B] px-2 py-1 text-white font-medium hover:bg-[#A62626]"
                                >
                                  {deletingRouteId === route.id ? 'Deleting...' : 'Delete'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteRouteId(null)}
                                  disabled={deletingRouteId === route.id}
                                  className="rounded border border-[#DCD4C6] bg-white px-2 py-1 text-[#343434]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditRouteForm(route)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#DCD4C6] bg-white px-2.5 py-1 text-xs font-medium text-[#4F4B45] hover:bg-[#FAF6EE]"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteRouteId(route.id)}
                                disabled={assignedCount > 0}
                                title={
                                  assignedCount > 0
                                    ? 'Reassign or delete assigned buses before deleting this route.'
                                    : `Delete route ${route.code}`
                                }
                                aria-label={`Delete ${route.name}`}
                                className="rounded-md border border-[#EAB5B5] bg-[#FCE8E8] p-1.5 text-[#A62626] hover:bg-[#F9D5D5] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                          {assignedCount > 0 && (
                            <p className="mt-1 text-[11px] text-[#A62626]">
                              Reassign or delete assigned buses first.
                            </p>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
