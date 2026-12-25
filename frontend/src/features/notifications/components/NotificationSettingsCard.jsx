import React, { useState, useEffect } from 'react';
import {
  Bell,
  Moon,
  Clock,
  Users,
  Smartphone,
  SlidersHorizontal,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '../../../components/common/Modal';
import { notificationService } from '../services/notificationService';
import webPushClient from '../services/webPushClient';

const LOCAL_PREFS_KEY = 'gymsync_notification_prefs';

const DEFAULT_PREFS = {
  muted: false,
  quietHoursEnabled: false,
  quietHoursStart: '',
  quietHoursEnd: '',
  remindersEnabled: false,
  workoutRemindersEnabled: false,
  workoutReminderTime: '',
  mealRemindersEnabled: false,
  mealReminderTime: '',
  neatRemindersEnabled: false,
  neatReminderTime: '',
  hydrationRemindersEnabled: false,
  progressRemindersEnabled: false,
  socialNotificationsEnabled: true,
  systemNotificationsEnabled: true,
};

const loadLocalPrefs = () => {
  try {
    const raw = localStorage.getItem(LOCAL_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PREFS, ...(parsed && typeof parsed === 'object' ? parsed : {}) };
  } catch {
    return { ...DEFAULT_PREFS };
  }
};

const PILL_BTN_STYLE = (isOn, disabled = false) => ({
  minWidth: '72px',
  padding: '7px 16px',
  borderRadius: '999px',
  border: 'none',
  background: isOn ? '#10b981' : 'var(--card-bg-light)',
  color: isOn ? '#ffffff' : 'var(--text-secondary)',
  fontWeight: 800,
  fontSize: '0.8rem',
  cursor: disabled ? 'not-allowed' : 'pointer',
  opacity: disabled ? 0.55 : 1,
  transition: 'all 0.15s ease',
  flexShrink: 0,
});

const SETTING_ITEMS = [
  {
    id: 'reminders',
    enabledKey: 'remindersEnabled',
    icon: Clock,
    color: '#10b981',
    title: 'Reminders',
    desc: 'Configure workout, meal, NEAT walk, hydration & progress reminders.',
  },
  {
    id: 'quietHours',
    enabledKey: 'quietHoursEnabled',
    icon: Moon,
    color: '#64748b',
    title: 'Quiet Hours (Do Not Disturb)',
    desc: 'Pause sound and push alerts during your chosen hours.',
  },
  {
    id: 'social',
    enabledKey: 'socialNotificationsEnabled',
    icon: Users,
    color: '#a78bfa',
    title: 'Social & Announcements',
    desc: 'Manage likes, comments, messages, and gym notices.',
  },
];

export default function NotificationSettingsCard() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState(() => loadLocalPrefs());
  const [pushStatus, setPushStatus] = useState(null);
  const [activeModal, setActiveModal] = useState(null);
  const [draft, setDraft] = useState(() => loadLocalPrefs());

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

  const persistPrefs = async (nextPrefs, successMsg = null) => {
    setSaving(true);
    try {
      setPrefs(nextPrefs);
      localStorage.setItem(LOCAL_PREFS_KEY, JSON.stringify(nextPrefs));
      window.dispatchEvent(new CustomEvent('gymsync-notification-prefs-updated', { detail: nextPrefs }));

      if (!isGuest) {
        await notificationService.updatePreferences({
          muted: nextPrefs.muted,
          quietHoursStart: nextPrefs.quietHoursStart,
          quietHoursEnd: nextPrefs.quietHoursEnd,
          workoutReminderTime: nextPrefs.workoutReminderTime,
          workoutRemindersEnabled: nextPrefs.workoutRemindersEnabled,
          mealRemindersEnabled: nextPrefs.mealRemindersEnabled,
          progressRemindersEnabled: nextPrefs.progressRemindersEnabled,
        });
      }

      if (successMsg) toast.success(successMsg);
    } catch (err) {
      toast.error(err.message || 'Failed to save notification setting.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMaster = () => {
    const next = { ...prefs, muted: !prefs.muted };
    persistPrefs(next, next.muted ? 'All notifications turned OFF.' : 'Notifications turned ON.');
  };

  const handleTogglePush = async () => {
    if (pushStatus?.subscribed) {
      await webPushClient.unsubscribe();
      setPushStatus((prev) => ({ ...prev, subscribed: false }));
      toast.info('Device push notifications turned OFF.');
    } else {
      const res = await webPushClient.requestPermissionAndSubscribe();
      if (res.success) {
        setPushStatus((prev) => ({ ...prev, subscribed: true, permission: 'granted' }));
        toast.success('Device push notifications turned ON!');
      } else {
        toast.info(res.reason || 'Could not enable push notifications on this browser/device.');
      }
    }
  };

  const isRowOn = (item) => {
    if (item.id === 'reminders') {
      return Boolean(
        prefs.remindersEnabled ||
          prefs.workoutRemindersEnabled ||
          prefs.mealRemindersEnabled ||
          prefs.neatRemindersEnabled ||
          prefs.hydrationRemindersEnabled ||
          prefs.progressRemindersEnabled
      );
    }
    if (item.id === 'social') {
      return Boolean(prefs.socialNotificationsEnabled || prefs.systemNotificationsEnabled);
    }
    return Boolean(prefs[item.enabledKey]);
  };

  const handleRowToggle = (e, item) => {
    e.stopPropagation();
    if (!masterOn) return;
    const nextVal = !isRowOn(item);
    const next = { ...prefs, [item.enabledKey]: nextVal };
    if (item.id === 'reminders') {
      next.remindersEnabled = nextVal;
      next.workoutRemindersEnabled = nextVal;
      next.mealRemindersEnabled = nextVal;
      next.neatRemindersEnabled = nextVal;
      next.hydrationRemindersEnabled = nextVal;
      next.progressRemindersEnabled = nextVal;
    } else if (item.id === 'social') {
      next.systemNotificationsEnabled = nextVal;
    }
    persistPrefs(next, `${item.title} turned ${nextVal ? 'ON' : 'OFF'}.`);
  };

  const openModalFor = (item) => {
    setDraft({ ...prefs });
    setActiveModal(item);
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    const next = { ...draft };
    if (activeModal.id === 'reminders') {
      next.remindersEnabled = Boolean(
        next.workoutRemindersEnabled ||
          next.mealRemindersEnabled ||
          next.neatRemindersEnabled ||
          next.hydrationRemindersEnabled ||
          next.progressRemindersEnabled
      );
    }
    await persistPrefs(next, `${activeModal.title} saved!`);
    setActiveModal(null);
  };

  const getSettingSummary = (item) => {
    if (!isRowOn(item)) return 'Tap to configure';
    switch (item.id) {
      case 'reminders': {
        const active = [];
        if (prefs.workoutRemindersEnabled) active.push('Workout');
        if (prefs.mealRemindersEnabled) active.push('Meal');
        if (prefs.neatRemindersEnabled) active.push('NEAT');
        if (prefs.hydrationRemindersEnabled) active.push('Hydration');
        if (prefs.progressRemindersEnabled) active.push('Progress');
        return active.length > 0 ? active.join(', ') : 'Tap to configure';
      }
      case 'quietHours':
        return prefs.quietHoursStart && prefs.quietHoursEnd
          ? `${prefs.quietHoursStart} – ${prefs.quietHoursEnd}`
          : 'Tap to set hours';
      case 'social': {
        const parts = [];
        if (prefs.socialNotificationsEnabled) parts.push('Likes, comments & messages');
        if (prefs.systemNotificationsEnabled) parts.push('Gym notices');
        return parts.length > 0 ? parts.join(' • ') : 'Tap to configure';
      }
      default:
        return 'ON';
    }
  };

  if (loading) {
    return (
      <div className="settings-card" style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
        Loading notification settings...
      </div>
    );
  }

  const masterOn = !prefs.muted;

  const REMINDER_SUB_ITEMS = [
    { key: 'workoutRemindersEnabled', timeKey: 'workoutReminderTime', label: 'Workout Reminder' },
    { key: 'mealRemindersEnabled', timeKey: 'mealReminderTime', label: 'Meal & Nutrition Reminder' },
    { key: 'neatRemindersEnabled', timeKey: 'neatReminderTime', label: 'NEAT & Walk Reminder' },
    { key: 'hydrationRemindersEnabled', label: 'Hydration Reminder' },
    { key: 'progressRemindersEnabled', label: 'Weekly Progress Check-in' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '20px' }}>
      {/* Card 1: Master & Push Controls */}
      <div className="settings-card" style={{ marginBottom: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '210px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: masterOn ? 'rgba(16, 185, 129, 0.16)' : 'rgba(148, 163, 184, 0.14)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Bell size={20} color={masterOn ? '#10b981' : '#94a3b8'} />
            </div>
            <div>
              <h3 className="settings-card-title" style={{ margin: 0 }}>All Notifications</h3>
              <p className="settings-card-desc" style={{ margin: '2px 0 0 0' }}>
                Master switch for all reminders and alerts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleMaster}
            style={PILL_BTN_STYLE(masterOn)}
          >
            {masterOn ? 'ON' : 'OFF'}
          </button>
        </div>

        {pushStatus?.supported && (
          <div
            style={{
              marginTop: '14px',
              paddingTop: '14px',
              borderTop: '1px solid var(--card-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '210px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '12px',
                  background: pushStatus.subscribed ? 'rgba(16, 185, 129, 0.16)' : 'rgba(148, 163, 184, 0.14)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Smartphone size={20} color={pushStatus.subscribed ? '#10b981' : '#94a3b8'} />
              </div>
              <div>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', fontSize: '0.94rem' }}>
                  Device Push Notifications
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {pushStatus.subscribed
                    ? 'Active on this device.'
                    : 'Receive alerts even when the app is closed.'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTogglePush}
              style={PILL_BTN_STYLE(pushStatus.subscribed)}
            >
              {pushStatus.subscribed ? 'ON' : 'OFF'}
            </button>
          </div>
        )}
      </div>

      {/* Card 2: Compact Notification Settings */}
      <div className="settings-card" style={{ marginBottom: 0, opacity: masterOn ? 1 : 0.55 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <SlidersHorizontal size={17} color="var(--primary-accent, #2563eb)" />
          <h3 className="settings-card-title" style={{ margin: 0 }}>Notification Settings</h3>
        </div>
        <p className="settings-card-desc" style={{ marginBottom: '14px' }}>
          Tap any setting to open its popup and customize it.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {SETTING_ITEMS.map((item) => {
            const Icon = item.icon;
            const isOn = isRowOn(item);

            return (
              <div
                key={item.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 14px',
                  borderRadius: '12px',
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--card-border)',
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => openModalFor(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openModalFor(item);
                    }
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: '180px', cursor: 'pointer' }}
                >
                  <Icon size={18} color={item.color} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                      {item.title}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {getSettingSummary(item)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button
                    type="button"
                    disabled={!masterOn}
                    onClick={(e) => handleRowToggle(e, item)}
                    style={PILL_BTN_STYLE(isOn && masterOn, !masterOn)}
                  >
                    {isOn ? 'ON' : 'OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openModalFor(item)}
                    aria-label={`Configure ${item.title}`}
                    style={{ background: 'transparent', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                  >
                    <ChevronRight size={16} color="var(--text-secondary)" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Dynamic Popup Window */}
      <Modal
        isOpen={Boolean(activeModal)}
        onClose={() => setActiveModal(null)}
        title={activeModal?.title || 'Configure Notification'}
        maxWidth="460px"
      >
        {activeModal && (
          <form onSubmit={handleSaveModal} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {activeModal.desc}
            </p>

            {/* Single Unified Reminders Popup */}
            {activeModal.id === 'reminders' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {REMINDER_SUB_ITEMS.map((sub) => {
                  const subOn = Boolean(draft[sub.key]);
                  return (
                    <div
                      key={sub.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        background: 'var(--bg-secondary)',
                        border: '1px solid var(--card-border)',
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                        {sub.label}
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {sub.timeKey && subOn && (
                          <input
                            type="time"
                            value={draft[sub.timeKey] || ''}
                            onChange={(e) => setDraft((d) => ({ ...d, [sub.timeKey]: e.target.value }))}
                            className="settings-input"
                            style={{ width: 'auto', padding: '5px 8px', fontSize: '0.8rem' }}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, [sub.key]: !d[sub.key] }))}
                          style={PILL_BTN_STYLE(subOn)}
                        >
                          {subOn ? 'ON' : 'OFF'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Quiet Hours Popup */}
            {activeModal.id === 'quietHours' && (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--card-border)',
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    Enable Quiet Hours
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, quietHoursEnabled: !d.quietHoursEnabled }))}
                    style={PILL_BTN_STYLE(Boolean(draft.quietHoursEnabled))}
                  >
                    {draft.quietHoursEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="settings-form-grid">
                  <div className="settings-field">
                    <label className="settings-label">Start Time</label>
                    <input
                      type="time"
                      value={draft.quietHoursStart}
                      onChange={(e) => setDraft((d) => ({ ...d, quietHoursStart: e.target.value }))}
                      className="settings-input"
                    />
                  </div>
                  <div className="settings-field">
                    <label className="settings-label">End Time</label>
                    <input
                      type="time"
                      value={draft.quietHoursEnd}
                      onChange={(e) => setDraft((d) => ({ ...d, quietHoursEnd: e.target.value }))}
                      className="settings-input"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Social & Announcements Popup */}
            {activeModal.id === 'social' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--card-border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                      Social Activity
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Likes, comments, follows &amp; messages
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({ ...d, socialNotificationsEnabled: !d.socialNotificationsEnabled }))
                    }
                    style={PILL_BTN_STYLE(Boolean(draft.socialNotificationsEnabled))}
                  >
                    {draft.socialNotificationsEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--card-border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                      Gym &amp; Plan Announcements
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Trainer plan updates &amp; gym notices
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({ ...d, systemNotificationsEnabled: !d.systemNotificationsEnabled }))
                    }
                    style={PILL_BTN_STYLE(Boolean(draft.systemNotificationsEnabled))}
                  >
                    {draft.systemNotificationsEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setActiveModal(null)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
