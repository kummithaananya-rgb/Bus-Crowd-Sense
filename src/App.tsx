import { AnimatePresence, motion } from 'motion/react';
import { AppShell } from './components/AppShell';
import { TransportProvider, useTransport } from './context/TransportContext';
import { AdminAnalyticsPage } from './pages/AdminAnalyticsPage';
import { AlertsPage } from './pages/AlertsPage';
import { BusMonitorPage } from './pages/BusMonitorPage';
import { CrowdPredictionPage } from './pages/CrowdPredictionPage';
import { ManagementPage } from './pages/ManagementPage';
import { SmartRecommendationPage } from './pages/SmartRecommendationPage';
import { StudentDashboard } from './pages/StudentDashboard';

function PageRouter() {
  const { activePage } = useTransport();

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
        return <AdminAnalyticsPage />;
      case 'management':
        return <ManagementPage />;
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
