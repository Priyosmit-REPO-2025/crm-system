import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import Modal from '../components/Modal';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '../data/seedData';
import { createRecord, updateRecord, deleteRecord, logAudit } from '../services/crmService';
import { formatDateTime } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMPTY_TICKET = {
  subject: '',
  customerId: '',
  description: '',
  priority: 'Medium',
  assignedAgent: '',
  status: 'Open',
};

const NEXT_TICKET_STATUS = {
  Open: 'In Progress',
  'In Progress': 'Resolved',
  Resolved: 'Closed',
};

export default function TicketsPage({ tickets, customers, users }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_TICKET);
  const [formError, setFormError] = useState('');

  const agentOptions = useMemo(() => {
    const names = users
      .filter((u) => u.role === 'Support Agent' || u.role === 'Administrator')
      .map((u) => u.fullName);
    if (user?.fullName && !names.includes(user.fullName)) names.unshift(user.fullName);
    return names.length ? names : ['Rohan Sen'];
  }, [users, user]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.ticketCode?.toLowerCase().includes(q) ||
        t.subject?.toLowerCase().includes(q) ||
        t.customerName?.toLowerCase().includes(q) ||
        t.assignedAgent?.toLowerCase().includes(q)
      );
    });
  }, [tickets, search, priorityFilter, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_TICKET,
      customerId: customers[0]?.id || '',
      assignedAgent: user?.fullName || agentOptions[0],
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (t) => {
    setEditingId(t.id);
    setForm({
      subject: t.subject || '',
      customerId: t.customerId || '',
      description: t.description || '',
      priority: t.priority || 'Medium',
      assignedAgent: t.assignedAgent || agentOptions[0],
      status: t.status || 'Open',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    const cust = customers.find((c) => c.id === form.customerId);
    if (!cust) {
      setFormError('Invalid Customer Reference — select an existing customer account.');
      return;
    }
    if (!form.subject.trim() || !form.description.trim()) {
      setFormError('Missing Issue Description — both Subject and Description are required.');
      return;
    }

    try {
      if (editingId) {
        await updateRecord('tickets', editingId, {
          ...form,
          customerName: cust.companyName,
        });
        await logAudit(
          `Updated Support Ticket "${form.subject}" (${form.status})`,
          'SupportTicket',
          user?.fullName
        );
        showToast('Support ticket updated.', 'success');
      } else {
        const nextNum = 1001 + tickets.length;
        const ticketCode = `TKT-${nextNum}`;
        await createRecord('tickets', {
          ...form,
          ticketCode,
          customerName: cust.companyName,
        });
        await logAudit(
          `Created Support Ticket ${ticketCode} (${form.priority} Priority) for ${cust.companyName}`,
          'SupportTicket',
          user?.fullName
        );
        showToast(`Ticket ${ticketCode} created successfully!`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Failed to save ticket.');
    }
  };

  const advanceStatus = async (tkt) => {
    const next = NEXT_TICKET_STATUS[tkt.status];
    if (!next) return;
    await updateRecord('tickets', tkt.id, { status: next });
    await logAudit(
      `Updated Support Ticket ${tkt.ticketCode || tkt.id} status to "${next}"`,
      'SupportTicket',
      user?.fullName
    );
    showToast(`${tkt.ticketCode || 'Ticket'} moved to ${next}.`, 'success');
  };

  const handleDelete = async (tkt) => {
    if (!window.confirm(`Delete ticket ${tkt.ticketCode || tkt.subject}?`)) return;
    await deleteRecord('tickets', tkt.id);
    showToast('Ticket deleted.', 'info');
  };

  return (
    <div className="page-container animate-fade-up">
      <div className="page-header">
        <div>
          <h1>Customer Support Tickets</h1>
          <p className="page-subtitle">
            Log customer issues with unique Ticket IDs, assign support agents, and track resolution lifecycles.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreate}>
          <Plus size={17} />
          <span>Create Ticket</span>
        </button>
      </div>

      <div className="toolbar-card">
        <div className="search-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search by Ticket ID, subject, customer, or agent..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
            <option value="All">All Priorities</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Statuses</option>
            {TICKET_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card table-card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ticket ID</th>
                <th>Subject &amp; Description</th>
                <th>Customer</th>
                <th>Priority</th>
                <th>Assigned Agent</th>
                <th>Status</th>
                <th>Created</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty-cell">No support tickets match the selected filters.</td>
                </tr>
              ) : (
                filtered.map((tkt) => (
                  <tr key={tkt.id}>
                    <td>
                      <span className="code-tag">{tkt.ticketCode || 'TKT'}</span>
                    </td>
                    <td>
                      <div className="cell-primary">{tkt.subject}</div>
                      <div className="cell-secondary truncate-cell">{tkt.description}</div>
                    </td>
                    <td>{tkt.customerName}</td>
                    <td>
                      <span className={`badge badge-priority-${tkt.priority?.toLowerCase()}`}>
                        {tkt.priority}
                      </span>
                    </td>
                    <td>{tkt.assignedAgent}</td>
                    <td>
                      <span className={`badge badge-status-${tkt.status?.toLowerCase().replace(/\s+/g, '-')}`}>
                        {tkt.status}
                      </span>
                    </td>
                    <td>{formatDateTime(tkt.createdAt)}</td>
                    <td className="text-right">
                      <div className="action-row">
                        {NEXT_TICKET_STATUS[tkt.status] ? (
                          <button
                            type="button"
                            className="btn-chip-success"
                            onClick={() => advanceStatus(tkt)}
                            title={`Move to ${NEXT_TICKET_STATUS[tkt.status]}`}
                          >
                            <span>{NEXT_TICKET_STATUS[tkt.status]}</span>
                            <ArrowRight size={13} />
                          </button>
                        ) : (
                          <span className="closed-check">
                            <CheckCircle2 size={15} /> Done
                          </span>
                        )}
                        <button type="button" className="icon-btn" onClick={() => openEdit(tkt)}>
                          <Edit3 size={15} />
                        </button>
                        <button type="button" className="icon-btn danger" onClick={() => handleDelete(tkt)}>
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

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Update Support Ticket' : 'Create Customer Support Ticket'}
        subtitle="Generates unique Ticket ID and records lifecycle audit trail (SRS 3.2.6)"
      >
        {formError && <div className="form-alert-error">{formError}</div>}
        <form onSubmit={handleSave} className="modal-form">
          <div className="field-group">
            <label>Ticket Subject *</label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="e.g., Export formatting issue on dashboard"
              required
            />
          </div>
          <div className="form-grid-2">
            <div className="field-group">
              <label>Linked Customer Account *</label>
              <select
                value={form.customerId}
                onChange={(e) => setForm({ ...form, customerId: e.target.value })}
                required
              >
                <option value="">Select Customer...</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.companyName}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label>Assigned Support Agent</label>
              <select
                value={form.assignedAgent}
                onChange={(e) => setForm({ ...form, assignedAgent: e.target.value })}
              >
                {agentOptions.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-grid-2">
            <div className="field-group">
              <label>Priority Level</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
              >
                {TICKET_PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label>Ticket Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {TICKET_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="field-group">
            <label>Issue Description *</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the customer's issue, steps to reproduce, and urgency..."
              required
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingId ? 'Save Ticket' : 'Create Ticket'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
