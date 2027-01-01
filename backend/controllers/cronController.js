import crypto from 'crypto';
import { reminderScheduler } from '../services/notifications/reminderScheduler.js';

/**
 * Cron trigger endpoint controller for automated reminders.
 * Secured by CRON_SECRET for Vercel Cron or external triggers.
 */
export const triggerRemindersCron = async (req, res) => {
  try {
    const expectedSecret = process.env.CRON_SECRET;
    if (!expectedSecret) {
      console.error('CRITICAL: CRON_SECRET environment variable is not configured.');
      return res.status(503).json({ error: 'Cron service secret is not configured on the server' });
    }

    const authHeader = req.headers.authorization || '';
    const bearerSecret = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const providedSecret = String(req.headers['x-cron-secret'] || bearerSecret || '').trim();

    if (!providedSecret) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or missing cron secret' });
    }

    const providedBuf = Buffer.from(providedSecret, 'utf8');
    const expectedBuf = Buffer.from(expectedSecret, 'utf8');
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or missing cron secret' });
    }

    const { forceSlot, targetUserId } = req.query;

    const report = await reminderScheduler.runAllReminders({
      forceSlot: forceSlot || null,
      targetUserId: targetUserId || null
    });

    res.status(200).json({
      success: true,
      message: 'Reminders processed successfully',
      report
    });
  } catch (err) {
    console.error('triggerRemindersCron Error:', err);
    res.status(500).json({ error: 'Failed to process reminders cron' });
  }
};

export default {
  triggerRemindersCron
};
