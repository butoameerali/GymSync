import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

import dns from 'dns';
try {
  dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
} catch (dnsErr) {
  console.warn('⚠️ Could not set custom DNS servers:', dnsErr.message);
}

import express from 'express';
import cors from 'cors';
import { onRequest } from 'firebase-functions/v2/https';
import connectDB from './config/db.js';
import { securityHeaders, rateLimiter } from './middleware/securityMiddleware.js';

import authRoutes from './routes/auth.js';
import postRoutes from './routes/postRoutes.js';
import gymRoutes from './routes/gymRoutes.js';
import suggestionRoutes from './routes/suggestionRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import userRoutes from './routes/userRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import gymOwnerRoutes from './routes/gymOwnerRoutes.js';
import storeRoutes from './routes/storeRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import exerciseRoutes from './routes/exerciseRoutes.js';
import planRoutes from './routes/planRoutes.js';
import articleRoutes from './routes/articleRoutes.js';
import instructorRequestRoutes from './routes/instructorRequestRoutes.js';
import mediaRoutes from './routes/mediaRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import dietRoutes from './routes/dietRoutes.js';
import completionReportRoutes from './routes/completionReportRoutes.js';
import wellbeingRoutes from './routes/wellbeingRoutes.js';
import gymVerificationRoutes from './routes/gymVerificationRoutes.js';
import weightLossRoutes from './routes/weightLossRoutes.js';
import cronRoutes from './routes/cronRoutes.js';
import foodRoutes from './routes/foodRoutes.js';
import foodLogRoutes from './routes/foodLogRoutes.js';
import searchRoutes from './routes/searchRoutes.js';
import appConfigRoutes from './routes/appConfigRoutes.js';
import cron from 'node-cron';
import { reminderScheduler } from './services/notifications/reminderScheduler.js';
import { seedDefaultAppConfigsIfMissing } from './controllers/appConfigController.js';

const app = express();

// Middleware to ensure DB connection on serverless requests
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('[Database Connection Error]:', err.message);
    res.status(503).json({
      message: 'Database service is currently unavailable. Please try again shortly.'
    });
  }
});


// Security Middleware
app.use(securityHeaders);
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost',
  'https://gym-sync-xdny.vercel.app',
  'https://gymsync.gymsycn.workers.dev',
  ...(process.env.FRONTEND_URL || '').split(',').map(origin => origin.trim()).filter(Boolean)
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const isProd = process.env.NODE_ENV === 'production';
    if (
      (!isProd && (
        origin.startsWith('http://localhost:') ||
        origin === 'http://localhost' ||
        origin.startsWith('http://127.0.0.1:') ||
        origin === 'http://127.0.0.1'
      )) ||
      allowedOrigins.includes(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-requested-with']
}));
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// Normalization: Ensure requests without /api (e.g. direct Cloud Function invocations) route to /api
app.use((req, res, next) => {
  if (!req.url.startsWith('/api') && req.url !== '/' && !req.url.startsWith('/uploads')) {
    req.url = '/api' + req.url;
  }
  next();
});

app.use('/uploads/private_docs', (req, res) => {
  res.status(403).json({ message: 'Direct access to private verification documents is forbidden.' });
});
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Apply rate limiter to auth & AI endpoints (MongoDB-backed, test-elevated dynamically)
app.use('/api/auth', rateLimiter({ windowMs: 15 * 60 * 1000, max: 100, scope: 'auth' }));
app.use('/api/ai', rateLimiter({ windowMs: 15 * 60 * 1000, max: 200, scope: 'ai' }));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/gyms', gymRoutes);
app.use('/api/suggestions', suggestionRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/gym-owner', gymOwnerRoutes);
app.use('/api/store', storeRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/exercises', exerciseRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/articles', articleRoutes);
app.use('/api/instructor-requests', instructorRequestRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/diet', dietRoutes);
app.use('/api/plans', completionReportRoutes);
app.use('/api/wellbeing', wellbeingRoutes);
app.use('/api/gym-verification', gymVerificationRoutes);
app.use('/api/weight-loss', weightLossRoutes);
app.use('/api/cron', cronRoutes);
app.use('/api/foods', foodRoutes);
app.use('/api/food-log', foodLogRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/app-config', appConfigRoutes);

app.get('/', (req, res) => {
  res.send('GymSync API is running...');
});

// Centralized Express Error Handler (Prevents raw stack/driver leaks)
app.use((err, req, res, next) => {
  console.error('[Unhandled Global Express Error]:', err);
  if (res.headersSent) {
    return next(err);
  }
  const status = err.status || err.statusCode || 500;
  res.status(status).json({
    message: status === 500
      ? 'An unexpected internal error occurred. Please try again later.'
      : (err.message || 'Error occurred')
  });
});

const PORT = process.env.PORT || 5000;

// Guard local server listen so it only runs in standalone local node environments
if (process.env.NODE_ENV !== 'test' && !process.env.FUNCTION_TARGET && !process.env.K_SERVICE && !process.env.VERCEL) {
  app.listen(PORT, async () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    try {
      await connectDB();
      await seedDefaultAppConfigsIfMissing().catch(e => console.warn('AppConfig seed notice:', e.message));
      // Schedule background reminders every 30 minutes (Rule R6: independent of AI)
      cron.schedule('*/30 * * * *', async () => {
        try {
          await reminderScheduler.runAllReminders();
        } catch (cronErr) {
          console.warn('⚠️ Scheduled reminder check warning:', cronErr.message);
        }
      });
    } catch (err) {
      console.error('[Database Startup Connection Warning]:', err.message);
    }
  });
}

// Export Firebase Cloud Functions v2 HTTPS handler
export const api = onRequest(
  {
    cors: false,
    maxInstances: 10,
    timeoutSeconds: 60,
    memory: '512MiB'
  },
  app
);

export default app;

