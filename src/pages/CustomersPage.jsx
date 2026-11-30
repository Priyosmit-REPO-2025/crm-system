import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Archive,
  RotateCcw,
  Eye,
  X,
  Mail,
  Phone,
  MapPin,
  Briefcase,
  CalendarClock,
  LifeBuoy,
} from 'lucide-react';
import Modal from '../components/Modal';
import { INDUSTRIES } from '../data/seedData';
import { createRecord, updateRecord, logAudit } from '../services/crmService';
import { formatCurrency, formatDate, isValidEmail, isValidPhone } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMPTY_CUST = {
  customerName: '',
  companyName: '',
  industry: 'Information Technology',
  email: '',
  phone: '',
  address: '',
  notes: '',
  status: 'Active',
};

export default function CustomersPage({ customers, deals, activities, tickets }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('All');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_CUST);
  const [formError, setFormError] = useState('');

  // Slide-over 360-degree Customer Profile drawer
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      const isArch = c.status === 'Archived';
      if (!showArchived && isArch) return false;
      if (industryFilter !== 'All' && c.industry !== industryFilter) return false;
      if (!q) return true;
      return (
        c.customerName?.toLowerCase().includes(q) ||
        c.companyName?.toLowerCase().includes(q) ||
        c.email?.toLowerCase().includes(q) ||
        c.industry?.toLowerCase().includes(q)
      );
    });
  }, [customers, search, industryFilter, showArchived]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_CUST);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditingId(c.id);
    setForm({
      customerName: c.customerName || '',
      companyName: c.companyName || '',
      industry: c.industry || 'Information Technology',
      email: c.email || '',
      phone: c.phone || '',
      address: c.address || '',
      notes: c.notes || '',
      status: c.status || 'Active',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.customerName.trim() || !form.companyName.trim() || !form.email.trim()) {
      setFormError('Missing Required Details — Name, Company, and Email are required.');
      return;
    }
    if (!isValidEmail(form.email)) {
      setFormError('Invalid Email Format.');
      return;
    }
    if (form.phone && !isValidPhone(form.phone)) {
      setFormError('Invalid Phone Format — enter at least 10 digits.');
      return;
    }
    const dup = customers.find(
      (c) => c.email?.toLowerCase() === form.email.trim().toLowerCase() && c.id !== editingId
    );
    if (dup) {
      setFormError('Duplicate Customer Email — an account with this email already exists.');
      return;
    }

    try {
      if (editingId) {
        await updateRecord('customers', editingId, form);
        await logAudit(`Updated Customer "${form.companyName}"`, 'Customer', user?.fullName);
        showToast('Customer profile updated.', 'success');
      } else {
        await createRecord('customers', form);
        await logAudit(`Created Customer Account "${form.companyName}"`, 'Customer', user?.fullName);
        showToast('Customer account created!', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Could not save customer.');
    }
  };

  const toggleArchive = async (c) => {
    const nextStatus = c.status === 'Archived' ? 'Active' : 'Archived';
    await updateRecord('customers', c.id, { status: nextStatus });
    await logAudit(`${nextStatus === 'Archived' ? 'Archived' : 'Restored'} Customer "${c.companyName}"`, 'Customer', user?.fullName);
    showToast(`Customer ${nextStatus === 'Archived' ? 'archived' : 'restored'}.`, 'info');
  };

  const drawerDeals = selectedCustomer
    ? deals.filter((d) => d.customerId === selectedCustomer.id)
    : [];
  const drawerActivities = selectedCustomer
    ? activities.filter((a) => a.customerId === selectedCustomer.id)
    : [];
  const drawerTickets = selectedCustomer
    ? tickets.filter((t) => t.customerId === selectedCustomer.id)
    : [];

  return (
    <div className="page-container animate-fade-up">
      <div className="page-header">
        <div>
          <h1>Customers &amp; Accounts</h1>
          <p className="page-subtitle">
            Centralized client directory with 360° profile view of linked deals, tickets, and interaction history.
          </p>
        </div>
        {user?.role !== 'Support Agent' && (
          <button type="button" className="btn-primary" onClick={openCreate}>
            <Plus size={17} />
            <span>Add Customer</span>
          </button>
        )}
      </div>

      <div className="toolbar-card">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search customer, company, email, or industry..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <select value={industryFilter} onChange={(e) => setIndustryFilter(e.target.value)}>
            <option value="All">All Industries</option>
            {INDUSTRIES.map((ind) => (
              <option key={ind} value={ind}>{ind}</option>
            ))}
          </select>
          <label className="checkbox-pill">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
            />
            <span>Show Archived</span>
          </label>
        </div>
      </div>

      <div className="customer-grid">
        {filtered.length === 0 ? (
          <div className="card empty-cell">No matching customer accounts found.</div>
        ) : (
          filtered.map((c) => {
            const cDeals = deals.filter((d) => d.customerId === c.id);
            const totalVal = cDeals.reduce((s, d) => s + (Number(d.estimatedValue) || 0), 0);
            const cTickets = tickets.filter((t) => t.customerId === c.id && t.status !== 'Closed');
            return (
              <div
                key={c.id}
                className={`customer-card ${c.status === 'Archived' ? 'is-archived' : ''}`}
              >
                <div className="customer-card-top">
                  <div>
                    <h3>{c.companyName}</h3>
                    <p className="customer-person">{c.customerName}</p>
                  </div>
                  <span className="badge badge-neutral">{c.industry}</span>
                </div>

                <div className="customer-contact-rows">
                  <div><Mail size={14} /> <span>{c.email}</span></div>
                  <div><Phone size={14} /> <span>{c.phone || '—'}</span></div>
                  <div><MapPin size={14} /> <span>{c.address || '—'}</span></div>
                </div>

                <div className="customer-stats-strip">
                  <div>
                    <small>Deals ({cDeals.length})</small>
                    <strong>{formatCurrency(totalVal)}</strong>
                  </div>
                  <div>
                    <small>Active Tickets</small>
                    <strong>{cTickets.length}</strong>
                  </div>
                  <div>
                    <small>Status</small>
                    <span className={`badge badge-status-${c.status?.toLowerCase()}`}>{c.status}</span>
                  </div>
                </div>

                <div className="customer-card-actions">
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => setSelectedCustomer(c)}
                  >
                    <Eye size={14} />
                    <span>360° Timeline</span>
                  </button>
                  {user?.role !== 'Support Agent' && (
                    <div className="action-row">
                      <button type="button" className="icon-btn" onClick={() => openEdit(c)} title="Edit">
                        <Edit3 size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => toggleArchive(c)}
                        title={c.status === 'Archived' ? 'Restore' : 'Archive'}
                      >
                        {c.status === 'Archived' ? <RotateCcw size={15} /> : <Archive size={15} />}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Slide-Over Customer 360 Drawer */}
      {selectedCustomer && (
        <div className="drawer-backdrop" onClick={() => setSelectedCustomer(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <span className="badge badge-neutral">{selectedCustomer.industry}</span>
                <h2>{selectedCustomer.companyName}</h2>
                <p>{selectedCustomer.customerName} • {selectedCustomer.email}</p>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedCustomer(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="drawer-body">
              {selectedCustomer.notes && (
                <div className="drawer-note-box">
                  <strong>Account Notes:</strong> {selectedCustomer.notes}
                </div>
              )}

              <div className="drawer-section">
                <h4><Briefcase size={16} /> Linked Sales Deals ({drawerDeals.length})</h4>
                {drawerDeals.length === 0 ? (
                  <p className="muted-text">No deals linked yet.</p>
                ) : (
                  drawerDeals.map((d) => (
                    <div key={d.id} className="mini-row-card">
                      <div>
                        <strong>{d.dealTitle}</strong>
                        <small>Close: {formatDate(d.expectedCloseDate)}</small>
                      </div>
                      <div className="text-right">
                        <strong>{formatCurrency(d.estimatedValue)}</strong>
                        <span className="badge badge-neutral">{d.pipelineStage}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="drawer-section">
                <h4><CalendarClock size={16} /> Interaction Timeline ({drawerActivities.length})</h4>
                {drawerActivities.length === 0 ? (
                  <p className="muted-text">No logged interactions yet.</p>
                ) : (
                  drawerActivities.map((a) => (
                    <div key={a.id} className="timeline-item">
                      <div className="timeline-dot" />
                      <div className="timeline-content">
                        <div className="timeline-head">
                          <strong>{a.subject}</strong>
                          <span className="badge badge-neutral">{a.activityType}</span>
                        </div>
                        <p>{a.description}</p>
                        <small>Due {formatDate(a.dueDate)} • Status: {a.status}</small>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="drawer-section">
                <h4><LifeBuoy size={16} /> Support Tickets ({drawerTickets.length})</h4>
                {drawerTickets.length === 0 ? (
                  <p className="muted-text">No support tickets raised.</p>
                ) : (
                  drawerTickets.map((t) => (
                    <div key={t.id} className="mini-row-card">
                      <div>
                        <strong>{t.ticketCode} — {t.subject}</strong>
                        <small>Agent: {t.assignedAgent}</small>
                      </div>
                      <span className={`badge badge-priority-${t.priority?.toLowerCase()}`}>
                        {t.priority} • {t.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Customer Profile' : 'Create Customer Account'}
        subtitle="Centralized profile linked to deals, activities, and support tickets (SRS 3.2.3)"
      >
        {formError && <div className="form-alert-error">{formError}</div>}
        <form onSubmit={handleSave} className="modal-form">
          <div className="form-grid-2">
            <div className="field-group">
              <label>Primary Contact Name *</label>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                required
              />
            </div>
            <div className="field-group">
              <label>Company / Account Name *</label>
              <input
                type="text"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field-group">
              <label>Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
            <div className="field-group">
              <label>Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field-group">
              <label>Industry</label>
              <select value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })}>
                {INDUSTRIES.map((i) => (
                  <option key={i} value={i}>{i}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label>Address / Location</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="City, State"
              />
            </div>
          </div>
          <div className="field-group">
            <label>Account Notes</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Key account context, SLA notes..."
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingId ? 'Save Profile' : 'Create Customer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
