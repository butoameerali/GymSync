import React, { useState, useEffect } from 'react';
import {
  Bell,
  Moon,
  Clock,
  Dumbbell,
  Utensils,
  TrendingDown,
  Footprints,
  Droplets,
  Users,
  Megaphone,
  Check,
  Smartphone,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { notificationService } from '../services/notificationService';
import webPushClient from '../services/webPushClient';

const LOCAL_PREFS_KEY = 'gymsync_notification_prefs';

const DEFAULT_PREFS = {
  muted: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  workoutReminderTime: '09:00',
  mealReminderTime: '13:00',
  neatReminderTime: '18:00',
  workoutRemindersEnabled: true,
  mealRemindersEnabled: true,
  neatRemindersEnabled: true,
  hydrationRemindersEnabled: true,
  progressRemindersEnabled: true,
  socialNotificationsEnabled: true,
  systemNotificationsEnabled: true,
};

const loadLocalPrefs = () => {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PREFS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return DEFAULT_PREFS;
  }
};

export default function NotificationSettingsCard() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [prefs, setPrefs] = useState(() => loadLocalPrefs());
  const [pushStatus, setPushStatus] = useState(null);

  const role = (localStorage.getItem('gymsync_role') || '').toLowerCase();
  const token = localStorage.getItem('gymsync_token');
  const isGuest = role === 'guest' || !token;

  useEffect(() => {
    let active = true;
    const loadSettings = async () => {
      setLoading(true);
      try {
        const local = loadLocalPrefs();
        const [prefsRes, pushRes] = await Promise.all([
          !isGuest
            ? notificationService.getPreferences().catch(() => null)
            : Promise.resolve(null),
          webPushClient
            .getSubscriptionStatus()
            .catch(() => ({ supported: false, subscribed: false })),
        ]);

        if (!active) return;

        if (prefsRes?.preferences) {
          const merged = { ...local, ...prefsRes.preferences };
          setPrefs(merged);
          localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(merged));
        } else {
          setPrefs(local);
        }
        setPushStatus(pushRes);
      } catch (err) {
        console.warn('Notification settings load notice:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSettings();
    return () => {
      active = false;
    };
  }, [isGuest]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess(false);
    try {
      localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(prefs));
      window.dispatchEvent(new CustomEvent('gymsync-notification-prefs-updated', { detail: prefs }));

      if (!isGuest) {
        await notificationService.updatePreferences({
          muted: prefs.muted,
          quietHoursStart: prefs.quietHoursStart,
          quietHoursEnd: prefs.quietHoursEnd,
          workoutReminderTime: prefs.workoutReminderTime,
          workoutRemindersEnabled: prefs.workoutRemindersEnabled,
          mealRemindersEnabled: prefs.mealRemindersEnabled,
          progressRemindersEnabled: prefs.progressRemindersEnabled,
        });
      }

      setSaveSuccess(true);
      toast.success(
        isGuest
          ? 'Notification & reminder preferences saved on this device!'
          : 'Notification & reminder preferences saved!'
      );
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      toast.error(err.message || 'Failed to save notification preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMaster = () => {
    setPrefs((p) => ({ ...p, muted: !p.muted }));
  };

  const handleTogglePush = async () => {
    if (pushStatus?.subscribed) {
      await webPushClient.unsubscribe();
      setPushStatus((prev) => ({ ...prev, subscribed: false }));
      toast.info('Device push notifications turned off.');
    } else {
      const res = await webPushClient.requestPermissionAndSubscribe();
      if (res.success) {
        setPushStatus((prev) => ({ ...prev, subscribed: true, permission: 'granted' }));
        toast.success('Device push notifications enabled!');
      } else {
        toast.info(res.reason || 'Could not enable push notifications on this browser/device.');
      }
    }
  };

  const notificationTypes = [
    {
      key: 'workoutRemindersEnabled',
      timeKey: 'workoutReminderTime',
      icon: Dumbbell,
      color: '#10b981',
      title: 'Daily Workout Reminders',
      desc: "Reminds you of today's scheduled training session.",
    },
    {
      key: 'mealRemindersEnabled',
      timeKey: 'mealReminderTime',
      icon: Utensils,
      color: '#f59e0b',
      title: 'Meal & Nutrition Reminders',
      desc: 'Reminds you to log breakfast, lunch, dinner, or snacks.',
    },
    {
      key: 'neatRemindersEnabled',
      timeKey: 'neatReminderTime',
      icon: Footprints,
      color: '#38bdf8',
      title: 'NEAT & Daily Walk Reminders',
      desc: 'Nudges you to hit your daily steps and walk distance.',
    },
    {
      key: 'hydrationRemindersEnabled',
      icon: Droplets,
      color: '#06b6d4',
      title: 'Hydration & Water Reminders',
      desc: 'Periodic reminders to stay hydrated throughout the day.',
    },
    {
      key: 'progressRemindersEnabled',
      icon: TrendingDown,
      color: '#60a5fa',
      title: 'Weekly Progress & Waist Check-in',
      desc: 'Weekly check-in to review streaks and body measurements.',
    },
    {
      key: 'socialNotificationsEnabled',
      icon: Users,
      color: '#a78bfa',
      title: 'Social, Likes, Comments & Messages',
      desc: 'Alerts when athletes comment, follow, or message you.',
    },
    {
      key: 'systemNotificationsEnabled',
      icon: Megaphone,
      color: '#f472b6',
      title: 'Gym, Plan & App Announcements',
      desc: 'Trainer plan updates, gym notices, and important alerts.',
    },
  ];

  if (loading) {
    return (
      <div className="settings-card" style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
        Loading notification settings...
      </div>
    );
  }

  const masterOn = !prefs.muted;

  return (
    <div className="settings-card">
      {/* Header + Master ON/OFF */}
      <div className="settings-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: masterOn ? 'rgba(16, 185, 129, 0.16)' : 'rgba(239, 68, 68, 0.14)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Bell size={20} color={masterOn ? '#10b981' : '#ef4444'} />
          </div>
          <div>
            <h3 className="settings-card-title">Notification &amp; Reminder Settings</h3>
            <p className="settings-card-desc">
              Control whether notifications are ON/OFF, when reminders fire, and which alerts you receive.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleMaster}
          style={{
            minWidth: '88px',
            padding: '9px 18px',
            borderRadius: '999px',
            border: '1px solid var(--card-border)',
            background: masterOn ? '#10b981' : 'rgba(239, 68, 68, 0.16)',
            color: masterOn ? '#ffffff' : '#f87171',
            fontWeight: 800,
            fontSize: '0.84rem',
            cursor: 'pointer',
          }}
        >
          {masterOn ? 'ON' : 'OFF'}
        </button>
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Push Notifications (when supported) */}
        {pushStatus?.supported && (
          <div
            style={{
              padding: '14px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '200px' }}>
              <Smartphone size={18} color="#10b981" />
              <div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.9rem' }}>
                  Device Push Notifications
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  {pushStatus.subscribed
                    ? 'Active on this device.'
                    : 'Allow reminders even when the app is in the background.'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTogglePush}
              className={pushStatus.subscribed ? 'btn btn-outline btn-sm' : 'btn btn-primary btn-sm'}
            >
              {pushStatus.subscribed ? 'Turn Off Push' : 'Enable Push'}
            </button>
          </div>
        )}

        {/* Quiet Hours (When NOT to remind) */}
        <div
          style={{
            padding: '14px',
            borderRadius: '12px',
            background: 'rgba(255, 255, 255, 0.03)',
            border: '1px solid var(--card-border)',
            opacity: masterOn ? 1 : 0.55,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Moon size={17} color="#94a3b8" />
            <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              Quiet Hours (Do Not Disturb)
            </span>
          </div>
          <p style={{ margin: '0 0 12px 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            No sound or push reminders will be sent during these hours.
          </p>

          <div className="settings-form-grid">
            <div className="settings-field">
              <label className="settings-label">Start Time</label>
              <input
                type="time"
                disabled={!masterOn}
                value={prefs.quietHoursStart}
                onChange={(e) => setPrefs((p) => ({ ...p, quietHoursStart: e.target.value }))}
                className="settings-input"
              />
            </div>
            <div className="settings-field">
              <label className="settings-label">End Time</label>
              <input
                type="time"
                disabled={!masterOn}
                value={prefs.quietHoursEnd}
                onChange={(e) => setPrefs((p) => ({ ...p, quietHoursEnd: e.target.value }))}
                className="settings-input"
              />
            </div>
          </div>
        </div>

        {/* All Notification & Reminder Types */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', opacity: masterOn ? 1 : 0.55 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
            <Clock size={16} color="var(--primary-accent)" />
            <span style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text-primary)' }}>
              Notification Types &amp; Reminder Times
            </span>
          </div>

          {notificationTypes.map((item) => {
            const Icon = item.icon;
            const enabled = Boolean(prefs[item.key]);
            return (
              <div
                key={item.key}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  flexWrap: 'wrap',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: 'rgba(255, 255, 255, 0.025)',
                  border: '1px solid var(--card-border)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1, minWidth: '200px' }}>
                  <Icon size={18} color={item.color} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>{item.desc}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {item.timeKey && (
                    <input
                      type="time"
                      disabled={!masterOn || !enabled}
                      value={prefs[item.timeKey] || '09:00'}
                      onChange={(e) => setPrefs((p) => ({ ...p, [item.timeKey]: e.target.value }))}
                      className="settings-input"
                      style={{ width: 'auto', padding: '6px 10px', fontSize: '0.82rem' }}
                    />
                  )}
                  <button
                    type="button"
                    disabled={!masterOn}
                    onClick={() => setPrefs((p) => ({ ...p, [item.key]: !p[item.key] }))}
                    style={{
                      minWidth: '64px',
                      padding: '6px 12px',
                      borderRadius: '999px',
                      border: '1px solid var(--card-border)',
                      background: enabled && masterOn ? 'rgba(16, 185, 129, 0.2)' : 'rgba(148, 163, 184, 0.1)',
                      color: enabled && masterOn ? '#10b981' : 'var(--text-secondary)',
                      fontWeight: 800,
                      fontSize: '0.76rem',
                      cursor: masterOn ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? 'Saving...' : 'Save Notification Settings'}
          </button>
          {saveSuccess && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                color: '#10b981',
                fontSize: '0.86rem',
                fontWeight: 700,
              }}
            >
              <Check size={16} /> Saved!
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
