import React, { useState } from 'react';
import { ShieldCheck, History, UserCheck, UserX } from 'lucide-react';
import { ROLES } from '../data/seedData';
import { updateRecord, logAudit } from '../services/crmService';
import { formatDateTime } from '../utils/formatters';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function AdminPage({ users, auditLogs }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [subTab, setSubTab] = useState('roles'); // 'roles' | 'audit'

  const handleRoleChange = async (targetUser, newRole) => {
    if (!ROLES.includes(newRole)) return;
    await updateRecord('users', targetUser.id, { role: newRole });
    await logAudit(
      `Changed role of ${targetUser.fullName} (${targetUser.email}) to "${newRole}"`,
      'User',
      user?.fullName
    );
    showToast(`Updated ${targetUser.fullName}'s role to ${newRole}.`, 'success');
  };

  const handleToggleActive = async (targetUser) => {
    if (targetUser.id === user?.id) {
      showToast('Unauthorized Action — you cannot deactivate your own active Administrator session.', 'error');
      return;
    }
    const nextState = targetUser.isActive === false ? true : false;
    await updateRecord('users', targetUser.id, { isActive: nextState });
    await logAudit(
      `${nextState ? 'Activated' : 'Deactivated'} user account ${targetUser.fullName}`,
      'User',
      user?.fullName
    );
    showToast(`Account ${nextState ? 'activated' : 'deactivated'}.`, 'info');
  };

  return (
    <div className="page-container animate-fade-up">
      <div className="page-header">
        <div>
          <h1>User Role &amp; Access Management</h1>
          <p className="page-subtitle">
            Manage Role-Based Access Control (RBAC), account status, and immutable administrative audit logs.
          </p>
        </div>
        <div className="segmented-toggle">
          <button
            type="button"
            className={subTab === 'roles' ? 'active' : ''}
            onClick={() => setSubTab('roles')}
          >
            <ShieldCheck size={15} />
            <span>Users &amp; Roles ({users.length})</span>
          </button>
          <button
            type="button"
            className={subTab === 'audit' ? 'active' : ''}
            onClick={() => setSubTab('audit')}
          >
            <History size={15} />
            <span>Audit Logs ({auditLogs.length})</span>
          </button>
        </div>
      </div>

      {subTab === 'roles' ? (
        <div className="card table-card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Assigned Role (RBAC)</th>
                  <th>Account Status</th>
                  <th className="text-right">Access Control</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="cell-primary">
                      {u.fullName} {u.id === user?.id && <span className="badge badge-neutral">You</span>}
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        className="inline-select"
                        value={u.role || 'Sales Representative'}
                        onChange={(e) => handleRoleChange(u, e.target.value)}
                      >
                        {ROLES.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${u.isActive === false ? 'badge-priority-high' : 'badge-status-active'}`}>
                        {u.isActive === false ? 'Inactive' : 'Active'}
                      </span>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className={u.isActive === false ? 'btn-chip-success' : 'btn-secondary btn-sm'}
                        onClick={() => handleToggleActive(u)}
                      >
                        {u.isActive === false ? <UserCheck size={14} /> : <UserX size={14} />}
                        <span>{u.isActive === false ? 'Activate' : 'Deactivate'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Entity</th>
                  <th>Action Recorded</th>
                  <th>Performed By</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="empty-cell">No audit logs recorded yet.</td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td>{formatDateTime(log.timestamp || log.createdAt)}</td>
                      <td>
                        <span className="badge badge-neutral">{log.entityType || 'System'}</span>
                      </td>
                      <td className="cell-primary">{log.action}</td>
                      <td>{log.performedBy}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
