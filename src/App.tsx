import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppShell } from './components/AppShell';
import {
  isAdminOnlyPage,
  TransportProvider,
  useTransport,
} from './context/TransportContext';
import { AdminAnalyticsPage } from './pages/AdminAnalyticsPage';
import { AlertsPage } from './pages/AlertsPage';
import { BusMonitorPage } from './pages/BusMonitorPage';
import { CrowdPredictionPage } from './pages/CrowdPredictionPage';
import { ManagementPage } from './pages/ManagementPage';
import { SmartRecommendationPage } from './pages/SmartRecommendationPage';
import { StudentDashboard } from './pages/StudentDashboard';

function PageRouter() {
  const {
    role,
    activePage,
    setActivePage,
    isLoadingFleet,
    fleetLoadError,
    reloadFleet,
  } = useTransport();

  useEffect(() => {
    if (role === 'student' && isAdminOnlyPage(activePage)) {
      setActivePage('dashboard');
    }
  }, [role, activePage, setActivePage]);

  if (isLoadingFleet) {
    return (
      <div
        role="status"
        className="rounded-xl border border-[#E4DDD0] bg-white p-6 text-sm text-[#5E5A53]"
      >
        Loading routes, buses, and historical records from the backend...
      </div>
    );
  }

  if (fleetLoadError) {
    return (
      <section
        role="alert"
        className="rounded-xl border border-[#EAB5B5] bg-white p-6 space-y-3"
      >
        <h2 className="font-display text-base font-semibold text-[#A62626]">
          Could not load transport data
        </h2>
        <p className="text-sm text-[#5E5A53]">{fleetLoadError}</p>
        <button
          type="button"
          onClick={() => void reloadFleet()}
          className="rounded-lg bg-[#4B8580] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#3B6B67]"
        >
          Retry
        </button>
      </section>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <StudentDashboard />;
      case 'monitor':
        return <BusMonitorPage />;
      case 'prediction':
        return <CrowdPredictionPage />;
      case 'recommendation':
        return <SmartRecommendationPage />;
      case 'analytics':
        return role === 'admin' ? <AdminAnalyticsPage /> : <StudentDashboard />;
      case 'management':
        return role === 'admin' ? <ManagementPage /> : <StudentDashboard />;
      case 'alerts':
        return <AlertsPage />;
      default:
        return <StudentDashboard />;
    }
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={activePage}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      >
        {renderPage()}
      </motion.div>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <TransportProvider>
      <AppShell>
        <PageRouter />
      </AppShell>
    </TransportProvider>
  );
}
