import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCheck,
  Compass,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { useTransport } from '../context/TransportContext';
import { AlertKind } from '../types/transport';

export function AlertsPage() {
  const {
    alerts,
    unreadAlertCount,
    markAlertRead,
    markAllAlertsRead,
    routes,
    jumpToRecommendation,
    isLoadingAlerts,
    alertLoadError,
    reloadAlerts,
  } = useTransport();
  const [filterKind, setFilterKind] = useState<'ALL' | 'UNREAD' | AlertKind>('ALL');
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAlertIds, setPendingAlertIds] = useState<string[]>([]);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);

  const handleMarkAlertRead = async (alertId: string) => {
    setActionError(null);
    setPendingAlertIds((previous) => [...previous, alertId]);
    try {
      await markAlertRead(alertId);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to mark this alert as read.'
      );
    } finally {
      setPendingAlertIds((previous) => previous.filter((id) => id !== alertId));
    }
  };

  const handleMarkAllAlertsRead = async () => {
    setActionError(null);
    setIsMarkingAllRead(true);
    try {
      await markAllAlertsRead();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'Unable to mark all alerts as read.'
      );
    } finally {
      setIsMarkingAllRead(false);
    }
  };

  const routeIdByName = useMemo(
    () => new Map(routes.map((r) => [r.name, r.id])),
    [routes]
  );

  const filteredAlerts = useMemo(() => {
    return alerts.filter((alert) => {
      if (filterKind === 'UNREAD') return !alert.read;
      if (filterKind !== 'ALL') return alert.kind === filterKind;
      return true;
    });
  }, [alerts, filterKind]);

  return (
    <div className="space-y-6">
      {/* Honest Demo Notice */}
      <div className="rounded-xl border border-[#DCD4C6] bg-[#FAF6EE] px-5 py-3.5 flex items-start gap-3 text-xs text-[#5E5A53]">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#4B8580]" aria-hidden="true" />
        <div>
          <span className="font-semibold text-[#343434]">In-App Demo Notifications:</span> Alerts
          are derived by the backend from fleet passenger counts. No external SMS or push
          notification service is connected.
        </div>
      </div>

      {/* Filter Header */}
      <section className="rounded-xl border border-[#E4DDD0] bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#343434]">
              Active Fleet Notifications ({alerts.length})
            </h2>
            <p className="text-xs text-[#6B665E]">
              Triggered when a bus reaches High (&gt;75%) or Full (&gt;90%) occupancy, or when a
              less crowded alternative exists on the same route.
            </p>
          </div>

          {unreadAlertCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllAlertsRead()}
              disabled={isMarkingAllRead || pendingAlertIds.length > 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3.5 py-2 text-xs font-medium text-[#343434] hover:bg-[#EFE9DC] whitespace-nowrap shrink-0"
            >
              <CheckCheck className="h-4 w-4 text-[#4B8580]" />
              <span>{isMarkingAllRead ? 'Marking All Read...' : `Mark All Read (${unreadAlertCount})`}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#EFE9DC]">
          {[
            { id: 'ALL', label: `All (${alerts.length})` },
            { id: 'UNREAD', label: `Unread (${unreadAlertCount})` },
            { id: 'FULL_CAPACITY', label: 'Full Capacity' },
            { id: 'HIGH_OCCUPANCY', label: 'High Occupancy' },
            { id: 'ALTERNATIVE_AVAILABLE', label: 'Less Crowded Alternatives' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterKind(tab.id as 'ALL' | 'UNREAD' | AlertKind)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filterKind === tab.id
                  ? 'bg-[#4B8580] text-white'
                  : 'bg-[#FAF6EE] text-[#5E5A53] hover:bg-[#EFE9DC] hover:text-[#343434]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {alertLoadError && (
        <section
          role="alert"
          className="rounded-xl border border-[#EAB5B5] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-[#A62626]">{alertLoadError}</p>
          <button
            type="button"
            onClick={() => void reloadAlerts()}
            className="rounded-lg bg-[#4B8580] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#3B6B67]"
          >
            Retry loading alerts
          </button>
        </section>
      )}

      {actionError && (
        <section
          role="alert"
          className="rounded-xl border border-[#EAB5B5] bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-sm text-[#A62626]">{actionError}</p>
          <button
            type="button"
            onClick={() => {
              setActionError(null);
              void reloadAlerts();
            }}
            className="rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3.5 py-2 text-sm font-medium text-[#343434] hover:bg-[#EFE9DC]"
          >
            Refresh alerts
          </button>
        </section>
      )}

      {/* Alert List */}
      {isLoadingAlerts ? (
        <section
          role="status"
          className="rounded-xl border border-[#E4DDD0] bg-white p-10 text-center text-sm text-[#6B665E]"
        >
          Loading active alerts...
        </section>
      ) : alertLoadError ? null : filteredAlerts.length === 0 ? (
        <section className="rounded-xl border border-dashed border-[#D8D0C1] bg-white p-10 text-center space-y-2">
          <Bell className="h-6 w-6 text-[#7A746A] mx-auto" />
          <div className="text-sm font-semibold text-[#343434]">No matching notifications</div>
          <p className="text-xs text-[#6B665E]">
            All buses under this filter are currently operating within comfortable limits.
          </p>
        </section>
      ) : (
        <section className="space-y-3">
          {filteredAlerts.map((alert) => {
            const Icon =
              alert.severity === 'critical'
                ? ShieldAlert
                : alert.severity === 'warning'
                  ? AlertTriangle
                  : Compass;

            const iconStyle =
              alert.severity === 'critical'
                ? 'bg-[#FCE8E8] text-[#A62626] border-[#EAB5B5]'
                : alert.severity === 'warning'
                  ? 'bg-[#FCECE5] text-[#A64B2A] border-[#E8B8A5]'
                  : 'bg-[#E8F4EE] text-[#1F6A4A] border-[#B9DEC9]';

            const routeId = routeIdByName.get(alert.routeName);

            return (
              <article
                key={alert.id}
                className={`rounded-xl border p-4 transition-colors ${
                  alert.read
                    ? 'border-[#E4DDD0] bg-white/80'
                    : 'border-[#D5CCB8] bg-white'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${iconStyle}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B665E]">
                        <span className="font-medium text-[#343434]">{alert.routeName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{alert.timestamp}</span>
                        {!alert.read && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-[#C66A48]">Unread</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-sm font-bold text-[#343434]">
                        {alert.title}
                      </h3>
                      <p className="text-xs text-[#5E5A53] leading-relaxed">{alert.message}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    {routeId && (
                      <button
                        type="button"
                        onClick={() => jumpToRecommendation(routeId)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#4B8580] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#3B6B67] whitespace-nowrap"
                      >
                        <span>View Alternatives</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {!alert.read && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAlertRead(alert.id)}
                        disabled={pendingAlertIds.includes(alert.id) || isMarkingAllRead}
                        className="rounded-lg border border-[#DCD4C6] bg-[#FAF6EE] px-3 py-1.5 text-xs font-medium text-[#4F4B45] hover:bg-[#EFE9DC] whitespace-nowrap"
                      >
                        {pendingAlertIds.includes(alert.id) ? 'Marking...' : 'Mark Read'}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
