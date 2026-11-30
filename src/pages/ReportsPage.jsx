import React, { useMemo, useState } from 'react';
import { Download, FileText, Calendar, Filter } from 'lucide-react';
import { exportToCSV, exportToPDF, formatCurrency, formatDate } from '../utils/formatters';
import { logAudit } from '../services/crmService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const REPORT_CATEGORIES = [
  { id: 'sales', label: 'Sales Pipeline Report' },
  { id: 'leads', label: 'Lead Conversion Report' },
  { id: 'support', label: 'Support Summary Report' },
];

export default function ReportsPage({ leads, deals, tickets }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [category, setCategory] = useState('sales');
  const [startDate, setStartDate] = useState('2026-01-01');
  const [endDate, setEndDate] = useState('2026-12-31');

  const dateError = useMemo(() => {
    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      return 'Invalid Date Range — Start Date must be earlier than or equal to End Date.';
    }
    return '';
  }, [startDate, endDate]);

  const inRange = (iso) => {
    if (!iso) return true;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return true;
    const s = startDate ? new Date(startDate) : null;
    const e = endDate ? new Date(`${endDate}T23:59:59`) : null;
    if (s && d < s) return false;
    if (e && d > e) return false;
    return true;
  };

  const reportData = useMemo(() => {
    if (category === 'sales') {
      const items = deals.filter((d) => inRange(d.createdAt || d.expectedCloseDate));
      const totalVal = items.reduce((s, d) => s + (Number(d.estimatedValue) || 0), 0);
      const wonVal = items
        .filter((d) => d.pipelineStage === 'Closed Won')
        .reduce((s, d) => s + (Number(d.estimatedValue) || 0), 0);
      return {
        title: 'Sales Pipeline Summary Report',
        headers: ['Deal Title', 'Customer Account', 'Stage', 'Estimated Value', 'Expected Close', 'Assigned Rep'],
        rows: items.map((d) => [
          d.dealTitle,
          d.customerName,
          d.pipelineStage,
          formatCurrency(d.estimatedValue),
          formatDate(d.expectedCloseDate),
          d.assignedRep || '—',
        ]),
        stats: [
          { label: 'Total Deals', value: String(items.length) },
          { label: 'Total Pipeline Value', value: formatCurrency(totalVal) },
          { label: 'Closed Won', value: formatCurrency(wonVal) },
        ],
      };
    }

    if (category === 'leads') {
      const items = leads.filter((l) => inRange(l.createdAt));
      const converted = items.filter((l) => l.status === 'Converted').length;
      const rate = items.length ? Math.round((converted / items.length) * 100) : 0;
      return {
        title: 'Lead Conversion & Source Report',
        headers: ['Lead Name', 'Company', 'Email', 'Source', 'Status', 'Assigned Rep', 'Captured Date'],
        rows: items.map((l) => [
          l.leadName,
          l.companyName,
          l.email,
          l.source,
          l.status,
          l.assignedRep || '—',
          formatDate(l.createdAt),
        ]),
        stats: [
          { label: 'Total Leads', value: String(items.length) },
          { label: 'Converted Leads', value: String(converted) },
          { label: 'Conversion Rate', value: `${rate}%` },
        ],
      };
    }

    const items = tickets.filter((t) => inRange(t.createdAt));
    const resolved = items.filter((t) => t.status === 'Resolved' || t.status === 'Closed').length;
    const high = items.filter((t) => t.priority === 'High').length;
    return {
      title: 'Customer Support Tickets Summary Report',
      headers: ['Ticket ID', 'Subject', 'Customer', 'Priority', 'Status', 'Assigned Agent', 'Created'],
      rows: items.map((t) => [
        t.ticketCode || 'TKT',
        t.subject,
        t.customerName,
        t.priority,
        t.status,
        t.assignedAgent || '—',
        formatDate(t.createdAt),
      ]),
      stats: [
        { label: 'Total Tickets', value: String(items.length) },
        { label: 'Resolved / Closed', value: String(resolved) },
        { label: 'High Priority', value: String(high) },
      ],
    };
  }, [category, deals, leads, tickets, startDate, endDate]);

  const handleCSV = async () => {
    if (dateError) {
      showToast(dateError, 'error');
      return;
    }
    if (reportData.rows.length === 0) {
      showToast('Insufficient Data for Report — no matching records in selected date range.', 'error');
      return;
    }
    const fname = `PulseCRM_${category}_report_${new Date().toISOString().slice(0, 10)}.csv`;
    exportToCSV(fname, reportData.headers, reportData.rows);
    await logAudit(`Exported CSV report: ${reportData.title}`, 'Report', user?.fullName);
    showToast('CSV report downloaded successfully!', 'success');
  };

  const handlePDF = async () => {
    if (dateError) {
      showToast(dateError, 'error');
      return;
    }
    if (reportData.rows.length === 0) {
      showToast('Insufficient Data for Report — no matching records in selected date range.', 'error');
      return;
    }
    const fname = `PulseCRM_${category}_report_${new Date().toISOString().slice(0, 10)}.pdf`;
    exportToPDF({
      title: reportData.title,
      subtitle: `Period: ${startDate} to ${endDate}`,
      summaryStats: reportData.stats,
      headers: reportData.headers,
      rows: reportData.rows,
      filename: fname,
    });
    await logAudit(`Exported PDF report: ${reportData.title}`, 'Report', user?.fullName);
    showToast('Formatted PDF report downloaded!', 'success');
  };

  return (
    <div className="page-container animate-fade-up">
      <div className="page-header">
        <div>
          <h1>Analytics &amp; Report Generation</h1>
          <p className="page-subtitle">
            Filter performance datasets by category and date range, then export polished CSV or PDF reports.
          </p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn-secondary" onClick={handleCSV}>
            <Download size={16} />
            <span>Export CSV</span>
          </button>
          <button type="button" className="btn-primary" onClick={handlePDF}>
            <FileText size={16} />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Report Filter Panel */}
      <div className="toolbar-card report-toolbar">
        <div className="filter-group">
          <Filter size={15} className="muted-icon" />
          <div className="filter-pills">
            {REPORT_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`pill-btn ${category === c.id ? 'active' : ''}`}
                onClick={() => setCategory(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="date-range-group">
          <Calendar size={15} className="muted-icon" />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <span>to</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </div>
      </div>

      {dateError && <div className="form-alert-error">{dateError}</div>}

      {/* Summary KPIs for selected report */}
      <div className="pipeline-summary-strip">
        {reportData.stats.map((s) => (
          <div key={s.label} className="summary-pill">
            <span>{s.label}</span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </div>

      {/* Live Preview Table */}
      <div className="card table-card">
        <div className="card-header">
          <div>
            <h3>{reportData.title}</h3>
            <p className="card-sub">
              Showing {reportData.rows.length} record(s) from {formatDate(startDate)} to {formatDate(endDate)}
            </p>
          </div>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                {reportData.headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.headers.length} className="empty-cell">
                    No records found in this date range.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className={cIdx === 0 ? 'cell-primary' : ''}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
