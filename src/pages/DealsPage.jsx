import React, { useMemo, useState } from 'react';
import {
  Plus,
  LayoutGrid,
  Table2,
  Edit3,
  Trash2,
  ArrowRight,
  IndianRupee,
  Calendar,
} from 'lucide-react';
import Modal from '../components/Modal';
import { DEAL_STAGES } from '../data/seedData';
import { createRecord, updateRecord, deleteRecord, logAudit } from '../services/crmService';
import { formatCurrency, formatDate } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const EMPTY_DEAL = {
  dealTitle: '',
  customerId: '',
  estimatedValue: '',
  pipelineStage: 'Qualification',
  expectedCloseDate: '',
  assignedRep: '',
};

export default function DealsPage({ deals, customers, users }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [viewMode, setViewMode] = useState('kanban'); // 'kanban' | 'table'
  const [repFilter, setRepFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_DEAL);
  const [formError, setFormError] = useState('');

  const repOptions = useMemo(() => {
    const set = new Set(
      users
        .filter((u) => u.role === 'Sales Representative' || u.role === 'Administrator')
        .map((u) => u.fullName)
    );
    if (user?.fullName) set.add(user.fullName);
    return Array.from(set);
  }, [users, user]);

  const filtered = useMemo(() => {
    return deals.filter((d) => (repFilter === 'All' ? true : d.assignedRep === repFilter));
  }, [deals, repFilter]);

  const revenueStats = useMemo(() => {
    const projected = filtered
      .filter((d) => d.pipelineStage !== 'Closed Won' && d.pipelineStage !== 'Closed Lost')
      .reduce((s, d) => s + (Number(d.estimatedValue) || 0), 0);
    const won = filtered
      .filter((d) => d.pipelineStage === 'Closed Won')
      .reduce((s, d) => s + (Number(d.estimatedValue) || 0), 0);
    const lost = filtered
      .filter((d) => d.pipelineStage === 'Closed Lost')
      .reduce((s, d) => s + (Number(d.estimatedValue) || 0), 0);
    return { projected, won, lost };
  }, [filtered]);

  const openCreate = () => {
    setEditingId(null);
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 14);
    setForm({
      ...EMPTY_DEAL,
      customerId: customers[0]?.id || '',
      expectedCloseDate: defaultDate.toISOString().slice(0, 10),
      assignedRep: user?.fullName || repOptions[0] || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (deal) => {
    setEditingId(deal.id);
    setForm({
      dealTitle: deal.dealTitle || '',
      customerId: deal.customerId || '',
      estimatedValue: String(deal.estimatedValue || ''),
      pipelineStage: deal.pipelineStage || 'Qualification',
      expectedCloseDate: deal.expectedCloseDate || '',
      assignedRep: deal.assignedRep || user?.fullName || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    const cust = customers.find((c) => c.id === form.customerId);
    const numVal = Number(form.estimatedValue);

    if (!form.dealTitle.trim()) {
      setFormError('Deal Title is required.');
      return;
    }
    if (!cust) {
      setFormError('Invalid Customer Reference — please select a valid Customer Account.');
      return;
    }
    if (Number.isNaN(numVal) || numVal <= 0) {
      setFormError('Invalid Deal Value — estimated value must be greater than zero.');
      return;
    }

    const payload = {
      ...form,
      customerName: cust.companyName,
      estimatedValue: numVal,
    };

    try {
      if (editingId) {
        await updateRecord('deals', editingId, payload);
        await logAudit(
          `Updated Deal "${payload.dealTitle}" (${payload.pipelineStage})`,
          'Deal',
          user?.fullName
        );
        showToast('Deal updated & pipeline revenue recalculated.', 'success');
      } else {
        await createRecord('deals', payload);
        await logAudit(
          `Created Sales Deal "${payload.dealTitle}" worth ${formatCurrency(numVal)}`,
          'Deal',
          user?.fullName
        );
        showToast('Sales deal added to pipeline!', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(err.message || 'Failed to save deal.');
    }
  };

  const handleStageChange = async (deal, newStage) => {
    await updateRecord('deals', deal.id, { pipelineStage: newStage });
    await logAudit(
      `Moved Deal "${deal.dealTitle}" to stage "${newStage}"`,
      'Deal',
      user?.fullName
    );
    showToast(`Deal moved to ${newStage}. Pipeline totals updated!`, 'success');
  };

  const handleDelete = async (deal) => {
    if (!window.confirm(`Delete deal "${deal.dealTitle}"?`)) return;
    await deleteRecord('deals', deal.id);
    await logAudit(`Deleted Deal "${deal.dealTitle}"`, 'Deal', user?.fullName);
    showToast('Deal removed.', 'info');
  };

  const nextStageMap = {
    Qualification: 'Proposal',
    Proposal: 'Negotiation',
    Negotiation: 'Closed Won',
  };

  return (
    <div className="page-container animate-fade-up">
      <div className="page-header">
        <div>
          <h1>Sales Deal &amp; Pipeline Management</h1>
          <p className="page-subtitle">
            Track opportunities across pipeline stages with real-time projected revenue recalculation.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={openCreate}>
          <Plus size={17} />
          <span>New Sales Deal</span>
        </button>
      </div>

      {/* Live Revenue Summary Banner */}
      <div className="pipeline-summary-strip">
        <div className="summary-pill">
          <span>Active Projected Revenue</span>
          <strong>{formatCurrency(revenueStats.projected)}</strong>
        </div>
        <div className="summary-pill won">
          <span>Closed Won Revenue</span>
          <strong>{formatCurrency(revenueStats.won)}</strong>
        </div>
        <div className="summary-pill lost">
          <span>Closed Lost</span>
          <strong>{formatCurrency(revenueStats.lost)}</strong>
        </div>
      </div>

      {/* Controls */}
      <div className="toolbar-card">
        <div className="filter-group">
          <select value={repFilter} onChange={(e) => setRepFilter(e.target.value)}>
            <option value="All">All Representatives</option>
            {repOptions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>
        <div className="segmented-toggle">
          <button
            type="button"
            className={viewMode === 'kanban' ? 'active' : ''}
            onClick={() => setViewMode('kanban')}
          >
            <LayoutGrid size={15} />
            <span>Pipeline Board</span>
          </button>
          <button
            type="button"
            className={viewMode === 'table' ? 'active' : ''}
            onClick={() => setViewMode('table')}
          >
            <Table2 size={15} />
            <span>Table View</span>
          </button>
        </div>
      </div>

      {viewMode === 'kanban' ? (
        <div className="kanban-board">
          {DEAL_STAGES.map((stage) => {
            const stageDeals = filtered.filter((d) => d.pipelineStage === stage);
            const stageSum = stageDeals.reduce((s, d) => s + (Number(d.estimatedValue) || 0), 0);
            const stageSlug = stage.toLowerCase().replace(/\s+/g, '-');
            return (
              <div key={stage} className="kanban-column">
                <div className={`kanban-col-header stage-top-${stageSlug}`}>
                  <div>
                    <h4>{stage}</h4>
                    <span className="kanban-sum">{formatCurrency(stageSum)}</span>
                  </div>
                  <span className="kanban-count">{stageDeals.length}</span>
                </div>
                <div className="kanban-cards">
                  {stageDeals.length === 0 ? (
                    <div className="kanban-empty">No deals in this stage</div>
                  ) : (
                    stageDeals.map((deal) => (
                      <div key={deal.id} className="deal-card">
                        <div className="deal-card-head">
                          <strong>{deal.dealTitle}</strong>
                          <button
                            type="button"
                            className="icon-btn sm"
                            onClick={() => openEdit(deal)}
                            title="Edit Deal"
                          >
                            <Edit3 size={13} />
                          </button>
                        </div>
                        <p className="deal-customer">{deal.customerName}</p>
                        <div className="deal-value">
                          <IndianRupee size={14} />
                          <span>{formatCurrency(deal.estimatedValue).replace('₹', '')}</span>
                        </div>
                        <div className="deal-meta">
                          <span><Calendar size={12} /> {formatDate(deal.expectedCloseDate)}</span>
                          <span>{deal.assignedRep?.split(' ')[0]}</span>
                        </div>
                        <div className="deal-card-footer">
                          <select
                            className="stage-mini-select"
                            value={deal.pipelineStage}
                            onChange={(e) => handleStageChange(deal, e.target.value)}
                          >
                            {DEAL_STAGES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                          {nextStageMap[deal.pipelineStage] && (
                            <button
                              type="button"
                              className="btn-advance"
                              title={`Move to ${nextStageMap[deal.pipelineStage]}`}
                              onClick={() => handleStageChange(deal, nextStageMap[deal.pipelineStage])}
                            >
                              <ArrowRight size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Deal Title</th>
                  <th>Customer Account</th>
                  <th>Estimated Value</th>
                  <th>Stage</th>
                  <th>Expected Close</th>
                  <th>Assigned Rep</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((deal) => (
                  <tr key={deal.id}>
                    <td className="cell-primary">{deal.dealTitle}</td>
                    <td>{deal.customerName}</td>
                    <td className="cell-primary">{formatCurrency(deal.estimatedValue)}</td>
                    <td>
                      <select
                        className="inline-select"
                        value={deal.pipelineStage}
                        onChange={(e) => handleStageChange(deal, e.target.value)}
                      >
                        {DEAL_STAGES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td>{formatDate(deal.expectedCloseDate)}</td>
                    <td>{deal.assignedRep}</td>
                    <td className="text-right">
                      <div className="action-row">
                        <button type="button" className="icon-btn" onClick={() => openEdit(deal)}>
                          <Edit3 size={15} />
                        </button>
                        <button type="button" className="icon-btn danger" onClick={() => handleDelete(deal)}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Deal Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Sales Deal' : 'Create Sales Deal'}
        subtitle="Automatically updates pipeline view & projected revenue totals (SRS 3.2.4)"
      >
        {formError && <div className="form-alert-error">{formError}</div>}
        <form onSubmit={handleSave} className="modal-form">
          <div className="field-group">
            <label>Deal Title *</label>
            <input
              type="text"
              value={form.dealTitle}
              onChange={(e) => setForm({ ...form, dealTitle: e.target.value })}
              placeholder="e.g., Enterprise Annual CRM License"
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
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.customerName})
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label>Estimated Value (INR) *</label>
              <input
                type="number"
                min="1"
                value={form.estimatedValue}
                onChange={(e) => setForm({ ...form, estimatedValue: e.target.value })}
                placeholder="e.g., 350000"
                required
              />
            </div>
          </div>
          <div className="form-grid-3">
            <div className="field-group">
              <label>Pipeline Stage</label>
              <select
                value={form.pipelineStage}
                onChange={(e) => setForm({ ...form, pipelineStage: e.target.value })}
              >
                {DEAL_STAGES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label>Expected Close Date</label>
              <input
                type="date"
                value={form.expectedCloseDate}
                onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })}
                required
              />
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
              {editingId ? 'Save Deal' : 'Add Deal'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
