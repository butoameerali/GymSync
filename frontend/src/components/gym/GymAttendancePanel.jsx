import React, { useState, useEffect, useCallback } from 'react';
import { Clock, UserCheck, LogOut, Calendar, RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import { getAuthHeaders } from '../../utils/roleUtils';

const GymAttendancePanel = ({ gymId, gymName, members = [], trainers = [], allowTrainerAttendance = true }) => {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [filterType, setFilterType] = useState('All'); // 'All' | 'Member' | 'Trainer'
  const [attendeeType, setAttendeeType] = useState('Member');
  const [selectedName, setSelectedName] = useState('');
  const [notes, setNotes] = useState('');
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ date, attendeeType: filterType });
      if (gymId) params.set('gymId', gymId);
      const res = await fetch(`/api/gym-owner/attendance?${params.toString()}`, {
        headers: getAuthHeaders(false)
      });
      if (res.ok) {
        const data = await res.json();
        setRecords(Array.isArray(data?.attendance) ? data.attendance : (Array.isArray(data) ? data : []));
      }
    } catch (err) {
      console.error('Attendance fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [gymId, date, filterType]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const roster = attendeeType === 'Trainer' ? trainers : members;

  const handleCheckIn = async (e) => {
    e.preventDefault();
    const cleanName = selectedName.trim();
    if (!cleanName) {
      toast.warning(`Please select or enter a ${attendeeType.toLowerCase()} name`);
      return;
    }

    const match = roster.find(r => (r.name || '').toLowerCase() === cleanName.toLowerCase());
    setSubmitting(true);
    try {
      const res = await fetch('/api/gym-owner/attendance/check-in', {
        method: 'POST',
        headers: getAuthHeaders(true),
        body: JSON.stringify({
          gymId: gymId || undefined,
          memberId: match?._id,
          memberName: match?.name || cleanName,
          attendeeType,
          notes: notes.trim()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Check-in failed');

      toast.success(`${attendeeType} "${match?.name || cleanName}" checked in!`);
      setSelectedName('');
      setNotes('');
      fetchAttendance();
    } catch (err) {
      toast.error(err.message || 'Failed to record check-in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckOut = async (attendanceId) => {
    try {
      const res = await fetch(`/api/gym-owner/attendance/check-out/${attendanceId}`, {
        method: 'PUT',
        headers: getAuthHeaders(false)
      });
      if (!res.ok) throw new Error('Check-out failed');
      toast.info('Checked out recorded');
      fetchAttendance();
    } catch (err) {
      toast.error(err.message || 'Could not check out');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Check-In Form */}
      <div className="glass-panel" style={{ padding: '22px', borderRadius: '14px' }}>
        <h3 style={{ margin: '0 0 6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <UserCheck size={20} color="var(--primary-accent)" /> Daily Attendance Check-In {gymName ? `— ${gymName}` : ''}
        </h3>
        <p style={{ margin: '0 0 14px 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          Record daily gym attendance for members{allowTrainerAttendance ? ' and trainers' : ''}.
        </p>

        <form onSubmit={handleCheckIn} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          {allowTrainerAttendance && (
            <select
              className="search-input"
              style={{ width: '140px' }}
              value={attendeeType}
              onChange={(e) => {
                setAttendeeType(e.target.value);
                setSelectedName('');
              }}
            >
              <option value="Member">Member</option>
              <option value="Trainer">Trainer</option>
            </select>
          )}

          {roster.length > 0 ? (
            <select
              className="search-input"
              style={{ minWidth: '200px', flex: 1 }}
              value={selectedName}
              onChange={(e) => setSelectedName(e.target.value)}
            >
              <option value="">Select {attendeeType}...</option>
              {roster.map(person => (
                <option key={person._id || person.name} value={person.name}>
                  {person.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              className="search-input"
              style={{ minWidth: '200px', flex: 1 }}
              placeholder={`Enter ${attendeeType} name...`}
              value={selectedName}
              onChange={(e) => setSelectedName(e.target.value)}
            />
          )}

          <input
            type="text"
            className="search-input"
            style={{ minWidth: '180px', flex: 1 }}
            placeholder="Shift / Session notes (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Checking In...' : `Check In ${attendeeType}`}
          </button>
        </form>
      </div>

      {/* Attendance Log */}
      <div className="glass-panel" style={{ padding: '22px', borderRadius: '14px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Calendar size={18} /> Attendance Records ({records.length})
          </h3>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="date"
              className="search-input"
              style={{ padding: '6px 10px' }}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            {allowTrainerAttendance && (
              <select
                className="search-input"
                style={{ padding: '6px 10px' }}
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="All">All Roles</option>
                <option value="Member">Members Only</option>
                <option value="Trainer">Trainers Only</option>
              </select>
            )}
            <button type="button" className="btn btn-outline btn-sm" onClick={fetchAttendance}>
              <RefreshCw size={14} />
            </button>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Loading attendance...</p>
        ) : records.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '28px', color: 'var(--text-secondary)' }}>
            <Clock size={34} style={{ opacity: 0.4, marginBottom: '8px' }} />
            <p style={{ margin: 0 }}>No attendance records for {date}.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="owner-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>Check-In</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map(log => (
                  <tr key={log._id}>
                    <td><strong>{log.memberName}</strong></td>
                    <td>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '8px',
                          background: log.attendeeType === 'Trainer' ? 'rgba(168,85,247,0.16)' : 'rgba(59,130,246,0.16)',
                          color: log.attendeeType === 'Trainer' ? '#c084fc' : '#60a5fa'
                        }}
                      >
                        {log.attendeeType || 'Member'}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>
                      {log.checkInTime ? new Date(log.checkInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                    <td>
                      <span className={`status-pill ${log.status === 'CheckedIn' ? 'active' : 'inactive'}`}>
                        {log.status}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-secondary)' }}>{log.notes || '—'}</td>
                    <td>
                      {log.status === 'CheckedIn' ? (
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => handleCheckOut(log._id)}>
                          <LogOut size={13} /> Check Out
                        </button>
                      ) : (
                        <span style={{ color: '#10b981', fontSize: '0.84rem' }}>
                          Out {log.checkOutTime ? new Date(log.checkOutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default GymAttendancePanel;
