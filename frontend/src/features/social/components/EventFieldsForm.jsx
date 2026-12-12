import React from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';

const EventFieldsForm = ({
  eventStart = '',
  setEventStart,
  eventEnd = '',
  setEventEnd,
  eventLocation = '',
  setEventLocation
}) => {
  const chipStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '5px 10px',
    borderRadius: '10px',
    background: 'var(--bg-secondary, rgba(15, 23, 42, 0.04))',
    border: '1px solid var(--card-border, rgba(148, 163, 184, 0.3))',
    fontSize: '0.78rem',
    flex: '1 1 170px',
    minWidth: 0,
  };

  const labelStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    color: '#059669',
    fontWeight: 700,
    fontSize: '0.74rem',
    flexShrink: 0,
  };

  const inputStyle = {
    border: 'none',
    background: 'transparent',
    color: 'var(--text-primary)',
    fontSize: '0.78rem',
    outline: 'none',
    width: '100%',
    minWidth: 0,
  };

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '8px',
        marginBottom: '10px',
      }}
    >
      <label style={chipStyle}>
        <span style={labelStyle}>
          <Calendar size={12} /> Start:
        </span>
        <input
          type="datetime-local"
          value={eventStart}
          onChange={(e) => setEventStart(e.target.value)}
          style={inputStyle}
        />
      </label>

      <label style={chipStyle}>
        <span style={labelStyle}>
          <Clock size={12} /> End:
        </span>
        <input
          type="datetime-local"
          value={eventEnd}
          onChange={(e) => setEventEnd(e.target.value)}
          min={eventStart || undefined}
          style={inputStyle}
        />
      </label>

      <label style={{ ...chipStyle, flex: '1.3 1 200px' }}>
        <span style={labelStyle}>
          <MapPin size={12} /> Where:
        </span>
        <input
          type="text"
          value={eventLocation}
          onChange={(e) => setEventLocation(e.target.value)}
          placeholder="Park, Gym, or Online"
          style={inputStyle}
        />
      </label>
    </div>
  );
};

export default EventFieldsForm;
