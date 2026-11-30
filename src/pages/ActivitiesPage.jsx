import React, { useMemo, useState } from 'react';
import {
  Plus,
  Phone,
  Mail,
  Users,
  CheckSquare,
  CheckCircle2,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import Modal from '../components/Modal';
import { ACTIVITY_TYPES, ACTIVITY_STATUSES } from '../data/seedData';
import { createRecord, updateRecord, deleteRecord, logAudit } from '../services/crmService';
import { formatDate, isOverdue } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMPTY_ACTIVITY = {
  activityType: 'Follow-up Task',
  subject: '',
  description: '',
  customerId: '',
  dealId: '',
  dueDate: '',
  status: 'Scheduled',
};

export default function ActivitiesPage({ activities, customers, deals }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_ACTIVITY);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    return activities.filter((a) => {
      if (typeFilter !== 'All' && a.activityType !== typeFilter) return false;
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      return true;
    });
  }, [activities, typeFilter, statusFilter]);

  const openCreate = () => {
    const today = new Date().toISOString().slice(0, 10);
    setForm({
      ...EMPTY_ACTIVITY,
      customerId: customers[0]?.id || '',
      dueDate: today,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    const cust = customers.find((c) => c.id === form.customerId);
    if (!form.subject.trim() || !form.dueDate) {
      setFormError('Missing Activity Details — Subject and Due Date are required.');
      return;
    }
    if (!cust) {
      setFormError('Unlinked Entity Reference — please link this activity to a Customer.');
      return;
    }

    try {
      await createRecord('activities', {
        ...form,
        customerName: cust.companyName,
        createdBy: user?.fullName,
      });
      await logAudit(
        `Logged ${form.activityType}: "${form.subject}" for ${cust.companyName}`,
        'Activity',
        user?.fullName
      );
      showToast('Activity logged on customer timeline!', 'success');
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Failed to log activity.');
    }
  };

  const markComplete = async (act) => {
    const next = act.status === 'Completed' ? 'Scheduled' : 'Completed';
    await updateRecord('activities', act.id, { status: next });
    await logAudit(`Marked activity "${act.subject}" as ${next}`, 'Activity', user?.fullName);
    showToast(`Activity marked ${next}.`, 'success');
  };

  const handleDelete = async (act) => {
    if (!window.confirm(`Delete activity "${act.subject}"?`)) return;
    await deleteRecord('activities', act.id);
    showToast('Activity removed.', 'info');
  };

  const getTypeIcon = (type) => {
    if (type === 'Call') return <Phone size={16} />;
    if (type === 'Email') return <Mail size={16} />;
    if (type === 'Meeting') return <Users size={16} />;
    return <CheckSquare size={16} />;
  };

  return (
    <div className="page-container animate-fade-up">
      <div className="page-header">
        <div>
          <h1>Interaction Logging &amp; Activity Tracking</h1>
          <p className="page-subtitle">
            Log calls, emails, meetings, and schedule follow-up tasks linked directly to customer accounts.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreate}>
          <Plus size={17} />
          <span>Log Interaction / Task</span>
        </button>
      </div>

      <div className="toolbar-card">
        <div className="filter-pills">
          {['All', ...ACTIVITY_TYPES].map((t) => (
            <button
              key={t}
              type="button"
              className={`pill-btn ${typeFilter === t ? 'active' : ''}`}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="All">All Statuses</option>
          {ACTIVITY_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="activity-list">
        {filtered.length === 0 ? (
          <div className="card empty-cell">No activities found for this filter.</div>
        ) : (
          filtered.map((act) => {
            const overdue = isOverdue(act.dueDate, act.status);
            return (
              <div
                key={act.id}
                className={`activity-card ${act.status === 'Completed' ? 'completed' : ''}`}
              >
                <div className={`activity-type-icon type-${act.activityType.toLowerCase().split(' ')[0]}`}>
                  {getTypeIcon(act.activityType)}
                </div>
                <div className="activity-body">
                  <div className="activity-top-row">
                    <h4>{act.subject}</h4>
                    <div className="activity-badges">
                      <span className="badge badge-neutral">{act.activityType}</span>
                      {overdue && (
                        <span className="badge badge-priority-high">
                          <AlertTriangle size={12} /> Overdue
                        </span>
                      )}
                      <span className={`badge badge-status-${act.status?.toLowerCase().replace(/\s+/g, '-')}`}>
                        {act.status}
                      </span>
                    </div>
                  </div>
                  {act.description && <p className="activity-desc">{act.description}</p>}
                  <div className="activity-footer">
                    <span>Account: <strong>{act.customerName}</strong></span>
                    <span>• Due: <strong>{formatDate(act.dueDate)}</strong></span>
                    <span>• By: {act.createdBy || 'Staff'}</span>
                  </div>
                </div>
                <div className="activity-actions">
                  <button
                    type="button"
                    className={act.status === 'Completed' ? 'btn-secondary btn-sm' : 'btn-chip-success'}
                    onClick={() => markComplete(act)}
                  >
                    <CheckCircle2 size={14} />
                    <span>{act.status === 'Completed' ? 'Reopen' : 'Complete'}</span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => handleDelete(act)}
                    title="Delete Activity"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Log Interaction or Follow-up Task"
        subtitle="Automatically appears on the customer's chronological timeline (SRS 3.2.5)"
      >
        {formError && <div className="form-alert-error">{formError}</div>}
        <form onSubmit={handleSave} className="modal-form">
          <div className="form-grid-2">
            <div className="field-group">
              <label>Activity Type</label>
              <select
                value={form.activityType}
                onChange={(e) => setForm({ ...form, activityType: e.target.value })}
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label>Due Date *</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                required
              />
            </div>
          </div>
          <div className="field-group">
            <label>Subject *</label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="e.g., Discovery call on enterprise pricing"
              required
            />
          </div>
          <div className="form-grid-2">
            <div className="field-group">
              <label>Linked Customer *</label>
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
              <label>Linked Deal (Optional)</label>
              <select
                value={form.dealId}
                onChange={(e) => setForm({ ...form, dealId: e.target.value })}
              >
                <option value="">None</option>
                {deals
                  .filter((d) => !form.customerId || d.customerId === form.customerId)
                  .map((d) => (
                    <option key={d.id} value={d.id}>{d.dealTitle}</option>
                  ))}
              </select>
            </div>
          </div>
          <div className="field-group">
            <label>Notes / Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Key outcomes, next steps, or meeting notes..."
            />
          </div>
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Save Activity
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
