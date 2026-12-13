import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Bus,
  Compass,
  LayoutDashboard,
  Menu,
  Settings2,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { isAdminOnlyPage, useTransport } from '../context/TransportContext';
import { PageId } from '../types/transport';

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'student' | 'admin';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Student Dashboard', icon: LayoutDashboard, group: 'student' },
  { id: 'monitor', label: 'Bus Crowd Monitor', icon: Activity, group: 'student' },
  { id: 'prediction', label: 'Crowd Prediction', icon: TrendingUp, group: 'student' },
  { id: 'recommendation', label: 'Smart Recommender', icon: Compass, group: 'student' },
  { id: 'analytics', label: 'Admin Analytics', icon: BarChart3, group: 'admin' },
  { id: 'management', label: 'Fleet & Routes', icon: Settings2, group: 'admin' },
  { id: 'alerts', label: 'Alerts & Notices', icon: Bell, group: 'admin' },
];

const PAGE_TITLES: Record<PageId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Student Commute Dashboard',
    subtitle: 'Overview of campus buses, route availability, and current occupancy',
  },
  monitor: {
    title: 'Bus Crowd Monitor',
    subtitle: 'Inspect bus occupancy levels and update passenger counts in admin mode',
  },
  prediction: {
    title: 'Crowd Prediction',
    subtitle: 'Heuristic forecast using stored passenger counts and matching historical records',
  },
  recommendation: {
    title: 'Smart Bus Recommendation',
    subtitle: 'Compare compatible buses on your route and pick the least crowded option',
  },
  analytics: {
    title: 'Admin Analytics Dashboard',
    subtitle: 'Fleet utilization, peak travel hours, and route-level crowd trends',
  },
  management: {
    title: 'Bus & Route Management',
    subtitle: 'Configure buses, seating capacities, routes, and passenger loads',
  },
  alerts: {
    title: 'Alerts & Notifications',
    subtitle: 'In-app capacity warnings and less crowded route alternatives',
  },
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { role, setRole, activePage, setActivePage, unreadAlertCount } = useTransport();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const pageMeta = PAGE_TITLES[activePage];
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => role === 'admin' || !isAdminOnlyPage(item.id)
  );
  const studentNavItems = visibleNavItems.filter((item) => item.group === 'student');
  const operationsNavItems = visibleNavItems.filter((item) => item.group === 'admin');

  const handleSelectPage = (page: PageId) => {
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#FCF9F4] border-r border-[#E4DDD0]">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand Header */}
        <div className="flex shrink-0 items-center justify-between px-5 py-5 border-b border-[#E4DDD0]">
          <button
            type="button"
            onClick={() => handleSelectPage(role === 'admin' ? 'analytics' : 'dashboard')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4B8580] rounded-lg"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#4B8580] text-white">
              <Bus className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-base font-bold tracking-tight text-[#343434]">
                CrowdSense
              </div>
              <div className="text-[11px] text-[#6B665E]">Campus Transit System</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden rounded-lg p-2 text-[#6B665E] hover:bg-[#EFE9DC] hover:text-[#343434]"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Role Switch */}
        <div className="shrink-0 px-4 pt-4 pb-2">
          <div className="text-[11px] font-medium text-[#6B665E] mb-1.5 px-1">
            Demonstration View
          </div>
          <div
            className="grid grid-cols-2 gap-1 rounded-lg bg-[#EFE9DC] p-1"
            role="group"
            aria-label="Switch between Student and Admin views"
          >
            <button
              type="button"
              onClick={() => setRole('student')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                role === 'student'
                  ? 'bg-white text-[#343434] shadow-xs'
                  : 'text-[#6B665E] hover:text-[#343434]'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Student</span>
            </button>
            <button
              type="button"
              onClick={() => setRole('admin')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                role === 'admin'
                  ? 'bg-[#4B8580] text-white shadow-xs'
                  : 'text-[#6B665E] hover:text-[#343434]'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Admin</span>
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        <nav
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-5"
          aria-label="Primary Navigation"
        >
          <div>
            <div className="px-3 pb-1.5 text-[11px] font-semibold text-[#7A746A]">
              Student & Prediction
            </div>
            <ul className="space-y-1">
              {studentNavItems.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-left ${
                        active
                          ? 'bg-[#4B8580]/12 text-[#2F5E5A]'
                          : 'text-[#4F4B45] hover:bg-[#EFE9DC]/70 hover:text-[#343434]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#4B8580]' : 'text-[#7A746A]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {operationsNavItems.length > 0 && (
            <div>
              <div className="px-3 pb-1.5 text-[11px] font-semibold text-[#7A746A]">
                {role === 'admin' ? 'Operations & Alerts' : 'Alerts'}
              </div>
              <ul className="space-y-1">
                {operationsNavItems.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectPage(item.id)}
                      className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors text-left ${
                        active
                          ? 'bg-[#4B8580]/12 text-[#2F5E5A]'
                          : 'text-[#4F4B45] hover:bg-[#EFE9DC]/70 hover:text-[#343434]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            active ? 'text-[#4B8580]' : 'text-[#7A746A]'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'alerts' && unreadAlertCount > 0 && (
                        <span className="ml-auto inline-flex min-w-[20px] items-center justify-center rounded-md bg-[#C66A48] px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                          {unreadAlertCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
              </ul>
            </div>
          )}
        </nav>
      </div>

      {/* Honest Academic Demo Notice */}
      <div className="shrink-0 p-4 border-t border-[#E4DDD0]">
        <div className="rounded-lg bg-[#F6F1E8] border border-[#E4DDD0] p-3 text-xs text-[#5E5A53] leading-relaxed">
          <div className="font-semibold text-[#343434] mb-0.5">Backend Data Mode</div>
          Fleet data, alerts, and edits use FastAPI and are stored in the backend. Predictions are
          simulated heuristics, not trained ML; live sensors are not connected.
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F1E8] text-[#343434]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#343434]/35 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-[#FAF6EE]/95 backdrop-blur-xs border-b border-[#E4DDD0]">
          <div className="flex items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 h-16">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-lg border border-[#DED6C7] bg-white p-2 text-[#343434] hover:bg-[#F6F1E8]"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-semibold text-[#343434] truncate">
                  {pageMeta.title}
                </h1>
                <p className="hidden sm:block text-xs text-[#6B665E] truncate">
                  {pageMeta.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleSelectPage('alerts')}
                className="relative inline-flex items-center gap-2 rounded-lg border border-[#DED6C7] bg-white px-3 py-2 text-xs font-medium text-[#343434] hover:bg-[#F6F1E8] transition-colors whitespace-nowrap"
                aria-label={`View ${unreadAlertCount} unread alerts`}
              >
                <Bell className="h-4 w-4 text-[#C66A48]" />
                <span className="hidden sm:inline">Alerts</span>
                {unreadAlertCount > 0 && (
                  <span className="rounded bg-[#C66A48] px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                    {unreadAlertCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSelectPage('recommendation')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#4B8580] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#3B6B67] transition-colors whitespace-nowrap"
              >
                <Compass className="h-4 w-4" />
                <span className="hidden sm:inline">Find Less Crowded Bus</span>
                <span className="sm:hidden">Recommend</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
