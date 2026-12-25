import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import connectDB from '../config/db.js';
import RateLimit from '../models/RateLimit.js';
import Post from '../models/Post.js';
import { User } from '../models/PanelAccounts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const BASE_URL = 'http://localhost:5000';

async function hit(url, { method = 'GET', body = null, token = null } = {}) {
  const start = Date.now();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(`${BASE_URL}${url}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { ok: res.ok, status: res.status, ms: Date.now() - start };
  } catch (err) {
    return { ok: false, status: 0, ms: Date.now() - start, err: err.message };
  }
}

async function run() {
  await connectDB();
  await RateLimit.deleteMany({});

  const ts = Date.now();
  const pass = 'LoadTest@123';
  const userIds = [];
  const postIds = [];

  try {
    // Create 15 diverse active users representing 120+ concurrent tasks
    const users = [];
    for (let i = 0; i < 15; i++) {
      const u = await User.create({
        name: `LoadUser_${ts}_${i}`,
        email: `load.${ts}.${i}@gmail.com`,
        password: pass,
        role: 'User',
        isEmailVerified: true,
      });
      users.push(u);
      userIds.push(u._id);
    }

    // Login all 15 users + StoreManager + Moderator
    const loginRes = await Promise.all([
      ...users.map((u) =>
        fetch(`${BASE_URL}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: u.email, password: pass }),
        }).then((r) => r.json())
      ),
      fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'store@gymsync.com', password: 'Store@1234' }),
      }).then((r) => r.json()),
      fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'moderator@gymsync.com', password: 'Moderator@123', portal: 'admin' }),
      }).then((r) => r.json()),
    ]);

    const userTokens = loginRes.slice(0, 15).map((d) => d.token).filter(Boolean);
    const storeToken = loginRes[15]?.token;
    const modToken = loginRes[16]?.token;

    // Clear rate limits so 120+ requests from localhost test server capacity cleanly
    await RateLimit.deleteMany({});

    // Build 125 diverse concurrent actions across panels
    const tasks = [];
    for (let i = 0; i < 15; i++) {
      const t = userTokens[i];
      tasks.push(hit('/api/auth/me', { token: t }));
      tasks.push(hit('/api/gyms', { token: t }));
      tasks.push(hit('/api/posts', { token: t }));
      tasks.push(hit('/api/store/products', { token: t }));
      tasks.push(hit('/api/plans/programs/search', { token: t }));
      tasks.push(hit('/api/foods/search?q=chicken', { token: t }));
      tasks.push(hit('/api/users/rankings', { token: t }));
      tasks.push(
        fetch(`${BASE_URL}/api/posts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` },
          body: JSON.stringify({ content: `Concurrent post ${i} ${ts}` }),
        }).then(async (r) => {
          const d = await r.json().catch(() => ({}));
          if (d?._id) postIds.push(d._id);
          return { ok: r.ok, status: r.status, ms: 0 };
        })
      );
    }
    for (let i = 0; i < 5; i++) {
      tasks.push(hit('/api/store/orders', { token: storeToken }));
      tasks.push(hit('/api/complaints', { token: modToken }));
      tasks.push(hit('/api/admin/stats', { token: modToken }));
    }

    const startAll = Date.now();
    const outcomes = await Promise.all(tasks);
    const totalMs = Date.now() - startAll;

    const passed = outcomes.filter((o) => o.ok).length;
    const server500s = outcomes.filter((o) => o.status >= 500).length;
    const failed = outcomes.filter((o) => !o.ok);

    console.log(`Total concurrent actions: ${outcomes.length}`);
    console.log(`Passed (2xx): ${passed}/${outcomes.length}`);
    console.log(`5xx Server Errors: ${server500s}`);
    console.log(`Total wall time: ${totalMs}ms`);
    if (failed.length > 0) {
      console.log('Sample failures:', failed.slice(0, 5));
    }

    process.exit(server500s > 0 || passed < outcomes.length ? 1 : 0);
  } finally {
    if (userIds.length) await User.deleteMany({ _id: { $in: userIds } });
    if (postIds.length) await Post.deleteMany({ _id: { $in: postIds } });
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error('Load test error:', err);
  process.exit(1);
});
