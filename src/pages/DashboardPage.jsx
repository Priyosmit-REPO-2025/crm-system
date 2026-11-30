import React, { useMemo, useState } from 'react';
import {
  Users,
  TrendingUp,
  Briefcase,
  LifeBuoy,
  ArrowUpRight,
  Database,
  RotateCcw,
  Clock,
  CheckCircle2,
  IndianRupee,
} from 'lucide-react';
import { DEAL_STAGES, LEAD_STATUSES } from '../data/seedData';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  enableDemoData,
  restoreCustomData,
  isDemoDataLoaded,
} from '../services/crmService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function DashboardPage({
  leads,
  customers,
  deals,
  activities,
  tickets,
  onNavigate,
}) {
  const { user, isFirebaseConfigured } = useAuth();
  const { showToast } = useToast();
  const [togglingDemo, setTogglingDemo] = useState(false);

  const demoActive = isDemoDataLoaded(leads, customers, deals, tickets);

  const metrics = useMemo(() => {
    const totalLeads = leads.length;
    const convertedLeads = leads.filter((l) => l.status === 'Converted').length;
    const conversionRate = totalLeads ? Math.round((convertedLeads / totalLeads) * 100) : 0;

    const activePipelineDeals = deals.filter(
      (d) => d.pipelineStage !== 'Closed Won' && d.pipelineStage !== 'Closed Lost'
    );
    const projectedRevenue = activePipelineDeals.reduce(
      (sum, d) => sum + (Number(d.estimatedValue) || 0),
      0
    );
    const wonRevenue = deals
      .filter((d) => d.pipelineStage === 'Closed Won')
      .reduce((sum, d) => sum + (Number(d.estimatedValue) || 0), 0);

    const openTickets = tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress');
    const highPriorityOpen = openTickets.filter((t) => t.priority === 'High').length;
    const activeCustomers = customers.filter((c) => c.status !== 'Archived').length;

    return {
      totalLeads,
      convertedLeads,
      conversionRate,
      projectedRevenue,
      wonRevenue,
      openTicketsCount: openTickets.length,
      highPriorityOpen,
      activeCustomers,
    };
  }, [leads, customers, deals, tickets]);

  const stageBreakdown = useMemo(() => {
    const rows = DEAL_STAGES.map((stage) => {
      const matched = deals.filter((d) => d.pipelineStage === stage);
      const total = matched.reduce((s, d) => s + (Number(d.estimatedValue) || 0), 0);
      return { stage, count: matched.length, total };
    });
    const maxVal = Math.max(...rows.map((r) => r.total), 1);
    return rows.map((r) => ({ ...r, pct: Math.round((r.total / maxVal) * 100) }));
  }, [deals]);

  const leadBreakdown = useMemo(() => {
    const total = Math.max(leads.length, 1);
    return LEAD_STATUSES.map((st) => {
      const count = leads.filter((l) => l.status === st).length;
      return { status: st, count, pct: Math.round((count / total) * 100) };
    });
  }, [leads]);

  const upcomingActivities = useMemo(() => {
    return [...activities]
      .filter((a) => a.status !== 'Completed')
      .sort((a, b) => new Date(a.dueDate || 0) - new Date(b.dueDate || 0))
      .slice(0, 5);
  }, [activities]);

  const handleToggleDemo = async () => {
    setTogglingDemo(true);
    try {
      if (demoActive) {
        await restoreCustomData(user?.fullName);
        showToast('Demo data cleared — your custom CRM data has been restored!', 'info');
      } else {
        await enableDemoData(user?.fullName);
        showToast('Demo CRM data loaded! Click again anytime to restore your custom data.', 'success');
      }
    } catch (err) {
      showToast(err.message || 'Could not toggle demo data.', 'error');
    } finally {
      setTogglingDemo(false);
    }
  };

  return (
    <div className="page-container animate-fade-up">
      <div className="page-header">
        <div>
          <h1>Welcome back, {user?.fullName?.split(' ')[0]}</h1>
          <p className="page-subtitle">
            Real-time overview of your sales pipeline, customer lifecycle, and support operations.
          </p>
        </div>
        <div className="header-actions">
          {(user?.role === 'Administrator' || !isFirebaseConfigured) && (
            <button
              type="button"
              className={demoActive ? 'btn-chip-success' : 'btn-secondary'}
              onClick={handleToggleDemo}
              disabled={togglingDemo}
              style={{ padding: '9px 15px', fontSize: '0.87rem' }}
            >
              {demoActive ? <RotateCcw size={16} /> : <Database size={16} />}
              <span>
                {togglingDemo
                  ? demoActive
                    ? 'Restoring My Data...'
                    : 'Loading Demo Data...'
                  : demoActive
                    ? 'Exit Demo & Restore My Data'
                    : 'Load Demo Data'}
              </span>
            </button>
          )}
          {user?.role !== 'Support Agent' && (
            <button type="button" className="btn-primary" onClick={() => onNavigate('reports')}>
              <span>Generate Report</span>
              <ArrowUpRight size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Animated KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card kpi-indigo" onClick={() => user?.role !== 'Support Agent' && onNavigate('leads')}>
          <div className="kpi-top">
            <span className="kpi-label">Total Leads</span>
            <span className="kpi-icon"><Users size={19} /></span>
          </div>
          <div className="kpi-value">{metrics.totalLeads}</div>
          <div className="kpi-meta">
            <span className="pill-positive">{metrics.conversionRate}% conversion rate</span>
            <span>{metrics.convertedLeads} converted</span>
          </div>
        </div>

        <div className="kpi-card kpi-emerald" onClick={() => user?.role !== 'Support Agent' && onNavigate('deals')}>
          <div className="kpi-top">
            <span className="kpi-label">Closed Won Revenue</span>
            <span className="kpi-icon"><IndianRupee size={19} /></span>
          </div>
          <div className="kpi-value">{formatCurrency(metrics.wonRevenue)}</div>
          <div className="kpi-meta">
            <span className="pill-positive">Confirmed sales</span>
            <span>{metrics.activeCustomers} active accounts</span>
          </div>
        </div>

        <div className="kpi-card kpi-sky" onClick={() => user?.role !== 'Support Agent' && onNavigate('deals')}>
          <div className="kpi-top">
            <span className="kpi-label">Projected Pipeline</span>
            <span className="kpi-icon"><TrendingUp size={19} /></span>
          </div>
          <div className="kpi-value">{formatCurrency(metrics.projectedRevenue)}</div>
          <div className="kpi-meta">
            <span className="pill-info">{deals.length} total deals</span>
            <span>Active stages</span>
          </div>
        </div>

        <div className="kpi-card kpi-amber" onClick={() => user?.role !== 'Sales Representative' && onNavigate('tickets')}>
          <div className="kpi-top">
            <span className="kpi-label">Open Support Tickets</span>
            <span className="kpi-icon"><LifeBuoy size={19} /></span>
          </div>
          <div className="kpi-value">{metrics.openTicketsCount}</div>
          <div className="kpi-meta">
            <span className={metrics.highPriorityOpen > 0 ? 'pill-danger' : 'pill-positive'}>
              {metrics.highPriorityOpen} high priority
            </span>
            <span>{tickets.length} total tickets</span>
          </div>
        </div>
      </div>

      {/* Visual Charts Row */}
      <div className="dashboard-grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Sales Pipeline by Stage</h3>
              <p className="card-sub">Live projected and won value distribution</p>
            </div>
            <Briefcase size={18} className="muted-icon" />
          </div>
          <div className="chart-bars">
            {stageBreakdown.map((item) => (
              <div key={item.stage} className="bar-row">
                <div className="bar-meta">
                  <span className="bar-title">
                    {item.stage} <small>({item.count})</small>
                  </span>
                  <span className="bar-amount">{formatCurrency(item.total)}</span>
                </div>
                <div className="bar-track">
                  <div
                    className={`bar-fill stage-${item.stage.toLowerCase().replace(/\s+/g, '-')}`}
                    style={{ width: `${Math.max(item.pct, item.count > 0 ? 8 : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Lead Lifecycle Funnel</h3>
              <p className="card-sub">Current distribution across lead statuses</p>
            </div>
            <Users size={18} className="muted-icon" />
          </div>
          <div className="funnel-list">
            {leadBreakdown.map((item) => (
              <div key={item.status} className="funnel-item">
                <div className="funnel-left">
                  <span className={`status-dot status-${item.status.toLowerCase()}`} />
                  <span>{item.status}</span>
                </div>
                <div className="funnel-bar-wrap">
                  <div className="bar-track thin">
                    <div
                      className={`bar-fill lead-${item.status.toLowerCase()}`}
                      style={{ width: `${Math.max(item.pct, item.count > 0 ? 10 : 0)}%` }}
                    />
                  </div>
                </div>
                <div className="funnel-count">
                  <strong>{item.count}</strong> <small>({item.pct}%)</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Feed Row */}
      <div className="dashboard-grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Upcoming Follow-ups &amp; Activities</h3>
              <p className="card-sub">Pending calls, meetings, and tasks</p>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate('activities')}>
              View All
            </button>
          </div>
          {upcomingActivities.length === 0 ? (
            <div className="empty-mini">
              <CheckCircle2 size={24} />
              <p>All caught up! No pending follow-up tasks.</p>
            </div>
          ) : (
            <div className="feed-list">
              {upcomingActivities.map((act) => (
                <div key={act.id} className="feed-item">
                  <div className="feed-icon">
                    <Clock size={16} />
                  </div>
                  <div className="feed-content">
                    <div className="feed-title">{act.subject}</div>
                    <div className="feed-meta">
                      <span className="badge badge-neutral">{act.activityType}</span>
                      <span>{act.customerName || 'General'}</span>
                      <span>• Due {formatDate(act.dueDate)}</span>
                    </div>
                  </div>
                  <span className={`badge badge-status-${act.status.toLowerCase().replace(/\s+/g, '-')}`}>
                    {act.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Recent Support Tickets</h3>
              <p className="card-sub">Active customer issues requiring attention</p>
            </div>
            {user?.role !== 'Sales Representative' && (
              <button type="button" className="link-btn" onClick={() => onNavigate('tickets')}>
                Manage Tickets
              </button>
            )}
          </div>
          {tickets.length === 0 ? (
            <div className="empty-mini">
              <CheckCircle2 size={24} />
              <p>No support tickets logged yet.</p>
            </div>
          ) : (
            <div className="feed-list">
              {tickets.slice(0, 5).map((tkt) => (
                <div key={tkt.id} className="feed-item">
                  <div className="feed-content">
                    <div className="feed-title">
                      <span className="code-tag">{tkt.ticketCode || 'TKT'}</span> {tkt.subject}
                    </div>
                    <div className="feed-meta">
                      <span>{tkt.customerName || 'Unassigned Account'}</span>
                      <span>• Agent: {tkt.assignedAgent || 'Unassigned'}</span>
                    </div>
                  </div>
                  <div className="feed-badges">
                    <span className={`badge badge-priority-${tkt.priority?.toLowerCase()}`}>
                      {tkt.priority}
                    </span>
                    <span className={`badge badge-status-${tkt.status?.toLowerCase().replace(/\s+/g, '-')}`}>
                      {tkt.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}