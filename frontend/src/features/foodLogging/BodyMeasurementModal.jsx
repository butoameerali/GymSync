import React, { useState, useEffect } from 'react';
import { Scale, Ruler, Award, CheckCircle, X, TrendingDown, TrendingUp, History, Sparkles } from 'lucide-react';
import foodLogService from './foodLogService';

export const BodyMeasurementModal = ({
  isOpen,
  onClose,
  isProgramReview = false,
  programTitle = '',
  programId = null,
  currentWeight = null,
  currentHeight = null,
  onSuccess
}) => {
  const [weight, setWeight] = useState('');
  const [height, setHeight] = useState('');
  const [waist, setWaist] = useState('');
  const [chest, setChest] = useState('');
  const [arms, setArms] = useState('');
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState(5);
  const [goalSatisfaction, setGoalSatisfaction] = useState('Satisfied');
  const [feltResults, setFeltResults] = useState('Noticeable fat loss and muscle tone improvement');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setWeight(currentWeight ? String(currentWeight) : '');
      setHeight(currentHeight ? String(currentHeight) : '');
      setWaist('');
      setChest('');
      setArms('');
      setNotes('');
      setErrorMsg('');
    }
  }, [isOpen, currentWeight, currentHeight]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!weight && !height && !waist) {
      setErrorMsg('Please enter your updated weight (kg) or body measurements.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      // 1. Record measurement update in user profile & history
      const measPayload = {
        weight: weight ? Number(weight) : undefined,
        height: height ? Number(height) : undefined,
        waist: waist ? Number(waist) : undefined,
        chest: chest ? Number(chest) : undefined,
        arms: arms ? Number(arms) : undefined,
        notes: notes.trim(),
        source: isProgramReview ? 'program_completion_review' : 'manual_update',
        programTitle: programTitle || 'Diet & Workout Program'
      };

      await foodLogService.recordMeasurements(measPayload);

      // 2. If this is a program review, also submit program review
      if (isProgramReview && programId) {
        try {
          await foodLogService.submitProgramReview(programId, {
            userFeedback: {
              goalSatisfaction,
              feltResults,
              difficultyRating: rating,
              notes: notes.trim()
            },
            measurements: measPayload
          });
        } catch (revErr) {
          console.warn('Program review submission notice:', revErr?.message);
        }
      }

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Failed to save measurements:', err);
      setErrorMsg(err.message || 'Failed to save measurements. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const startingWeight = currentWeight ? Number(currentWeight) : null;
  const enteredWeight = weight ? Number(weight) : null;
  const diffKg = (startingWeight != null && enteredWeight != null) 
    ? Number((enteredWeight - startingWeight).toFixed(1)) 
    : 0;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      background: 'rgba(0, 0, 0, 0.85)',
      backdropFilter: 'blur(8px)',
      zIndex: 999999,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '16px'
    }}>
      <div style={{
        background: '#0f172a',
        border: '1px solid rgba(255, 255, 255, 0.12)',
        borderRadius: '20px',
        width: '100%',
        maxWidth: '560px',
        maxHeight: '92vh',
        overflowY: 'auto',
        padding: '28px',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        color: '#f8fafc',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.6)'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#10b981', marginBottom: '4px' }}>
              {isProgramReview ? <Award size={20} /> : <Scale size={20} />}
              <span style={{ fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {isProgramReview ? 'Program Completion & Body Review' : 'Body Measurements & Weight Update'}
              </span>
            </div>
            <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#fff' }}>
              {isProgramReview ? 'Program Outcome & Body Composition Review' : 'Update Weight & Body Measurements'}
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#94a3b8' }}>
              Track your physical progress and milestone changes. All updates are logged in your measurement history.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.06)',
              border: 'none',
              borderRadius: '8px',
              padding: '6px',
              color: '#94a3b8',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {errorMsg && (
          <div style={{
            background: 'rgba(239, 68, 68, 0.15)',
            border: '1px solid #ef4444',
            color: '#fca5a5',
            padding: '10px 14px',
            borderRadius: '10px',
            fontSize: '0.82rem'
          }}>
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Previous vs Current Weight Banner */}
          {startingWeight != null && (
            <div style={{
              background: 'rgba(59, 130, 246, 0.08)',
              border: '1px solid rgba(59, 130, 246, 0.25)',
              borderRadius: '12px',
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}>
              <div>
                <span style={{ fontSize: '0.72rem', color: '#94a3b8', display: 'block' }}>Previous Recorded Weight:</span>
                <strong style={{ fontSize: '1.1rem', color: '#60a5fa' }}>{startingWeight} kg</strong>
              </div>

              {enteredWeight != null && enteredWeight !== startingWeight && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {diffKg < 0 ? (
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '8px',
                      background: 'rgba(16, 185, 129, 0.2)',
                      color: '#34d399',
                      fontWeight: 800,
                      fontSize: '0.85rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      <TrendingDown size={14} /> {diffKg} kg (Weight Kam Hua)
                    </span>
                  ) : (
                    <span style={{
                      padding: '4px 10px',
                      borderRadius: '8px',
                      background: 'rgba(245, 158, 11, 0.2)',
                      color: '#fbbf24',
                      fontWeight: 800,
                      fontSize: '0.85rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}>
                      <TrendingUp size={14} /> +{diffKg} kg (Weight Barha)
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Weight & Height Input Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '6px', fontWeight: 700, color: '#e2e8f0' }}>
                ⚖️ Current Weight (kg) *
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="Maslan: 74.5"
                value={weight}
                onChange={e => setWeight(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#fff',
                  fontSize: '0.92rem',
                  outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '6px', fontWeight: 700, color: '#e2e8f0' }}>
                📏 Height (cm)
              </label>
              <input
                type="number"
                step="0.5"
                placeholder="Maslan: 175"
                value={height}
                onChange={e => setHeight(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  color: '#fff',
                  fontSize: '0.92rem',
                  outline: 'none'
                }}
              />
            </div>
          </div>

          {/* Body Circumferences (Waist, Chest, Arms) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', marginBottom: '4px', color: '#cbd5e1' }}>
                Kamar (Waist cm)
              </label>
              <input
                type="number"
                step="0.5"
                placeholder="e.g. 84"
                value={waist}
                onChange={e => setWaist(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#fff',
                  fontSize: '0.85rem'
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', marginBottom: '4px', color: '#cbd5e1' }}>
                Chest (cm)
              </label>
              <input
                type="number"
                step="0.5"
                placeholder="e.g. 96"
                value={chest}
                onChange={e => setChest(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#fff',
                  fontSize: '0.85rem'
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', marginBottom: '4px', color: '#cbd5e1' }}>
                Baazu (Arms cm)
              </label>
              <input
                type="number"
                step="0.5"
                placeholder="e.g. 34"
                value={arms}
                onChange={e => setArms(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#fff',
                  fontSize: '0.85rem'
                }}
              />
            </div>
          </div>

          {/* Program Review Questions if isProgramReview */}
          {isProgramReview && (
            <div style={{
              background: 'rgba(16, 185, 129, 0.06)',
              border: '1px solid rgba(16, 185, 129, 0.2)',
              borderRadius: '12px',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#34d399', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={16} /> Program Completion Feedback:
              </span>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', marginBottom: '4px', color: '#cbd5e1' }}>
                  Goal Satisfaction:
                </label>
                <select
                  value={goalSatisfaction}
                  onChange={e => setGoalSatisfaction(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: '#1e293b',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    color: '#fff',
                    fontSize: '0.85rem'
                  }}
                >
                  <option value="Highly Satisfied">Exceeded Expectations (Highly Satisfied)</option>
                  <option value="Satisfied">Achieved Target (Satisfied)</option>
                  <option value="Neutral">Moderate Progress (Neutral)</option>
                  <option value="Need Improvement">Needs Improvement</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', marginBottom: '4px', color: '#cbd5e1' }}>
                  Overall Rating:
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        border: rating >= star ? '1px solid #10b981' : '1px solid rgba(255,255,255,0.1)',
                        background: rating >= star ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255,255,255,0.04)',
                        color: rating >= star ? '#34d399' : '#94a3b8',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      ★ {star}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Review Notes */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: '6px', fontWeight: 700, color: '#e2e8f0' }}>
              📝 Review &amp; Body Changes Notes
            </label>
            <textarea
              rows="3"
              placeholder="Describe physical changes, energy levels, strength gains, or weight progression achieved during this cycle..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#fff',
                fontSize: '0.88rem',
                outline: 'none',
                resize: 'vertical'
              }}
            />
          </div>

          {/* Submit Button */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 18px',
                borderRadius: '10px',
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.15)',
                color: '#e2e8f0',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              style={{
                padding: '10px 22px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                border: 'none',
                color: '#fff',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)'
              }}
            >
              <CheckCircle size={16} />
              {isSubmitting ? 'Saving Record...' : 'Save Measurements'}
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};

export default BodyMeasurementModal;
