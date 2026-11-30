import React from 'react';
import {
  LayoutDashboard,
  UserPlus,
  Building2,
  Briefcase,
  CalendarClock,
  LifeBuoy,
  BarChart3,
  ShieldCheck,
  LogOut,
  X,
  Sparkles,
  Cloud,
  Laptop,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const NAV_ITEMS = [
  {
    id: 'dashboard',
    label: 'KPI Dashboard',
    icon: LayoutDashboard,
    roles: ['Administrator', 'Sales Representative', 'Support Agent'],
  },
  {
    id: 'leads',
    label: 'Lead Management',
    icon: UserPlus,
    roles: ['Administrator', 'Sales Representative'],
  },
  {
    id: 'customers',
    label: 'Customers & Accounts',
    icon: Building2,
    roles: ['Administrator', 'Sales Representative', 'Support Agent'],
  },
  {
    id: 'deals',
    label: 'Sales Pipeline',
    icon: Briefcase,
    roles: ['Administrator', 'Sales Representative'],
  },
  {
    id: 'activities',
    label: 'Activities & Tasks',
    icon: CalendarClock,
    roles: ['Administrator', 'Sales Representative', 'Support Agent'],
  },
  {
    id: 'tickets',
    label: 'Support Tickets',
    icon: LifeBuoy,
    roles: ['Administrator', 'Support Agent'],
  },
  {
    id: 'reports',
    label: 'Analytics & Reports',
    icon: BarChart3,
    roles: ['Administrator', 'Sales Representative'],
  },
  {
    id: 'admin',
    label: 'Roles & Audit Logs',
    icon: ShieldCheck,
    roles: ['Administrator'],
  },
];

export default function Sidebar({ activeTab, onSelectTab, mobileOpen, onCloseMobile, counts }) {
  const { user, logout, isFirebaseConfigured } = useAuth();
  const allowedItems = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  const getBadge = (id) => {
    if (!counts) return null;
    if (id === 'leads' && counts.activeLeads > 0) return counts.activeLeads;
    if (id === 'deals' && counts.openDeals > 0) return counts.openDeals;
    if (id === 'tickets' && counts.openTickets > 0) return counts.openTickets;
    return null;
  };

  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      {mobileOpen && <div className="sidebar-overlay" onClick={onCloseMobile} />}
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo">
            <Sparkles size={20} />
          </div>
          <div className="brand-text">
            <span className="brand-title">PulseCRM</span>
            <span className="brand-sub">Enterprise Suite v1.0</span>
          </div>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={onCloseMobile}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <div className={`mode-pill ${isFirebaseConfigured ? 'mode-live' : 'mode-demo'}`}>
          {isFirebaseConfigured ? <Cloud size={14} /> : <Laptop size={14} />}
          <span>{isFirebaseConfigured ? 'Firebase Cloud Live' : 'Local Demo Mode'}</span>
          <span className="pulse-dot" />
        </div>

        <nav className="sidebar-nav" aria-label="Primary CRM Navigation">
          <p className="nav-section-label">WORKSPACE</p>
          {allowedItems.map((item) => {
            const Icon = item.icon;
            const badge = getBadge(item.id);
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
              >
                <Icon size={18} />
                <span className="nav-label">{item.label}</span>
                {badge !== null && <span className="nav-badge">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card">
            {user?.photoURL ? (
              <img src={user.photoURL} alt={user.fullName} className="user-avatar-img" />
            ) : (
              <div className="user-avatar">{initials}</div>
            )}
            <div className="user-meta">
              <div className="user-name">{user?.fullName}</div>
              <div className="user-role">{user?.role}</div>
            </div>
          </div>
          <button type="button" className="logout-btn" onClick={logout}>
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
