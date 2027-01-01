import React, { useState, useEffect, useCallback } from 'react';
import { useAdminAuth } from '../../context/AdminAuthContext';
import { RefreshCw, Search, Download, X, Eye } from 'lucide-react';
import { toast } from 'react-toastify';

const AuditLogsPage = () => {
  const { authHeaders } = useAdminAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [selectedLog, setSelectedLog] = useState(null);

  const fetchLogs = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        paginated: 'true',
        page: String(targetPage),
        limit: '30',
        role: roleFilter,
        ...(search.trim() ? { search: search.trim() } : {})
      });
      const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        const items = Array.isArray(data) ? data : (data.items || []);
        setLogs(items);
        setMeta({
          total: Array.isArray(data) ? items.length : (data.total || 0),
          totalPages: Array.isArray(data) ? 1 : (data.totalPages || 1)
        });
      } else {
        toast.error('Failed to load audit logs');
      }
    } catch (e) {
      toast.error('Network error loading audit logs');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, page, roleFilter, search]);

  useEffect(() => {
    fetchLogs(page);
  }, [page, roleFilter]);

  const handleExportCsv = () => {
    if (logs.length === 0) {
      toast.info('No audit logs to export');
      return;
    }
    const headers = ['Timestamp', 'Actor', 'Role', 'Action', 'Target Entity', 'Details', 'IP Address'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = logs.map(l => [
      new Date(l.timestamp || l.createdAt).toISOString(),
      l.user,
      l.role,
      l.action,
      l.targetEntity || '',
      l.details || '',
      l.ipAddress || ''
    ].map(esc).join(','));
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gymsync-audit-logs-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#fff', margin: '0 0 6px 0' }}>
            Senior Administrative Audit Trail
          </h1>
          <p style={{ color: '#9ca3af', fontSize: '0.88rem', margin: 0 }}>
            Immutable administrative action logging ({meta.total} total events).
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={handleExportCsv} className="btn-admin btn-admin-secondary">
            <Download size={15} /> Export CSV
          </button>
          <button onClick={() => fetchLogs(page)} className="btn-admin btn-admin-secondary">
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="admin-card" style={{ padding: '14px', marginBottom: '16px', display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
        <form
          onSubmit={(e) => { e.preventDefault(); setPage(1); fetchLogs(1); }}
          style={{ display: 'flex', gap: '8px', flex: 1, minWidth: '240px' }}
        >
          <input
            type="text"
            placeholder="Search actor, action, target ID, details, or IP..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              flex: 1,
              padding: '8px 12px',
              borderRadius: '8px',
              background: '#1f2937',
              border: '1px solid #374151',
              color: '#fff',
              fontSize: '0.85rem'
            }}
          />
          <button type="submit" className="btn-admin btn-admin-primary">
            <Search size={14} /> Search
          </button>
        </form>
        <select
          value={roleFilter}
          onChange={(e) => { setPage(1); setRoleFilter(e.target.value); }}
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            background: '#1f2937',
            border: '1px solid #374151',
            color: '#fff',
            fontSize: '0.85rem'
          }}
        >
          <option value="All">All Roles</option>
          <option value="SuperAdmin">SuperAdmin</option>
          <option value="Admin">Admin</option>
          <option value="ComplaintModerator">ComplaintModerator</option>
          <option value="StoreManager">StoreManager</option>
          <option value="FitnessInstructor">FitnessInstructor</option>
        </select>
      </div>

      <div className="admin-table-container">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor</th>
              <th>Role</th>
              <th>Action</th>
              <th>Target Entity</th>
              <th>Details</th>
              <th>IP Address</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: '#9ca3af' }}>Loading audit logs...</td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '30px', color: '#9ca3af' }}>No audit logs matching your filters.</td>
              </tr>
            ) : logs.map(l => (
              <tr key={l._id}>
                <td style={{ fontSize: '0.78rem', color: '#9ca3af', whiteSpace: 'nowrap' }}>
                  {new Date(l.timestamp || l.createdAt).toLocaleString()}
                </td>
                <td style={{ fontWeight: 600, color: '#fff' }}>{l.user}</td>
                <td>
                  <span className="admin-badge">{l.role}</span>
                </td>
                <td style={{ color: '#60a5fa', fontWeight: 600 }}>{l.action}</td>
                <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{l.targetEntity || 'N/A'}</td>
                <td style={{ maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {l.details || ''}
                </td>
                <td style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#9ca3af' }}>{l.ipAddress}</td>
                <td>
                  <button
                    type="button"
                    onClick={() => setSelectedLog(l)}
                    className="btn-admin btn-admin-secondary"
                    style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                    title="Inspect full log entry"
                  >
                    <Eye size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta.totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '14px', fontSize: '0.85rem', color: '#9ca3af' }}>
          <span>Page {page} of {meta.totalPages}</span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button type="button" className="btn-admin btn-admin-secondary" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
              Previous
            </button>
            <button type="button" className="btn-admin btn-admin-secondary" disabled={page >= meta.totalPages} onClick={() => setPage(p => Math.min(meta.totalPages, p + 1))}>
              Next
            </button>
          </div>
        </div>
      )}

      {/* Log Detail Modal */}
      {selectedLog && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', zIndex: 10050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
          onClick={() => setSelectedLog(null)}
        >
          <div
            style={{ maxWidth: '560px', width: '100%', background: '#111827', border: '1px solid #374151', borderRadius: '14px', padding: '22px', color: '#f3f4f6' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ margin: 0, fontSize: '1.1rem' }}>Audit Event Details</h3>
              <button type="button" onClick={() => setSelectedLog(null)} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer' }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.86rem' }}>
              <div><strong>Timestamp:</strong> {new Date(selectedLog.timestamp || selectedLog.createdAt).toLocaleString()}</div>
              <div><strong>Actor:</strong> {selectedLog.user} ({selectedLog.role})</div>
              <div><strong>Action:</strong> <span style={{ color: '#60a5fa' }}>{selectedLog.action}</span></div>
              <div><strong>Target Entity:</strong> <code>{selectedLog.targetEntity || 'N/A'}</code></div>
              <div><strong>IP Address:</strong> <code>{selectedLog.ipAddress || 'N/A'}</code></div>
              <div>
                <strong>Full Details:</strong>
                <pre style={{ marginTop: '6px', background: '#0b1220', border: '1px solid #1f2937', borderRadius: '8px', padding: '12px', whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.8rem' }}>
                  {selectedLog.details || 'No additional details recorded.'}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AuditLogsPage;
