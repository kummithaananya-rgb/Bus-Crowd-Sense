import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { transportApiClient } from '../services/apiClient';
import {
  BusInfo,
  HistoricalRecord,
  PageId,
  RouteInfo,
  TransportAlert,
  UserRole,
} from '../types/transport';
import { clampPassengerCount, parseTimeToMinutes } from '../utils/crowdUtils';

interface TransportContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  buses: BusInfo[];
  routes: RouteInfo[];
  historicalRecords: HistoricalRecord[];
  alerts: TransportAlert[];
  unreadAlertCount: number;
  selectedRouteFilterForRecommendation: string | null;
  jumpToRecommendation: (routeId: string) => void;
  updatePassengerCount: (busId: string, newCount: number) => void;
  addBus: (bus: Omit<BusInfo, 'id' | 'departureMinutes'>) => void;
  editBus: (busId: string, updates: Partial<Omit<BusInfo, 'id'>>) => void;
  deleteBus: (busId: string) => void;
  addRoute: (route: Omit<RouteInfo, 'id'>) => void;
  editRoute: (routeId: string, updates: Partial<Omit<RouteInfo, 'id'>>) => void;
  markAlertRead: (alertId: string) => void;
  markAllAlertsRead: () => void;
  resetDemoData: () => void;
}

const TransportContext = createContext<TransportContextValue | undefined>(undefined);

export function TransportProvider({ children }: { children: React.ReactNode }) {
  const initialSnapshot = useMemo(() => transportApiClient.loadFleetSnapshot(), []);

  const [role, setRoleState] = useState<UserRole>('student');
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [buses, setBuses] = useState<BusInfo[]>(initialSnapshot.buses);
  const [routes, setRoutes] = useState<RouteInfo[]>(initialSnapshot.routes);
  const [historicalRecords, setHistoricalRecords] = useState<HistoricalRecord[]>(
    initialSnapshot.historicalRecords
  );
  const [readAlertIds, setReadAlertIds] = useState<string[]>(() =>
    transportApiClient.loadReadAlertIds()
  );
  const [selectedRouteFilterForRecommendation, setSelectedRouteFilterForRecommendation] =
    useState<string | null>(null);

  useEffect(() => {
    transportApiClient.saveBuses(buses);
  }, [buses]);

  useEffect(() => {
    transportApiClient.saveRoutes(routes);
  }, [routes]);

  useEffect(() => {
    transportApiClient.saveReadAlertIds(readAlertIds);
  }, [readAlertIds]);

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    if (nextRole === 'admin' && activePage === 'dashboard') {
      setActivePage('analytics');
    } else if (
      nextRole === 'student' &&
      (activePage === 'analytics' || activePage === 'management')
    ) {
      setActivePage('dashboard');
    }
  }, [activePage]);

  const jumpToRecommendation = useCallback((routeId: string) => {
    setSelectedRouteFilterForRecommendation(routeId);
    setActivePage('recommendation');
  }, []);

  const updatePassengerCount = useCallback((busId: string, newCount: number) => {
    setBuses((prev) =>
      prev.map((bus) => {
        if (bus.id !== busId) return bus;
        return {
          ...bus,
          currentPassengers: clampPassengerCount(newCount, bus.capacity),
        };
      })
    );
  }, []);

  const addBus = useCallback((busInput: Omit<BusInfo, 'id' | 'departureMinutes'>) => {
    const newId = `bus-${Date.now().toString(36)}`;
    const capacity = Math.max(10, Math.round(busInput.capacity));
    const currentPassengers = clampPassengerCount(busInput.currentPassengers, capacity);
    const newBus: BusInfo = {
      ...busInput,
      id: newId,
      capacity,
      currentPassengers,
      departureMinutes: parseTimeToMinutes(busInput.departureTime),
    };
    setBuses((prev) => [...prev, newBus]);
  }, []);

  const editBus = useCallback((busId: string, updates: Partial<Omit<BusInfo, 'id'>>) => {
    setBuses((prev) =>
      prev.map((bus) => {
        if (bus.id !== busId) return bus;
        const nextCapacity =
          updates.capacity !== undefined
            ? Math.max(10, Math.round(updates.capacity))
            : bus.capacity;
        const rawCount =
          updates.currentPassengers !== undefined
            ? updates.currentPassengers
            : bus.currentPassengers;
        const nextDepartureTime = updates.departureTime ?? bus.departureTime;
        return {
          ...bus,
          ...updates,
          capacity: nextCapacity,
          currentPassengers: clampPassengerCount(rawCount, nextCapacity),
          departureTime: nextDepartureTime,
          departureMinutes: parseTimeToMinutes(nextDepartureTime),
        };
      })
    );
  }, []);

  const deleteBus = useCallback((busId: string) => {
    setBuses((prev) => prev.filter((b) => b.id !== busId));
  }, []);

  const addRoute = useCallback((routeInput: Omit<RouteInfo, 'id'>) => {
    const newRoute: RouteInfo = {
      ...routeInput,
      id: `route-${Date.now().toString(36)}`,
    };
    setRoutes((prev) => [...prev, newRoute]);
  }, []);

  const editRoute = useCallback((routeId: string, updates: Partial<Omit<RouteInfo, 'id'>>) => {
    setRoutes((prev) =>
      prev.map((route) => (route.id === routeId ? { ...route, ...updates } : route))
    );
  }, []);

  const alerts = useMemo(
    () => transportApiClient.deriveFleetAlerts(buses, routes, readAlertIds),
    [buses, routes, readAlertIds]
  );

  const unreadAlertCount = useMemo(
    () => alerts.filter((a) => !a.read).length,
    [alerts]
  );

  const markAlertRead = useCallback((alertId: string) => {
    setReadAlertIds((prev) => (prev.includes(alertId) ? prev : [...prev, alertId]));
  }, []);

  const markAllAlertsRead = useCallback(() => {
    setReadAlertIds((prev) => {
      const merged = new Set(prev);
      alerts.forEach((a) => merged.add(a.id));
      return Array.from(merged);
    });
  }, [alerts]);

  const resetDemoData = useCallback(() => {
    const fresh = transportApiClient.resetDemoStorage();
    setBuses(fresh.buses);
    setRoutes(fresh.routes);
    setHistoricalRecords(fresh.historicalRecords);
    setReadAlertIds([]);
  }, []);

  const value: TransportContextValue = {
    role,
    setRole,
    activePage,
    setActivePage,
    buses,
    routes,
    historicalRecords,
    alerts,
    unreadAlertCount,
    selectedRouteFilterForRecommendation,
    jumpToRecommendation,
    updatePassengerCount,
    addBus,
    editBus,
    deleteBus,
    addRoute,
    editRoute,
    markAlertRead,
    markAllAlertsRead,
    resetDemoData,
  };

  return <TransportContext.Provider value={value}>{children}</TransportContext.Provider>;
}

export function useTransport(): TransportContextValue {
  const ctx = useContext(TransportContext);
  if (!ctx) {
    throw new Error('useTransport must be used within a TransportProvider');
  }
  return ctx;
}
