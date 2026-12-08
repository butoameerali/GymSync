import React, { useState, useEffect, useCallback } from 'react';
import { Scale, Ruler, History, TrendingDown, TrendingUp, Plus, Calendar, Award, CheckCircle, ArrowRight } from 'lucide-react';
import foodLogService from './foodLogService';
import BodyMeasurementModal from './BodyMeasurementModal';

export const BodyMeasurementHistoryView = ({ onOpenAddModal }) => {
  const [measurementsData, setMeasurementsData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const fetchMeasurements = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await foodLogService.getMeasurements();
      if (data.success) {
        setMeasurementsData(data);
      }
    } catch (err) {
      console.warn('Failed to load measurements history:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMeasurements();
  }, [fetchMeasurements]);

  const history = measurementsData?.measurementHistory || [];
  const currentWeight = measurementsData?.currentWeight;
  const currentHeight = measurementsData?.currentHeight;

  // Compute oldest record for starting comparison
  const oldestRecord = history.length > 0 ? history[history.length - 1] : null;
  const startWeight = oldestRecord?.weight || oldestRecord?.previousWeight || currentWeight;
  const totalChangeKg = (startWeight != null && currentWeight != null)
    ? Number((currentWeight - startWeight).toFixed(1))
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      
      {/* ── TOP STATS CARD: STARTING VS CURRENT PROGRESSION ── */}
      <div style={{
        background: 'var(--card-bg, #0f172a)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '16px',
        padding: '24px',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '20px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div style={{
            width: '54px',
            height: '54px',
            borderRadius: '14px',
            background: 'rgba(59, 130, 246, 0.12)',
            border: '1px solid rgba(59, 130, 246, 0.25)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#60a5fa'
          }}>
            <Scale size={28} />
          </div>
          <div>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#10b981', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Body Transformation &amp; Measurement Progress
            </span>
            <h3 style={{ margin: '2px 0 4px', fontSize: '1.35rem', fontWeight: 800, color: '#fff' }}>
              Measurement History &amp; Progress
            </h3>
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Every program milestone and manual update is preserved in your body tracking history.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          style={{
            padding: '10px 18px',
            borderRadius: '10px',
            border: 'none',
            background: 'linear-gradient(135deg, #10b981, #059669)',
            color: '#fff',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)'
          }}
        >
          <Plus size={16} /> Record New Measurements
        </button>
      </div>

      {/* ── 3 METRIC TILES ── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '16px'
      }}>
        {/* Starting Weight */}
        <div style={{
          background: 'var(--card-bg, #0f172a)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '14px',
          padding: '18px 20px'
        }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
            Starting Weight
          </span>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--text-primary)' }}>
            {startWeight != null ? `${startWeight} kg` : 'N/A'}
          </div>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Baseline enrolled measurement</span>
        </div>

        {/* Current Weight */}
        <div style={{
          background: 'var(--card-bg, #0f172a)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          borderRadius: '14px',
          padding: '18px 20px'
        }}>
          <span style={{ fontSize: '0.75rem', color: '#34d399', display: 'block', marginBottom: '4px', fontWeight: 600 }}>
            Current Live Weight
          </span>
          <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#34d399' }}>
            {currentWeight != null ? `${currentWeight} kg` : 'N/A'}
          </div>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
            Height: {currentHeight ? `${currentHeight} cm` : 'N/A'}
          </span>
        </div>

        {/* Net Change */}
        <div style={{
          background: 'var(--card-bg, #0f172a)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '14px',
          padding: '18px 20px'
        }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
            Net Total Difference
          </span>
          <div style={{
            fontSize: '1.6rem',
            fontWeight: 900,
            color: totalChangeKg < 0 ? '#34d399' : totalChangeKg > 0 ? '#fbbf24' : '#60a5fa',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            {totalChangeKg < 0 ? (
              <><TrendingDown size={22} /> {Math.abs(totalChangeKg)} kg Drop</>
            ) : totalChangeKg > 0 ? (
              <><TrendingUp size={22} /> +{totalChangeKg} kg</>
            ) : (
              '0.0 kg (Maintained)'
            )}
          </div>
          <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>Overall transformation</span>
        </div>
      </div>

      {/* ── TIMELINE AUDIT HISTORY TABLE ── */}
      <div style={{
        background: 'var(--card-bg, #0f172a)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        borderRadius: '16px',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <History size={18} color="#60a5fa" />
          <h4 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
            Detailed Change Timeline (Progression History)
          </h4>
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '24px', color: '#94a3b8' }}>
            Loading records...
          </div>
        ) : history.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '36px 20px',
            borderRadius: '12px',
            background: 'rgba(255, 255, 255, 0.02)',
            border: '1px dashed rgba(255, 255, 255, 0.1)',
            color: '#94a3b8'
          }}>
            <Scale size={32} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
            <p style={{ margin: 0, fontWeight: 600 }}>No measurement history recorded yet.</p>
            <p style={{ margin: '4px 0 14px', fontSize: '0.82rem' }}>
              Log your first measurement to start tracking physical progress over time.
            </p>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                background: '#10b981',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              Record First Measurement
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {history.map((item, idx) => {
              const itemDate = item.date ? new Date(item.date).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
              }) : 'N/A';

              const isReview = item.source === 'program_completion_review';
              const delta = item.changeDeltaKg || 0;

              return (
                <div
                  key={idx}
                  style={{
                    padding: '16px 20px',
                    borderRadius: '12px',
                    background: isReview ? 'rgba(16, 185, 129, 0.05)' : 'rgba(255, 255, 255, 0.03)',
                    border: isReview ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(255, 255, 255, 0.06)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '14px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      background: isReview ? 'rgba(16, 185, 129, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                      color: isReview ? '#34d399' : '#60a5fa',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      {isReview ? <Award size={20} /> : <Scale size={20} />}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1rem', color: '#fff' }}>
                          {item.weight != null ? `${item.weight} kg` : 'Weight Recorded'}
                        </strong>
                        {item.previousWeight != null && item.previousWeight !== item.weight && (
                          <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>
                            (Previous: {item.previousWeight} kg)
                          </span>
                        )}
                        {delta !== 0 && (
                          <span style={{
                            padding: '2px 8px',
                            borderRadius: '6px',
                            background: delta < 0 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                            color: delta < 0 ? '#34d399' : '#fbbf24',
                            fontSize: '0.75rem',
                            fontWeight: 800
                          }}>
                            {delta > 0 ? `+${delta} kg` : `${delta} kg`}
                          </span>
                        )}
                      </div>

                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <span>📅 {itemDate}</span>
                        {item.waist && <span>Waist: {item.waist} cm</span>}
                        {item.chest && <span>Chest: {item.chest} cm</span>}
                        {item.arms && <span>Arms: {item.arms} cm</span>}
                        <span>{isReview ? `🏆 ${item.programTitle || 'Program Review'}` : '✍️ Manual Update'}</span>
                      </div>

                      {item.notes && (
                        <p style={{ margin: '6px 0 0', fontSize: '0.8rem', color: '#cbd5e1', fontStyle: 'italic' }}>
                          "{item.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  <span style={{
                    fontSize: '0.72rem',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    background: 'rgba(255, 255, 255, 0.06)',
                    color: '#94a3b8',
                    fontWeight: 600
                  }}>
                    Record Saved
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Body Measurement Modal */}
      <BodyMeasurementModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        currentWeight={currentWeight}
        currentHeight={currentHeight}
        onSuccess={fetchMeasurements}
      />

    </div>
  );
};

export default BodyMeasurementHistoryView;
