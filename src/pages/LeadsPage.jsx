import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  RefreshCw,
  Edit3,
  Trash2,
  ArrowRightCircle,
  Filter,
} from 'lucide-react';
import Modal from '../components/Modal';
import { LEAD_SOURCES, LEAD_STATUSES } from '../data/seedData';
import { createRecord, updateRecord, deleteRecord, logAudit } from '../services/crmService';
import { isValidEmail, isValidPhone, formatDate } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMPTY_LEAD = {
  leadName: '',
  companyName: '',
  email: '',
  phone: '',
  source: 'Website',
  status: 'New',
  assignedRep: '',
};

export default function LeadsPage({ leads, customers, users }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sourceFilter, setSourceFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_LEAD);
  const [formError, setFormError] = useState('');

  // Convert Lead Modal state
  const [convertTarget, setConvertTarget] = useState(null);
  const [dealValue, setDealValue] = useState('250000');
  const [industry, setIndustry] = useState('Information Technology');

  const repOptions = useMemo(() => {
    const names = users
      .filter((u) => u.role === 'Sales Representative' || u.role === 'Administrator')
      .map((u) => u.fullName);
    if (user?.fullName && !names.includes(user.fullName)) names.unshift(user.fullName);
    return names.length ? names : ['Priyosmit Polley'];
  }, [users, user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (statusFilter !== 'All' && l.status !== statusFilter) return false;
      if (sourceFilter !== 'All' && l.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        l.leadName?.toLowerCase().includes(q) ||
        l.companyName?.toLowerCase().includes(q) ||
        l.email?.toLowerCase().includes(q) ||
        l.assignedRep?.toLowerCase().includes(q)
      );
    });
  }, [leads, search, statusFilter, sourceFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_LEAD, assignedRep: user?.fullName || repOptions[0] });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (lead) => {
    setEditingId(lead.id);
    setForm({
      leadName: lead.leadName || '',
      companyName: lead.companyName || '',
      email: lead.email || '',
      phone: lead.phone || '',
      source: lead.source || 'Website',
      status: lead.status || 'New',
      assignedRep: lead.assignedRep || repOptions[0],
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.leadName.trim() || !form.companyName.trim() || !form.email.trim()) {
      setFormError('Missing Mandatory Fields — Lead Name, Company Name, and Email are required.');
      return;
    }
    if (!isValidEmail(form.email)) {
      setFormError('Invalid Contact Details — please provide a valid email address.');
      return;
    }
    if (form.phone && !isValidPhone(form.phone)) {
      setFormError('Invalid Contact Details — phone number must have at least 10 digits.');
      return;
    }
    const dup = leads.find(
      (l) => l.email?.toLowerCase() === form.email.trim().toLowerCase() && l.id !== editingId
    );
    if (dup) {
      setFormError('Duplicate Lead Entry — a lead with this email already exists.');
      return;
    }

    try {
      if (editingId) {
        await updateRecord('leads', editingId, form);
        await logAudit(`Updated Lead "${form.leadName}" (${form.status})`, 'Lead', user?.fullName);
        showToast('Lead updated successfully.', 'success');
      } else {
        await createRecord('leads', form);
        await logAudit(`Created new Lead "${form.leadName}" from ${form.source}`, 'Lead', user?.fullName);
        showToast('New lead captured successfully!', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Failed to save lead.');
    }
  };

  const handleDelete = async (lead) => {
    if (!window.confirm(`Delete lead "${lead.leadName}"?`)) return;
    await deleteRecord('leads', lead.id);
    await logAudit(`Deleted Lead "${lead.leadName}"`, 'Lead', user?.fullName);
    showToast('Lead removed.', 'info');
  };

  const handleConvertConfirm = async (e) => {
    e.preventDefault();
    if (!convertTarget) return;
    const numericValue = Number(dealValue);
    if (Number.isNaN(numericValue) || numericValue <= 0) {
      showToast('Please enter a valid positive estimated deal value.', 'error');
      return;
    }

    try {
      // Avoid duplicate customer if email already exists
      let existingCust = customers.find(
        (c) => c.email?.toLowerCase() === convertTarget.email?.toLowerCase()
      );
      if (!existingCust) {
        existingCust = await createRecord('customers', {
          customerName: convertTarget.leadName,
          companyName: convertTarget.companyName,
          industry,
          email: convertTarget.email,
          phone: convertTarget.phone,
          address: 'To be updated',
          notes: `Converted from ${convertTarget.source} lead.`,
          status: 'Active',
        });
      }

      const closeDate = new Date();
      closeDate.setDate(closeDate.getDate() + 21);

      await createRecord('deals', {
        dealTitle: `${convertTarget.companyName} CRM Opportunity`,
        customerId: existingCust.id,
        customerName: existingCust.companyName,
        estimatedValue: numericValue,
        pipelineStage: 'Qualification',
        expectedCloseDate: closeDate.toISOString().slice(0, 10),
        assignedRep: convertTarget.assignedRep || user?.fullName,
      });

      await updateRecord('leads', convertTarget.id, { status: 'Converted' });
      await logAudit(
        `Converted Lead "${convertTarget.leadName}" into Customer & Deal`,
        'Lead',
        user?.fullName
      );
      showToast(`Lead converted! Customer profile & Deal created.`, 'success');
      setConvertTarget(null);
    } catch (err) {
      showToast(err.message || 'Lead conversion failed.', 'error');
    }
  };

  return (
    <div className="page-container animate-fade-up">
      <div className="page-header">
        <div>
          <h1>Lead Management</h1>
          <p className="page-subtitle">
            Capture incoming prospects, qualify opportunities, and convert leads into customers &amp; deals.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreate}>
          <Plus size={17} />
          <span>Add New Lead</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="toolbar-card">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search by lead name, company, email, or rep..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <Filter size={15} className="muted-icon" />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
            <option value="All">All Sources</option>
            {LEAD_SOURCES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Leads Table */}
      <div className="card table-card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Lead &amp; Company</th>
                <th>Contact</th>
                <th>Source</th>
                <th>Status</th>
                <th>Assigned Rep</th>
                <th>Captured</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-cell">
                    No leads match your current filter. Click &ldquo;Add New Lead&rdquo; to capture one.
                  </td>
                </tr>
              ) : (
                filtered.map((lead) => (
                  <tr key={lead.id}>
                    <td>
                      <div className="cell-primary">{lead.leadName}</div>
                      <div className="cell-secondary">{lead.companyName}</div>
                    </td>
                    <td>
                      <div className="cell-primary">{lead.email}</div>
                      <div className="cell-secondary">{lead.phone || '—'}</div>
                    </td>
                    <td>
                      <span className="badge badge-neutral">{lead.source}</span>
                    </td>
                    <td>
                      <span className={`badge badge-lead-${lead.status?.toLowerCase()}`}>
                        {lead.status}
                      </span>
                    </td>
                    <td>{lead.assignedRep || 'Unassigned'}</td>
                    <td>{formatDate(lead.createdAt)}</td>
                    <td className="text-right">
                      <div className="action-row">
                        {lead.status !== 'Converted' && lead.status !== 'Disqualified' && (
                          <button
                            type="button"
                            className="btn-chip-success"
                            title="Convert Lead to Customer & Deal"
                            onClick={() => {
                              setConvertTarget(lead);
                              setDealValue('250000');
                            }}
                          >
                            <ArrowRightCircle size={14} />
                            <span>Convert</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-btn"
                          title="Edit Lead"
                          onClick={() => openEdit(lead)}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Delete Lead"
                          onClick={() => handleDelete(lead)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Lead Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Lead Record' : 'Capture New Lead'}
        subtitle="Validated against duplicate emails and required contact fields (SRS 3.2.2)"
      >
        {formError && <div className="form-alert-error">{formError}</div>}
        <form onSubmit={handleSave} className="modal-form">
          <div className="form-grid-2">
            <div className="field-group">
              <label>Lead Name *</label>
              <input
                type="text"
                value={form.leadName}
                onChange={(e) => setForm({ ...form, leadName: e.target.value })}
                placeholder="e.g., Arjun Mehta"
                required
              />
            </div>
            <div className="field-group">
              <label>Company Name *</label>
              <input
                type="text"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="e.g., NexaCloud Solutions"
                required
              />
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field-group">
              <label>Email Address *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="arjun@company.com"
                required
              />
            </div>
            <div className="field-group">
              <label>Phone Number</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98301 44210"
              />
            </div>
          </div>
          <div className="form-grid-3">
            <div className="field-group">
              <label>Lead Source</label>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
                {LEAD_SOURCES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label>Lead Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label>Assigned Rep</label>
              <select
                value={form.assignedRep}
                onChange={(e) => setForm({ ...form, assignedRep: e.target.value })}
              >
                {repOptions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingId ? 'Save Changes' : 'Create Lead'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Convert Lead Modal */}
      <Modal
        isOpen={Boolean(convertTarget)}
        onClose={() => setConvertTarget(null)}
        title="Convert Lead to Customer & Deal"
        subtitle={
          convertTarget
            ? `Creates a Customer Account for ${convertTarget.companyName} and opens an initial Sales Deal.`
            : ''
        }
        width={480}
      >
        <form onSubmit={handleConvertConfirm} className="modal-form">
          <div className="field-group">
            <label>Industry Category</label>
            <select value={industry} onChange={(e) => setIndustry(e.target.value)}>
              <option>Information Technology</option>
              <option>FinTech &amp; Banking</option>
              <option>Healthcare</option>
              <option>E-Commerce</option>
              <option>Manufacturing</option>
              <option>EdTech</option>
              <option>Logistics</option>
            </select>
          </div>
          <div className="field-group">
            <label>Initial Estimated Deal Value (INR) *</label>
            <input
              type="number"
              min="1000"
              step="1000"
              value={dealValue}
              onChange={(e) => setDealValue(e.target.value)}
              required
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={() => setConvertTarget(null)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              <RefreshCw size={15} />
              <span>Convert Now</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
