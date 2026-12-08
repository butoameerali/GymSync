import React from 'react';
import { Sparkles, Dumbbell, Send, ExternalLink, CheckCircle2, Clock } from 'lucide-react';

/**
 * Shared structured-action renderer for AI Coach 2-step program discovery
 * (PROGRAM_DISCOVERY_ASK, PROGRAM_RECOMMENDATIONS, PROGRAM_REQUEST_FORWARDED)
 * across both GlobalChat and MessagesPage.
 */
const ProgramDiscoveryCards = ({ structuredAction, onNavigate, onSelectSuggestion }) => {
  if (!structuredAction || !structuredAction.type) return null;

  if (structuredAction.type === 'PROGRAM_DISCOVERY_ASK') {
    const chips = Array.isArray(structuredAction.suggestions) ? structuredAction.suggestions : [];
    return (
      <div
        style={{
          margin: '8px 0',
          padding: '12px 14px',
          borderRadius: '12px',
          background: 'rgba(56, 189, 248, 0.1)',
          border: '1px solid rgba(56, 189, 248, 0.3)',
          maxWidth: '92%',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 700, color: '#38bdf8' }}>
          <Sparkles size={14} />
          <span>Describe Your Ideal Program</span>
        </div>
        <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
          Share your goal, equipment access, and schedule — I will check our certified Fitness Trainer library or forward a custom request.
        </span>
        {chips.length > 0 && onSelectSuggestion && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {chips.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSuggestion(chip)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '14px',
                  background: 'rgba(56, 189, 248, 0.16)',
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  color: '#7dd3fc',
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {chip}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (structuredAction.type === 'PROGRAM_RECOMMENDATIONS') {
    const programs = Array.isArray(structuredAction.programs) ? structuredAction.programs : [];
    return (
      <div
        style={{
          margin: '8px 0',
          padding: '12px 14px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12), rgba(59, 130, 246, 0.08))',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          maxWidth: '92%',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#34d399', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Dumbbell size={15} /> Certified Trainer Programs ({programs.length})
          </span>
          <span style={{ fontSize: '0.68rem', padding: '2px 8px', borderRadius: '10px', background: 'rgba(16,185,129,0.2)', color: '#6ee7b7', fontWeight: 700 }}>
            Human-Authored
          </span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {programs.map((prog, idx) => {
            const progId = prog._id || prog.id || prog.sourceId;
            return (
              <div
                key={progId || idx}
                style={{
                  padding: '9px 10px',
                  borderRadius: '9px',
                  background: 'var(--card-bg-light, rgba(255,255,255,0.04))',
                  border: '1px solid var(--card-border, rgba(255,255,255,0.1))',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px'
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {prog.title}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {prog.instructor || 'Fitness Instructor'} • {prog.goal || 'Fitness'} • {prog.difficulty || 'All Levels'} • {prog.durationWeeks || 4}w × {prog.daysPerWeek || 4}d/wk
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(`/ai-trainer?tab=programs${progId ? `&program=${encodeURIComponent(progId)}` : ''}`)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '8px',
                    background: '#10b981',
                    border: 'none',
                    color: '#fff',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  Open <ExternalLink size={12} />
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('/ai-trainer?tab=programs')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            background: 'rgba(16, 185, 129, 0.16)',
            border: '1px solid rgba(16, 185, 129, 0.4)',
            color: '#6ee7b7',
            fontSize: '0.76rem',
            fontWeight: 700,
            cursor: 'pointer',
            alignSelf: 'flex-start'
          }}
        >
          📋 Browse All Programs
        </button>
      </div>
    );
  }

  if (structuredAction.type === 'PROGRAM_REQUEST_FORWARDED') {
    const req = structuredAction.forwardedRequest || {};
    const ticketCode = req._id ? `#${String(req._id).slice(-6).toUpperCase()}` : '';
    return (
      <div
        style={{
          margin: '8px 0',
          padding: '12px 14px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(168, 85, 247, 0.1))',
          border: '1px solid rgba(245, 158, 11, 0.38)',
          maxWidth: '92%',
          display: 'flex',
          flexDirection: 'column',
          gap: '7px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: '#fbbf24', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Send size={14} /> Forwarded to Fitness Trainers
          </span>
          {ticketCode && (
            <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '10px', background: 'rgba(245,158,11,0.2)', color: '#fcd34d', fontWeight: 700 }}>
              {ticketCode}
            </span>
          )}
        </div>
        {req.topic && (
          <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--text-primary)' }}>
            {req.topic}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          {req.alreadySubmitted ? <CheckCircle2 size={13} color="#34d399" /> : <Clock size={13} color="#fbbf24" />}
          <span>
            Status: <strong>{req.status || 'Pending'}</strong> — Trainers notified in their portal.
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/ai-trainer?tab=programs')}
          style={{
            padding: '6px 12px',
            borderRadius: '8px',
            background: 'rgba(245, 158, 11, 0.2)',
            border: '1px solid rgba(245, 158, 11, 0.45)',
            color: '#fcd34d',
            fontSize: '0.76rem',
            fontWeight: 700,
            cursor: 'pointer',
            alignSelf: 'flex-start'
          }}
        >
          📋 Browse Available Programs
        </button>
      </div>
    );
  }

  return null;
};

export default ProgramDiscoveryCards;
