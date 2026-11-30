import React, { useEffect, useMemo, useState } from 'react';
import { Menu, Sparkles } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { subscribeCollection } from './services/crmService';
import Sidebar, { NAV_ITEMS } from './components/Sidebar';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import LeadsPage from './pages/LeadsPage';
import CustomersPage from './pages/CustomersPage';
import DealsPage from './pages/DealsPage';
import ActivitiesPage from './pages/ActivitiesPage';
import TicketsPage from './pages/TicketsPage';
import ReportsPage from './pages/ReportsPage';
import AdminPage from './pages/AdminPage';

function CRMWorkspace() {
  const { user, loading } = useAuth();

  const [activeTab, setActiveTab] = useState(() => {
    const hash = window.location.hash.replace('#', '');
    return hash || 'dashboard';
  });
  const [mobileOpen, setMobileOpen] = useState(false);

  const [users, setUsers] = useState([]);
  const [leads, setLeads] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [deals, setDeals] = useState([]);
  const [activities, setActivities] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  // Sync URL hash for zero-404 navigation on GitHub Pages
  const handleSelectTab = (tabId) => {
    setActiveTab(tabId);
    window.location.hash = tabId;
  };

  useEffect(() => {
    if (!user) return undefined;
    const unsubs = [
      subscribeCollection('users', setUsers),
      subscribeCollection('leads', setLeads),
      subscribeCollection('customers', setCustomers),
      subscribeCollection('deals', setDeals),
      subscribeCollection('activities', setActivities),
      subscribeCollection('tickets', setTickets),
      subscribeCollection('auditLogs', setAuditLogs),
    ];
    return () => unsubs.forEach((u) => typeof u === 'function' && u());
  }, [user]);

  // Guard RBAC route access if role switches
  useEffect(() => {
    if (!user) return;
    const allowed = NAV_ITEMS.filter((i) => i.roles.includes(user.role)).map((i) => i.id);
    if (!allowed.includes(activeTab)) {
      handleSelectTab('dashboard');
    }
  }, [user, activeTab]);

  const counts = useMemo(
    () => ({
      activeLeads: leads.filter((l) => l.status !== 'Converted' && l.status !== 'Disqualified').length,
      openDeals: deals.filter(
        (d) => d.pipelineStage !== 'Closed Won' && d.pipelineStage !== 'Closed Lost'
      ).length,
      openTickets: tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress').length,
    }),
    [leads, deals, tickets]
  );

  if (loading) {
    return (
      <div className="splash-loader">
        <div className="loader-spinner" />
        <p>Initializing PulseCRM Workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        counts={counts}
      />

      <div className="main-area">
        <header className="mobile-topbar">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="mobile-brand">
            <Sparkles size={16} />
            <span>PulseCRM</span>
          </div>
          <span className="badge badge-neutral">{user.role.split(' ')[0]}</span>
        </header>

        <main className="main-content">
          {activeTab === 'dashboard' && (
            <DashboardPage
              leads={leads}
              customers={customers}
              deals={deals}
              activities={activities}
              tickets={tickets}
              onNavigate={handleSelectTab}
            />
          )}
          {activeTab === 'leads' && (
            <LeadsPage leads={leads} customers={customers} users={users} />
          )}
          {activeTab === 'customers' && (
            <CustomersPage
              customers={customers}
              deals={deals}
              activities={activities}
              tickets={tickets}
            />
          )}
          {activeTab === 'deals' && (
            <DealsPage deals={deals} customers={customers} users={users} />
          )}
          {activeTab === 'activities' && (
            <ActivitiesPage activities={activities} customers={customers} deals={deals} />
          )}
          {activeTab === 'tickets' && (
            <TicketsPage tickets={tickets} customers={customers} users={users} />
          )}
          {activeTab === 'reports' && (
            <ReportsPage leads={leads} deals={deals} tickets={tickets} />
          )}
          {activeTab === 'admin' && (
            <AdminPage users={users} auditLogs={auditLogs} />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <CRMWorkspace />
      </AuthProvider>
    </ToastProvider>
  );
}
