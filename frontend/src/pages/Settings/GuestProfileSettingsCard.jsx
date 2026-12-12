import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { User, Mail, Lock, LogIn, Save, Sparkles } from 'lucide-react';
import { toast } from 'react-toastify';
import useMasterOptions from '../../hooks/useMasterOptions';

const FITNESS_GOALS = [
  'Fat Loss & Fitness',
  'Muscle Hypertrophy & Strength',
  'Weight Loss & Fat Burn',
  'Athletic Performance & Speed',
  'Endurance & Cardiovascular Health',
  'Functional Fitness & Mobility',
  'General Fitness & Wellness',
];

export default function GuestProfileSettingsCard() {
  const fitnessGoals = useMasterOptions('fitnessGoals', FITNESS_GOALS);
  const [displayName, setDisplayName] = useState(
    () => localStorage.getItem('gymsync_user_name') || 'Guest User'
  );
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [mainGoalArea, setMainGoalArea] = useState('Fat Loss & Fitness');
  const [trainingDaysPerWeek, setTrainingDaysPerWeek] = useState('4');
  const [equipmentAccess, setEquipmentAccess] = useState('Home / Bodyweight');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [bioText, setBioText] = useState('');

  useEffect(() => {
    try {
      const savedName = localStorage.getItem('gymsync_user_name');
      if (savedName) setDisplayName(savedName);
      const userKey = (savedName || 'Guest User').replace(/\s+/g, '_');
      const raw =
        localStorage.getItem(`gymsync_${userKey}_bio_data`) ||
        localStorage.getItem('gymsync_Guest_User_bio_data') ||
        localStorage.getItem('gymsync_Guest_User_bio');
      if (raw) {
        const b = JSON.parse(raw);
        if (b.age) setAge(String(b.age));
        if (b.gender) setGender(b.gender);
        if (b.height) setHeight(String(b.height));
        if (b.weight) setWeight(String(b.weight));
        if (b.mainGoalArea || b.fitnessGoals) setMainGoalArea(b.mainGoalArea || b.fitnessGoals);
        if (b.trainingDaysPerWeek) setTrainingDaysPerWeek(String(b.trainingDaysPerWeek));
        if (b.equipmentAccess) setEquipmentAccess(b.equipmentAccess);
        if (b.city) setCity(b.city);
        if (b.country) setCountry(b.country);
        if (b.bio) setBioText(b.bio);
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  const handleSave = (e) => {
    e.preventDefault();
    const cleanedName = displayName.trim() || 'Guest User';

    if (age && (Number(age) < 10 || Number(age) > 100)) {
      toast.error('Please enter a valid age (10 - 100).');
      return;
    }
    if (height && (Number(height) < 100 || Number(height) > 250)) {
      toast.error('Please enter height in cm (100 - 250).');
      return;
    }
    if (weight && (Number(weight) < 25 || Number(weight) > 300)) {
      toast.error('Please enter weight in kg (25 - 300).');
      return;
    }

    const existingRaw =
      localStorage.getItem('gymsync_Guest_User_bio_data') ||
      localStorage.getItem('gymsync_Guest_User_bio');
    let existing = {};
    try {
      existing = existingRaw ? JSON.parse(existingRaw) : {};
    } catch {
      existing = {};
    }

    const bioPayload = {
      ...existing,
      age: age ? Number(age) : existing.age || 25,
      gender,
      height: height ? Number(height) : existing.height || 170,
      weight: weight ? Number(weight) : existing.weight || 70,
      units: 'metric',
      mainGoalArea,
      fitnessGoals: mainGoalArea,
      trainingDaysPerWeek: Number(trainingDaysPerWeek) || 4,
      equipmentAccess,
      city: city.trim(),
      country: country.trim(),
      bio: bioText.trim(),
      pushupBaseline: existing.pushupBaseline || 10,
      targetMuscles: existing.targetMuscles || ['Full Body'],
      foodPreferences: existing.foodPreferences || 'Standard / Balanced',
    };

    const userKey = cleanedName.replace(/\s+/g, '_');
    localStorage.setItem('gymsync_user_name', cleanedName);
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
        name: cleanedName,
        role: 'guest',
        isGuest: true,
        bioData: bioPayload,
      })
    );

    window.dispatchEvent(new Event('gymsync-guest-bio-updated'));
    toast.success('Guest profile & name saved on this device!');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Guest Notice + Login CTA */}
      <div
        className="settings-card"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
          borderColor: 'rgba(56, 189, 248, 0.3)',
          background: 'rgba(56, 189, 248, 0.06)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '210px' }}>
          <Sparkles size={18} color="#38bdf8" />
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              Guest Mode Profile
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              You can update your name and fitness profile locally. Sign in to link an email &amp; sync across devices.
            </div>
          </div>
        </div>
        <Link
          to="/login"
          className="btn btn-primary btn-sm"
          style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          <LogIn size={14} /> Login / Sign In
        </Link>
      </div>

      {/* Profile Form */}
      <form onSubmit={handleSave} className="settings-card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className="settings-card-header" style={{ marginBottom: 0 }}>
          <div>
            <h3 className="settings-card-title">
              <User size={18} color="var(--primary-accent)" /> Profile Information
            </h3>
            <p className="settings-card-desc">
              Personalize your display name, body metrics, and training preferences.
            </p>
          </div>
        </div>

        <div className="settings-form-grid">
          <div className="settings-field">
            <label className="settings-label">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your Name"
              className="settings-input"
              required
            />
          </div>

          <div className="settings-field">
            <label className="settings-label" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Mail size={13} /> Email Address <Lock size={12} color="#94a3b8" />
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                value="Locked in Guest Mode"
                disabled
                className="settings-input"
                style={{ flex: 1 }}
              />
              <Link
                to="/login"
                className="btn btn-outline btn-sm"
                style={{ textDecoration: 'none', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <LogIn size={13} /> Login
              </Link>
            </div>
          </div>

          <div className="settings-field">
            <label className="settings-label">Age</label>
            <input
              type="number"
              min="10"
              max="100"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="e.g. 24"
              className="settings-input"
            />
          </div>

          <div className="settings-field">
            <label className="settings-label">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="settings-input"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="settings-field">
            <label className="settings-label">Height (cm)</label>
            <input
              type="number"
              min="100"
              max="250"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              placeholder="e.g. 175"
              className="settings-input"
            />
          </div>

          <div className="settings-field">
            <label className="settings-label">Weight (kg)</label>
            <input
              type="number"
              min="25"
              max="300"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="e.g. 72"
              className="settings-input"
            />
          </div>

          <div className="settings-field">
            <label className="settings-label">Primary Fitness Goal</label>
            <select
              value={mainGoalArea}
              onChange={(e) => setMainGoalArea(e.target.value)}
              className="settings-input"
            >
              {fitnessGoals.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="settings-field">
            <label className="settings-label">Training Days / Week</label>
            <select
              value={trainingDaysPerWeek}
              onChange={(e) => setTrainingDaysPerWeek(e.target.value)}
              className="settings-input"
            >
              {[2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={String(d)}>
                  {d} Days / Week
                </option>
              ))}
            </select>
          </div>

          <div className="settings-field full">
            <label className="settings-label">Equipment Access</label>
            <select
              value={equipmentAccess}
              onChange={(e) => setEquipmentAccess(e.target.value)}
              className="settings-input"
            >
              <option value="Home / Bodyweight">Home / Bodyweight</option>
              <option value="Dumbbells / Resistance Bands">Dumbbells / Resistance Bands</option>
              <option value="Full Commercial Gym">Full Commercial Gym</option>
            </select>
          </div>

          <div className="settings-field">
            <label className="settings-label">City</label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Lahore"
              className="settings-input"
            />
          </div>

          <div className="settings-field">
            <label className="settings-label">Country</label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="e.g. Pakistan"
              className="settings-input"
            />
          </div>

          <div className="settings-field full">
            <label className="settings-label">About / Bio</label>
            <textarea
              rows={3}
              value={bioText}
              onChange={(e) => setBioText(e.target.value)}
              placeholder="Write a short note about your fitness goals..."
              className="settings-input"
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Save size={16} /> Save Guest Profile
          </button>
        </div>
      </form>
    </div>
  );
}
