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

interface TransportContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
  activePage: PageId;
  setActivePage: (page: PageId) => void;
  isLoadingFleet: boolean;
  fleetLoadError: string | null;
  reloadFleet: () => Promise<void>;
  isLoadingAlerts: boolean;
  alertLoadError: string | null;
  reloadAlerts: () => Promise<void>;
  buses: BusInfo[];
  routes: RouteInfo[];
  historicalRecords: HistoricalRecord[];
  alerts: TransportAlert[];
  unreadAlertCount: number;
  selectedRouteFilterForRecommendation: string | null;
  jumpToRecommendation: (routeId: string) => void;
  updatePassengerCount: (busId: string, newCount: number) => Promise<void>;
  addBus: (bus: Omit<BusInfo, 'id' | 'departureMinutes'>) => Promise<BusInfo>;
  editBus: (
    busId: string,
    updates: Partial<Omit<BusInfo, 'id' | 'departureMinutes'>>
  ) => Promise<BusInfo>;
  deleteBus: (busId: string) => Promise<void>;
  addRoute: (route: Omit<RouteInfo, 'id'>) => Promise<RouteInfo>;
  editRoute: (
    routeId: string,
    updates: Partial<Omit<RouteInfo, 'id'>>
  ) => Promise<RouteInfo>;
  deleteRoute: (routeId: string) => Promise<void>;
  markAlertRead: (alertId: string) => Promise<void>;
  markAllAlertsRead: () => Promise<void>;
  resetDemoData: () => void;
}

const TransportContext = createContext<TransportContextValue | undefined>(undefined);

export function isAdminOnlyPage(page: PageId): boolean {
  return page === 'analytics' || page === 'management';
}

function sortBuses(buses: BusInfo[]): BusInfo[] {
  return [...buses].sort(
    (first, second) =>
      first.departureMinutes - second.departureMinutes || first.id.localeCompare(second.id)
  );
}

export function TransportProvider({ children }: { children: React.ReactNode }) {
  const [role, setRoleState] = useState<UserRole>('student');
  const [activePage, setActivePageState] = useState<PageId>('dashboard');
  const [buses, setBuses] = useState<BusInfo[]>([]);
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [historicalRecords, setHistoricalRecords] = useState<HistoricalRecord[]>([]);
  const [isLoadingFleet, setIsLoadingFleet] = useState(true);
  const [fleetLoadError, setFleetLoadError] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<TransportAlert[]>([]);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(true);
  const [alertLoadError, setAlertLoadError] = useState<string | null>(null);
  const [selectedRouteFilterForRecommendation, setSelectedRouteFilterForRecommendation] =
    useState<string | null>(null);

  const reloadFleet = useCallback(async () => {
    setIsLoadingFleet(true);
    setFleetLoadError(null);
    try {
      const snapshot = await transportApiClient.loadFleetSnapshot();
      setBuses(snapshot.buses);
      setRoutes(snapshot.routes);
      setHistoricalRecords(snapshot.historicalRecords);
    } catch (error) {
      setFleetLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load CrowdSense transport data.'
      );
    } finally {
      setIsLoadingFleet(false);
    }
  }, []);

  const reloadAlerts = useCallback(async () => {
    setIsLoadingAlerts(true);
    setAlertLoadError(null);
    try {
      setAlerts(await transportApiClient.getAlerts());
    } catch (error) {
      setAlertLoadError(
        error instanceof Error ? error.message : 'Unable to load CrowdSense alerts.'
      );
    } finally {
      setIsLoadingAlerts(false);
    }
  }, []);

  const setActivePage = useCallback(
    (page: PageId) => {
      setActivePageState(role === 'student' && isAdminOnlyPage(page) ? 'dashboard' : page);
    },
    [role]
  );

  useEffect(() => {
    void reloadFleet();
  }, [reloadFleet]);

  useEffect(() => {
    void reloadAlerts();
  }, [reloadAlerts]);

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    if (nextRole === 'admin' && activePage === 'dashboard') {
      setActivePageState('analytics');
    } else if (nextRole === 'student' && isAdminOnlyPage(activePage)) {
      setActivePageState('dashboard');
    }
  }, [activePage]);

  const jumpToRecommendation = useCallback((routeId: string) => {
    setSelectedRouteFilterForRecommendation(routeId);
    setActivePage('recommendation');
  }, []);

  const updatePassengerCount = useCallback(
    async (busId: string, newCount: number) => {
      const updatedBus = await transportApiClient.updatePassengerCount(busId, newCount);
      setBuses((previous) =>
        sortBuses(previous.map((bus) => (bus.id === busId ? updatedBus : bus)))
      );
      void reloadAlerts();
    },
    [reloadAlerts]
  );

  const addBus = useCallback(
    async (busInput: Omit<BusInfo, 'id' | 'departureMinutes'>) => {
      const createdBus = await transportApiClient.createBus(busInput);
      setBuses((previous) => sortBuses([...previous, createdBus]));
      void reloadAlerts();
      return createdBus;
    },
    [reloadAlerts]
  );

  const editBus = useCallback(
    async (
      busId: string,
      updates: Partial<Omit<BusInfo, 'id' | 'departureMinutes'>>
    ) => {
      const updatedBus = await transportApiClient.updateBus(busId, updates);
      setBuses((previous) =>
        sortBuses(previous.map((bus) => (bus.id === busId ? updatedBus : bus)))
      );
      void reloadAlerts();
      return updatedBus;
    },
    [reloadAlerts]
  );

  const deleteBus = useCallback(
    async (busId: string) => {
      await transportApiClient.deleteBus(busId);
      setBuses((previous) => previous.filter((bus) => bus.id !== busId));
      setHistoricalRecords((previous) => previous.filter((record) => record.busId !== busId));
      void reloadAlerts();
    },
    [reloadAlerts]
  );

  const addRoute = useCallback(
    async (routeInput: Omit<RouteInfo, 'id'>) => {
      const createdRoute = await transportApiClient.createRoute(routeInput);
      setRoutes((previous) => [...previous, createdRoute]);
      void reloadAlerts();
      return createdRoute;
    },
    [reloadAlerts]
  );

  const editRoute = useCallback(
    async (routeId: string, updates: Partial<Omit<RouteInfo, 'id'>>) => {
      const updatedRoute = await transportApiClient.updateRoute(routeId, updates);
      setRoutes((previous) =>
        previous.map((route) => (route.id === routeId ? updatedRoute : route))
      );
      void reloadAlerts();
      return updatedRoute;
    },
    [reloadAlerts]
  );

  const deleteRoute = useCallback(
    async (routeId: string) => {
      await transportApiClient.deleteRoute(routeId);
      setRoutes((previous) => previous.filter((route) => route.id !== routeId));
      void reloadAlerts();
    },
    [reloadAlerts]
  );

  const unreadAlertCount = useMemo(
    () => alerts.filter((a) => !a.read).length,
    [alerts]
  );

  const markAlertRead = useCallback(
    async (alertId: string) => {
      try {
        const updatedAlert = await transportApiClient.markAlertRead(alertId);
        setAlerts((previous) =>
          previous.map((alert) => (alert.id === alertId ? updatedAlert : alert))
        );
      } catch (error) {
        await reloadAlerts();
        throw error;
      }
    },
    [reloadAlerts]
  );

  const markAllAlertsRead = useCallback(async () => {
    try {
      setAlerts(await transportApiClient.markAllAlertsRead());
    } catch (error) {
      await reloadAlerts();
      throw error;
    }
  }, [reloadAlerts]);

  const resetDemoData = useCallback(() => {
    const fresh = transportApiClient.resetDemoStorage();
    setBuses(fresh.buses);
    setRoutes(fresh.routes);
    setHistoricalRecords(fresh.historicalRecords);
  }, []);

  const value: TransportContextValue = {
    role,
    setRole,
    activePage,
    setActivePage,
    isLoadingFleet,
    fleetLoadError,
    reloadFleet,
    isLoadingAlerts,
    alertLoadError,
    reloadAlerts,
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
    deleteRoute,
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
