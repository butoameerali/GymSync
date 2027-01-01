import React, { useEffect, useState } from 'react';
import { Activity, Ruler, Scale, Target, User } from 'lucide-react';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';

export const hasGuestBioDetails = () => {
  try {
    const bioFilled = localStorage.getItem('gymsync_Guest_User_bio_filled') === 'true';
    const raw =
      localStorage.getItem('gymsync_Guest_User_bio_data') ||
      localStorage.getItem('gymsync_Guest_User_bio');
    if (!bioFilled || !raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(Number(parsed.height) > 0 && Number(parsed.weight) > 0 && Number(parsed.age) > 0 && parsed.gender);
  } catch {
    return false;
  }
};

const GuestProfileModal = () => {
  const { isGuest } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  const [displayName, setDisplayName] = useState('Guest User');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [mainGoalArea, setMainGoalArea] = useState('Fat Loss & Fitness');
  const [trainingDaysPerWeek, setTrainingDaysPerWeek] = useState('4');
  const [equipmentAccess, setEquipmentAccess] = useState('Home / Bodyweight');

  const loadExistingGuestBio = () => {
    try {
      const savedName = localStorage.getItem('gymsync_user_name');
      if (savedName) setDisplayName(savedName);
      const raw =
        localStorage.getItem('gymsync_Guest_User_bio_data') ||
        localStorage.getItem('gymsync_Guest_User_bio');
      if (raw) {
        const b = JSON.parse(raw);
        if (b.age) setAge(String(b.age));
        if (b.gender) setGender(b.gender);
        if (b.height) setHeight(String(b.height));
        if (b.weight) setWeight(String(b.weight));
        if (b.mainGoalArea) setMainGoalArea(b.mainGoalArea);
        if (b.trainingDaysPerWeek) setTrainingDaysPerWeek(String(b.trainingDaysPerWeek));
        if (b.equipmentAccess) setEquipmentAccess(b.equipmentAccess);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    let skipped = false;
    try {
      skipped = sessionStorage.getItem('gymsync_guest_bio_skipped') === 'true';
    } catch {
      skipped = false;
    }
    if (isGuest && !hasGuestBioDetails() && !skipped) {
      loadExistingGuestBio();
      setIsOpen(true);
    }
  }, [isGuest]);

  useEffect(() => {
    const handleOpen = () => {
      loadExistingGuestBio();
      setIsOpen(true);
    };
    window.addEventListener('open-guest-bio-modal', handleOpen);
    return () => window.removeEventListener('open-guest-bio-modal', handleOpen);
  }, []);

  const handleSkip = () => {
    try {
      sessionStorage.setItem('gymsync_guest_bio_skipped', 'true');
    } catch {
      // ignore
    }
    setIsOpen(false);
  };

  if (!isGuest || !isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    const ageNum = Number(age);
    const heightNum = Number(height);
    const weightNum = Number(weight);

    if (!ageNum || ageNum < 10 || ageNum > 100) {
      toast.error('Please enter a valid age (10 - 100).');
      return;
    }
    if (!heightNum || heightNum < 100 || heightNum > 250) {
      toast.error('Please enter your height in cm (100 - 250).');
      return;
    }
    if (!weightNum || weightNum < 25 || weightNum > 300) {
      toast.error('Please enter your weight in kg (25 - 300).');
      return;
    }

    const bioPayload = {
      age: ageNum,
      gender,
      height: heightNum,
      weight: weightNum,
      units: 'metric',
      mainGoalArea,
      fitnessGoals: mainGoalArea,
      trainingDaysPerWeek: Number(trainingDaysPerWeek) || 4,
      equipmentAccess,
      pushupBaseline: 10,
      targetMuscles: ['Full Body'],
      foodPreferences: 'Standard / Balanced',
    };

    const userKey = (localStorage.getItem('gymsync_user_name') || 'Guest User').replace(/\s+/g, '_');
    localStorage.setItem(`gymsync_${userKey}_bio_filled`, 'true');
    localStorage.setItem(`gymsync_${userKey}_bio_data`, JSON.stringify(bioPayload));
    localStorage.setItem(`gymsync_${userKey}_bio`, JSON.stringify(bioPayload));
    localStorage.setItem('gymsync_Guest_User_bio_filled', 'true');
    localStorage.setItem('gymsync_Guest_User_bio_data', JSON.stringify(bioPayload));
    localStorage.setItem('gymsync_Guest_User_bio', JSON.stringify(bioPayload));
    localStorage.setItem('gymsync_bio_filled', 'true');
    localStorage.setItem(
      'userInfo',
      JSON.stringify({
        name: displayName.trim() || 'Guest User',
        role: 'guest',
        isGuest: true,
        bioData: bioPayload,
      })
    );

    window.dispatchEvent(new Event('gymsync-guest-bio-updated'));
    toast.success('Guest profile details saved locally on your device!');
    setIsOpen(false);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5, 8, 15, 0.86)',
        backdropFilter: 'blur(6px)',
        zIndex: 1400,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <form
        onSubmit={handleSave}
        style={{
          background: 'var(--panel-bg, #0f131a)',
          border: '1px solid rgba(56, 189, 248, 0.3)',
          borderRadius: '18px',
          width: '100%',
          maxWidth: '460px',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: '22px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'rgba(37, 99, 235, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <User size={20} color="#38bdf8" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                Complete Your Guest Profile
              </h2>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                Required for accurate calories, stride distance &amp; workouts (saved locally on your device).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSkip}
            aria-label="Close guest profile modal"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '1.15rem',
              cursor: 'pointer',
              padding: '4px 8px',
              lineHeight: 1,
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Age (years) *
            </label>
            <input
              type="number"
              required
              min={10}
              max={100}
              placeholder="e.g. 24"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--card-border)',
                background: 'var(--input-bg, #11141b)',
                color: 'var(--text-primary)',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Gender *
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--card-border)',
                background: 'var(--input-bg, #11141b)',
                color: 'var(--text-primary)',
                boxSizing: 'border-box',
              }}
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
              <Ruler size={13} /> Height (cm) *
            </label>
            <input
              type="number"
              required
              min={100}
              max={250}
              placeholder="e.g. 175"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--card-border)',
                background: 'var(--input-bg, #11141b)',
                color: 'var(--text-primary)',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
              <Scale size={13} /> Weight (kg) *
            </label>
            <input
              type="number"
              required
              min={25}
              max={300}
              placeholder="e.g. 72"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--card-border)',
                background: 'var(--input-bg, #11141b)',
                color: 'var(--text-primary)',
                boxSizing: 'border-box',
              }}
            />
          </div>
        </div>

        <div>
          <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
            <Target size={13} /> Primary Fitness Goal *
          </label>
          <select
            value={mainGoalArea}
            onChange={(e) => setMainGoalArea(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: '10px',
              border: '1px solid var(--card-border)',
              background: 'var(--input-bg, #11141b)',
              color: 'var(--text-primary)',
              boxSizing: 'border-box',
            }}
          >
            <option value="Fat Loss & Fitness">Fat Loss &amp; Fitness</option>
            <option value="Muscle Gain & Strength">Muscle Gain &amp; Strength</option>
            <option value="Endurance & Stamina">Endurance &amp; Stamina</option>
            <option value="General Health & Mobility">General Health &amp; Mobility</option>
          </select>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
              <Activity size={13} /> Days / Week
            </label>
            <select
              value={trainingDaysPerWeek}
              onChange={(e) => setTrainingDaysPerWeek(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--card-border)',
                background: 'var(--input-bg, #11141b)',
                color: 'var(--text-primary)',
                boxSizing: 'border-box',
              }}
            >
              <option value="3">3 Days / Week</option>
              <option value="4">4 Days / Week</option>
              <option value="5">5 Days / Week</option>
              <option value="6">6 Days / Week</option>
            </select>
          </div>

          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>
              Equipment
            </label>
            <select
              value={equipmentAccess}
              onChange={(e) => setEquipmentAccess(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid var(--card-border)',
                background: 'var(--input-bg, #11141b)',
                color: 'var(--text-primary)',
                boxSizing: 'border-box',
              }}
            >
              <option value="Home / Bodyweight">Home / Bodyweight</option>
              <option value="Dumbbells & Bands">Dumbbells &amp; Bands</option>
              <option value="Full Gym">Full Gym</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '10px', marginTop: '4px' }}>
          <button
            type="button"
            onClick={handleSkip}
            style={{
              background: 'transparent',
              color: 'var(--text-secondary)',
              border: '1px solid var(--card-border)',
              borderRadius: '12px',
              padding: '12px 16px',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            Skip for now
          </button>
          <button
            type="submit"
            style={{
              flex: 1,
              background: 'var(--primary-accent, #2563eb)',
              color: '#fff',
              border: 'none',
              borderRadius: '12px',
              padding: '12px',
              fontSize: '0.94rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Save Guest Profile &amp; Continue
          </button>
        </div>
      </form>
    </div>
  );
};

export default GuestProfileModal;
